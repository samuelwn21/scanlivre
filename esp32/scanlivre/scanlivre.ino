/*
  ScanLivre: leitor OBD2 universal com ESP32 comum (WROOM / DevKit)
  So le o carro. A unica gravacao e apagar falhas (OBD2 modo 04), so pelo aplicativo e com o motor parado.
  Nao aciona atuadores e nao muda codificacao.

  Linha K:  escolha o CIRCUITO logo abaixo (transistores ou L9637D)
            GPIO25 = envia, GPIO26 = recebe
  CAN:      GPIO22 -> CTX/D do SN65HVD230      GPIO21 <- CRX/R do SN65HVD230
            CANH no pino 6, CANL no pino 14, SEM o resistor de 120 ohms do modulo

  PINO 1:   GPIO27 -> 1k -> base do BC547 (10k da base ao terra), coletor no OBD 1, emissor no terra.
            Comando p liga e desliga. SO em Mitsubishi antigo. Sempre comeca desligado,
            e os comandos a e l desligam sozinhos.

  J1850 VPW (Chrysler e GM antigos, OBD 2): plaquinha separada, opcional. GPIO33 = envia, GPIO32 = recebe.
            Sem a plaquinha o programa percebe e pula este protocolo. Comando j testa a plaquinha.

  Arduino IDE: placa "ESP32 Dev Module". Monitor Serial em 115200.
  Se a IDE disser que o programa nao cabe: Ferramentas > Partition Scheme > Huge APP.
  Bluetooth de baixa energia (BLE), nome "ScanLivre". Nao precisa parear: o aplicativo conecta direto.
  Tudo sai no USB e no Bluetooth ao mesmo tempo. Se o Bluetooth cair, o modo Mitsubishi desliga.
*/
#include <Arduino.h>
#include "driver/twai.h"
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#include "freertos/stream_buffer.h"

#if !CONFIG_IDF_TARGET_ESP32
#error "Este programa e para o ESP32 comum. No C3 e no S3 os pinos sao outros."
#endif

// Tem que ficar aqui em cima: a Arduino IDE cria os prototipos das funcoes antes delas
enum Proto { NENHUM, CAN11_500, CAN29_500, CAN11_250, CAN29_250, KWP_RAPIDO, ISO_9141, KWP_LENTO, J1850_VPW };

// QUAL CIRCUITO DA LINHA K ESTA MONTADO?
//   1 = dois transistores BC547 (placa da Pajero)
//   2 = chip L9637D
#define CIRCUITO 2

const int PINO_TX = 25;
const int PINO_RX = 26;
const int CAN_TX = 22;
const int CAN_RX = 21;
const int VPW_TX = 33;                            // alto = OBD 2 em 7 V
const int VPW_RX = 32;                            // invertido: baixo = linha ativa
const int PINO_MITSU = 27;                        // alto = OBD 1 no terra

// ---------- USB e Bluetooth (BLE) juntos ----------
// Servico serial da Nordic: o mesmo que aplicativos de terminal BLE ja conhecem
#define BLE_SERVICO "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define BLE_RECEBE  "6E400002-B5A3-F393-E0A9-E50E24DCCA9E"
#define BLE_ENVIA   "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"

StreamBufferHandle_t filaSai, filaEntra;          // o Bluetooth roda em outra tarefa: nada de atraso na linha K
BLECharacteristic *bleEnvia;
volatile bool bleLigado = false, bleCaiu = false;
volatile uint16_t bleTamanho = 20;                // cresce quando o celular aceita pacotes maiores

class AoConectar : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { bleTamanho = 20; bleLigado = true; }
  void onDisconnect(BLEServer *) override {
    bleLigado = false; bleCaiu = true;
    xStreamBufferSend(filaEntra, "\n", 1, 0);     // interrompe uma leitura ao vivo
    BLEDevice::startAdvertising();
  }
  void onMtuChanged(BLEServer *, esp_ble_gatts_cb_param_t *p) override {
    int t = p->mtu.mtu - 3;
    bleTamanho = t < 20 ? 20 : t > 180 ? 180 : t;
  }
};
class AoReceber : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) override {
    auto v = c->getValue();
    if (v.length()) xStreamBufferSend(filaEntra, v.c_str(), v.length(), 0);
  }
};

void bleEnviaPedaco() {
  uint8_t b[180];
  size_t n = xStreamBufferReceive(filaSai, b, bleTamanho, pdMS_TO_TICKS(100));
  if (!n || !bleLigado) return;
  bleEnvia->setValue(b, n);
  bleEnvia->notify();
  vTaskDelay(pdMS_TO_TICKS(12));                  // junta texto e nao afoga o celular
}
void tarefaBle(void *) { for (;;) bleEnviaPedaco(); }

void bleComeca() {
  filaSai = xStreamBufferCreate(8192, 1);
  filaEntra = xStreamBufferCreate(256, 1);
  BLEDevice::init("ScanLivre");
  BLEDevice::setMTU(247);
  BLEServer *srv = BLEDevice::createServer();
  srv->setCallbacks(new AoConectar());
  BLEService *sv = srv->createService(BLE_SERVICO);
  bleEnvia = sv->createCharacteristic(BLE_ENVIA, BLECharacteristic::PROPERTY_NOTIFY);
  bleEnvia->addDescriptor(new BLE2902());
  BLECharacteristic *rx = sv->createCharacteristic(BLE_RECEBE, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new AoReceber());
  sv->start();
  BLEAdvertising *an = BLEDevice::getAdvertising();
  an->addServiceUUID(BLE_SERVICO);
  an->setScanResponse(true);
  BLEDevice::startAdvertising();
  xTaskCreatePinnedToCore(tarefaBle, "ble", 4096, nullptr, 1, nullptr, 0);
}

class Saida : public Print {
 public:
  size_t write(uint8_t c) override { return write(&c, 1); }
  size_t write(const uint8_t *b, size_t n) override {
    Serial.write(b, n);
    if (bleLigado) xStreamBufferSend(filaSai, b, n, 0);
    return n;
  }
  int available() { return Serial.available() + (int)xStreamBufferBytesAvailable(filaEntra); }
  int read() {
    if (Serial.available()) return Serial.read();
    uint8_t c;
    return xStreamBufferReceive(filaEntra, &c, 1, 0) ? c : -1;
  }
  void flush() { Serial.flush(); }
} Tela;

// ---------- pino 1: modo Mitsubishi antigo ----------
bool modoMitsu = false;
void pino1(bool liga) {
  digitalWrite(PINO_MITSU, liga ? HIGH : LOW);
  if (liga == modoMitsu) return;
  modoMitsu = liga;
  Tela.println(liga ? "Modo Mitsubishi LIGADO: OBD 1 no terra. So use em Mitsubishi antigo."
                    : "Modo Mitsubishi DESLIGADO: OBD 1 solto.");
  delay(500);
}
bool exigeMitsu() {
  if (!modoMitsu) Tela.println("Este comando e so para Mitsubishi antigo. Digite p para ligar o modo e tente de novo.");
  return modoMitsu;
}

// ---------- linha K ----------
// Transistor: nivel alto puxa a linha K para o terra. L9637D: nivel baixo puxa.
void kBaixo() { digitalWrite(PINO_TX, CIRCUITO == 2 ? LOW : HIGH); }
void kSolta() { digitalWrite(PINO_TX, CIRCUITO == 2 ? HIGH : LOW); }
bool rxInvertido = false;                         // detectado em testaPlaca()
bool kAlto()  { return (digitalRead(PINO_RX) == HIGH) != rxInvertido; }

portMUX_TYPE trava = portMUX_INITIALIZER_UNLOCKED;

void enviaByte(uint8_t b, uint32_t baud) {
  portENTER_CRITICAL(&trava);
  uint32_t t0 = micros();
  kBaixo();                                       // start
  for (int i = 0; i < 9; i++) {
    uint32_t alvo = (uint32_t)((i + 1) * 1000000ULL / baud);
    while ((uint32_t)(micros() - t0) < alvo) {}
    if (i == 8 || ((b >> i) & 1)) kSolta(); else kBaixo();  // i==8: stop
  }
  uint32_t fim = (uint32_t)(10 * 1000000ULL / baud);
  while ((uint32_t)(micros() - t0) < fim) {}
  portEXIT_CRITICAL(&trava);
}

void enderecoLento(uint8_t e) {                   // 5 bits por segundo
  kBaixo(); delay(200);
  for (int i = 0; i < 8; i++) { if ((e >> i) & 1) kSolta(); else kBaixo(); delay(200); }
  kSolta();
  delay(5);                                       // deixa a linha voltar a 12 V antes de escutar
}

// ---------- captura das bordas, para descobrir a velocidade ----------
const int MAXB = 300;
uint32_t borda[MAXB];                             // pares = descida, impares = subida
int nBordas;

void captura(uint32_t ms) {
  nBordas = 0;
  bool ant = true;
  uint32_t t0 = micros();
  while ((uint32_t)(micros() - t0) < ms * 1000UL) {
    bool n = kAlto();
    if (n != ant) {
      uint32_t agora = micros() - t0;
      if (nBordas && agora - borda[nBordas - 1] < 15) nBordas--;   // ruido: apaga o pulso curto
      else if (nBordas < MAXB) borda[nBordas++] = agora;
      ant = n;
    }
  }
}

// O primeiro byte da central e 0x55: nove trechos iguais de um bit.
float medeBaud() {
  for (int i = 0; i + 9 <= nBordas; i += 2) {
    float bit = (borda[i + 8] - borda[i]) / 8.0f;
    if (bit < 20 || bit > 1200) continue;
    bool ok = true;
    for (int j = 0; j < 8; j++) {
      float d = borda[i + j + 1] - borda[i + j];
      if (d < bit * 0.6f || d > bit * 1.4f) ok = false;
    }
    if (ok) return 1000000.0f / bit;
  }
  return 0;
}

bool nivelEm(float t) {
  int k = 0;
  while (k < nBordas && borda[k] <= t) k++;
  return k % 2 == 0;
}

int decodifica(float baud, uint8_t *saida, int maxn) {
  float bit = 1000000.0f / baud, livre = 0;
  int n = 0;
  for (int i = 0; i < nBordas && n < maxn; i += 2) {
    if (borda[i] < livre) continue;
    uint8_t b = 0;
    for (int k = 0; k < 8; k++) if (nivelEm(borda[i] + bit * (1.5f + k))) b |= 1 << k;
    saida[n++] = b;
    livre = borda[i] + bit * 9.3f;
  }
  return n;
}

uint32_t arredonda(float b) {
  const uint32_t p[] = {1953, 4800, 9600, 10400, 15625, 19200};
  for (uint32_t x : p) if (fabsf(b - x) < x * 0.035f) return x;
  return (uint32_t)b;
}

// ---------- recepcao ----------
void abreRx(uint32_t baud) { Serial2.begin(baud, SERIAL_8N1, PINO_RX, -1, rxInvertido); Serial2.setRxFIFOFull(1); }
void fechaRx() { Serial2.end(); pinMode(PINO_RX, INPUT); }

int leByte(uint32_t ms) {
  uint32_t t = millis();
  while (millis() - t < ms) if (Serial2.available()) return Serial2.read();
  return -1;
}
void limpa() { while (Serial2.available()) Serial2.read(); }

// ---------- sessao ----------
uint8_t endCentral = 0;
uint32_t baudCentral = 15625;
bool achou = false;
bool sessaoMut = false;                           // central ja falou MUT-II desde que ligou

// Na Pajero diesel, varrer 00-BF fez um rele do cofre bater. Aqui so passa a faixa dos sensores
// (00-2F, 80, 81) e a identificacao (FE, FF). Todo o resto e bloqueado antes de ir para o fio.
bool lendoFalhas = false;                         // so o comando d libera 50-54, uma vez cada
bool permitido(uint8_t p) {
  return p < 0x30 || p == 0x80 || p == 0x81 || p >= 0xFE || (lendoFalhas && p >= 0x50 && p <= 0x54);
}

int pergunta(uint8_t req) {
  if (!permitido(req)) return -1;
  limpa();
  enviaByte(req, baudCentral);
  int eco = leByte(30);
  if (eco != req) return -1;
  return leByte(120);
}

bool conecta() {
  if (!achou) { Tela.println("Primeiro digite s para achar a central."); return false; }
  fechaRx(); kSolta(); delay(2500);
  enderecoLento(endCentral);
  abreRx(baudCentral);
  limpa();
  int s = -1;
  uint32_t t = millis();
  while (millis() - t < 600 && s != 0x55) s = leByte(50);
  int k1 = leByte(60), k2 = leByte(60);
  if (s != 0x55 || k1 < 0 || k2 < 0) { Tela.println("Nao conectou."); return false; }
  Tela.printf("Conectou: 55 %02X %02X a %u baud\n", k1, k2, (unsigned)baudCentral);
  if (k1 == 0xEF && k2 == 0x85) { sessaoMut = true; delay(50); return true; }  // MUT-II
  delay(30);
  enviaByte(~k2, baudCentral);
  leByte(30);                                     // eco
  int r = leByte(80);
  Tela.printf("Resposta ao aperto de mao: %d (hex %02X)\n", r, r & 0xFF);
  Tela.println("Nao e MUT-II classico. Mande este texto para o Claude.");
  return false;
}

// ---------- comandos ----------
bool testaPlaca() {
  fechaRx(); kSolta(); delay(20);
  int solta = digitalRead(PINO_RX);
  kBaixo(); delay(5); int baixa = digitalRead(PINO_RX); kSolta(); delay(5);
  if (solta != baixa) rxInvertido = (solta == LOW);
  bool a = solta != baixa;
  kBaixo(); delay(5); bool b = !kAlto();
  uint32_t t = micros(); kSolta();
  while (!kAlto() && micros() - t < 5000) {}
  uint32_t subida = micros() - t;
  Tela.printf("Linha K solta em 12 V:   %s\n", a ? "OK" : "FALHOU (12 V, resistores ou transistor)");
  Tela.printf("ESP32 puxa para o terra: %s\n", a && b ? "OK" : "FALHOU");
  Tela.printf("Volta para 12 V em %u us: %s\n", (unsigned)subida, subida < 25 ? "OK" : "LENTO");
  return a && b && subida < 25;
}

void kwpRapido(uint8_t fmt, uint8_t alvo) {
  uint8_t m[5] = {fmt, alvo, 0xF1, 0x81, 0};
  m[4] = m[0] + m[1] + m[2] + m[3];
  fechaRx(); kSolta(); delay(2500);
  abreRx(10400);
  kBaixo(); delay(25); kSolta(); delay(25);
  limpa();
  for (uint8_t b : m) { enviaByte(b, 10400); delay(5); }
  Tela.printf("KWP rapido %02X:", alvo);
  int c, n = 0;
  while ((c = leByte(200)) >= 0) if (n++ >= 5) Tela.printf(" %02X", c);
  Tela.println(n > 5 ? "  <-- RESPONDEU" : (n == 5 ? " silencio" : " sem eco: confira a placa"));
  fechaRx();
}

// devolve true se houve sinal que nao deu para reconhecer
bool tentaEndereco(uint8_t e) {
  Tela.printf("Endereco %02X:", e);
  Tela.flush();
  enderecoLento(e);
  captura(900);
  float bd = medeBaud();
  if (bd > 0) {
    uint8_t r[16];
    int n = decodifica(bd, r, 16);
    Tela.printf(" RESPONDEU a %.0f baud:", bd);
    for (int i = 0; i < n; i++) Tela.printf(" %02X", r[i]);
    Tela.println();
    achou = true; endCentral = e; baudCentral = arredonda(bd);
    if (n >= 3 && r[1] == 0xEF && r[2] == 0x85) sessaoMut = true;
    return false;
  }
  if (nBordas > 1) {
    Tela.printf(" sinal estranho, %d bordas:", nBordas);
    for (int i = 0; i + 1 < nBordas && i < 40; i++) Tela.printf(" %u", (unsigned)(borda[i + 1] - borda[i]));
    Tela.println();
    return true;
  }
  Tela.println(" silencio");
  return false;
}

// so escuta a linha K por 10 s, sem transmitir nada
void escutaLinha() {
  if (!testaPlaca()) return;
  delay(20);
  captura(10000);
  Tela.printf("Escuta de 10 s: %d bordas:", nBordas);
  for (int i = 0; i + 1 < nBordas && i < 60; i++) Tela.printf(" %u", (unsigned)(borda[i + 1] - borda[i]));
  Tela.println();
}

void procura(bool completa) {
  if (sessaoMut) { Tela.println("Ja achou. Digite m."); return; }
  if (!testaPlaca()) { Tela.println("Corrija a placa antes de procurar."); return; }
  achou = false;
  bool sinal = false;
  const uint8_t lista[] = {0x00, 0x33, 0x01, 0x04, 0x10, 0x11, 0x12};
  int total = completa ? 0x80 : (int)sizeof(lista);
  for (int i = 0; i < total && !achou && !sinal; i++) {
    if (completa && Tela.available()) { Tela.println("Interrompido."); return; }
    delay(2500);
    sinal = tentaEndereco(completa ? i : lista[i]);
  }
  if (!achou && !sinal) {                         // so com a linha totalmente muda
    kwpRapido(0xC1, 0x33);
    kwpRapido(0x81, 0x10);
  }
  Tela.println(achou ? "ACHOU. Agora digite m" : sinal ? "Tem sinal, mas nao reconheci. Mande este texto para o Claude." : "Nada no endereco lento. Confira a chave em ON e, no multimetro, o OBD 1 perto de 0 V.");
}

void leTudo() {
  if (!conecta()) return;
  int id1 = pergunta(0xFE), id2 = pergunta(0xFF);
  Tela.printf("ID da central: %02X %02X\n", id1 & 0xFF, id2 & 0xFF);
  Tela.println("Sensores (-- = sem resposta):");
  for (int i = 0; i <= 0x81; i++) {
    if (!permitido(i)) continue;
    if (i % 16 == 0) Tela.printf("\n%02X:", i);
    int v = pergunta(i);
    if (v < 0) Tela.print(" --"); else Tela.printf(" %02X", v);
  }
  Tela.println();
  Tela.println("FIM. Copie tudo e mande para o Claude.");
  fechaRx();
}

// HIPOTESE em teste: 50 = codigos 11 a 18, um bit para cada (bit 0 = 11, bit 6 = 17)
void leFalhasDiesel() {
  if (!conecta()) return;
  lendoFalhas = true;
  int v[5];
  Tela.print("Bytes 50 a 54:");
  for (int i = 0; i < 5; i++) {
    v[i] = pergunta(0x50 + i);
    if (v[i] < 0) Tela.print(" --"); else Tela.printf(" %02X", v[i]);
  }
  lendoFalhas = false;
  Tela.print("\nPela hipotese, byte 50 seria:");
  if (v[0] == 0) Tela.print(" nenhum");
  for (int b = 0; v[0] > 0 && b < 8; b++) if ((v[0] >> b) & 1) Tela.printf(" codigo %d", 11 + b);
  Tela.println();
  fechaRx();
}

void aoVivo(int de, int ate) {
  if (!conecta()) return;
  static int ant[0x100];
  for (int &x : ant) x = -1;
  Tela.printf("Ao vivo de %02X a %02X. Qualquer tecla para.\n", de, ate);
  while (!Tela.available()) {
    int falhas = 0;
    for (int i = de; i <= ate && !Tela.available(); i++) {
      if (!permitido(i)) continue;
      int v = pergunta(i);
      if (v < 0) { if (++falhas > 20) { Tela.println("Perdeu a conexao."); fechaRx(); return; } continue; }
      falhas = 0;
      if (ant[i] < 0) Tela.printf("%lu ms  %02X: inicio %d\n", (unsigned long)millis(), i, v);
      else if (v > ant[i] + 1 || v < ant[i] - 1) Tela.printf("%lu ms  %02X: %d -> %d\n", (unsigned long)millis(), i, ant[i], v);
      else continue;                              // ignora oscilacao de um ponto
      ant[i] = v;
    }
  }
  fechaRx();
}

// =====================================================================
//  OBD2 PADRAO: CAN, KWP2000 e ISO 9141-2
// =====================================================================
const char *NOMES[] = {"nenhum", "CAN 11 bits 500k", "CAN 29 bits 500k", "CAN 11 bits 250k",
                       "CAN 29 bits 250k", "KWP2000 rapido", "ISO 9141-2", "KWP2000 lento", "J1850 VPW"};
Proto proto = NENHUM;
bool canAberto = false;

struct Resposta { uint32_t origem; int n, total; uint8_t d[128]; };
Resposta resp[8];
int nResp, nRecusa;
bool rapida = false;                              // aplicativo ao vivo: volta na primeira resposta completa
bool podeApagar = false;                          // so apagaFalhas() liga, por um instante

bool ehCan(Proto p) { return p >= CAN11_500 && p <= CAN29_250; }
bool ehCan29(Proto p) { return p == CAN29_500 || p == CAN29_250; }

// ---------- CAN ----------
void canFecha() { if (canAberto) { twai_stop(); twai_driver_uninstall(); canAberto = false; } }

int filtroAtual = 0;
bool canAbre(bool k500, bool escuta, int filtro) {   // filtro: 0 = tudo, 11 ou 29 = respostas OBD, maior = so esse endereco
  canFecha();
  filtroAtual = filtro;
  twai_general_config_t g = TWAI_GENERAL_CONFIG_DEFAULT((gpio_num_t)CAN_TX, (gpio_num_t)CAN_RX,
                              escuta ? TWAI_MODE_LISTEN_ONLY : TWAI_MODE_NORMAL);
  g.rx_queue_len = 64;
  twai_timing_config_t t5 = TWAI_TIMING_CONFIG_500KBITS(), t2 = TWAI_TIMING_CONFIG_250KBITS();
  twai_filter_config_t f = TWAI_FILTER_CONFIG_ACCEPT_ALL();
  if (filtro == 11) { f.acceptance_code = 0x7E8UL << 21; f.acceptance_mask = ~(uint32_t)(0x7F8UL << 21); }
  if (filtro == 29) { f.acceptance_code = 0x18DAF100UL << 3; f.acceptance_mask = ~(uint32_t)(0x1FFFFF00UL << 3); }
  if (filtro > 29) { f.acceptance_code = (uint32_t)filtro << 21; f.acceptance_mask = ~(uint32_t)(0x7FFUL << 21); }
  if (twai_driver_install(&g, k500 ? &t5 : &t2, &f) != ESP_OK) return false;
  if (twai_start() != ESP_OK) { twai_driver_uninstall(); return false; }
  canAberto = true;
  return true;
}

// So escuta. 1 = trafego certo nesta velocidade, 0 = rede muda, -1 = ha sinal em outra velocidade
int canEscuta(bool k500) {
  if (!canAbre(k500, true, 0)) return 0;
  twai_message_t m;
  int bons = 0;
  uint32_t t = millis();
  while (millis() - t < 400) if (twai_receive(&m, pdMS_TO_TICKS(20)) == ESP_OK) bons++;
  twai_status_info_t st;
  twai_get_status_info(&st);
  canFecha();
  if (bons >= 1) return 1;                        // quadro com CRC certo ja prova a velocidade
  return st.bus_error_count > 5 ? -1 : 0;
}

bool canEnvia(uint32_t id, const uint8_t *d) {
  twai_message_t m = {};
  m.identifier = id; m.extd = id > 0x7FF; m.ss = 1; m.data_length_code = 8;
  for (int i = 0; i < 8; i++) m.data[i] = d[i];
  uint32_t t = millis();
  do {
    twai_status_info_t a, b;
    twai_get_status_info(&a);
    if (twai_transmit(&m, pdMS_TO_TICKS(50)) != ESP_OK) return false;
    uint32_t t1 = millis();
    do { delay(1); twai_get_status_info(&b); } while (b.msgs_to_tx && millis() - t1 < 20);
    if (b.arb_lost_count == a.arb_lost_count) return b.tx_failed_count == a.tx_failed_count;
  } while (millis() - t < 60);
  return false;
}

void canPede(const uint8_t *req, int n) {
  int filtro = ehCan29(proto) ? 29 : 11;
  if (filtroAtual != filtro && !canAbre(proto == CAN11_500 || proto == CAN29_500, false, filtro)) return;
  twai_message_t m;
  while (twai_receive(&m, 0) == ESP_OK) {}
  uint8_t q[8] = {(uint8_t)n};
  for (int i = 0; i < n; i++) q[i + 1] = req[i];
  bool x = ehCan29(proto);
  canEnvia(x ? 0x18DB33F1 : 0x7DF, q);
  uint32_t t = millis(), limite = 200;
  while (millis() - t < limite) {
    if (rapida && nResp && resp[0].n >= resp[0].total) break;
    if (twai_receive(&m, pdMS_TO_TICKS(rapida ? 2 : 10)) != ESP_OK || m.data_length_code < 2) continue;
    bool nossa = m.extd ? (m.identifier & 0x1FFFFF00) == 0x18DAF100 : (m.identifier & 0x7F8) == 0x7E8;
    if (!nossa) continue;
    int r = -1;
    for (int i = 0; i < nResp; i++) if (resp[i].origem == m.identifier) r = i;
    int tipo = m.data[0] >> 4;
    if (tipo == 0) {
      int len = m.data[0] & 15;
      if (len == 0 || len > 7 || len >= m.data_length_code) continue;
      if (m.data[1] == 0x7F) {
        if (len >= 3 && m.data[2] == req[0]) { if (m.data[3] == 0x78) { t = millis(); limite = 3000; } else nRecusa++; }
        continue;
      }
      if (n > 1 && (len < 2 || m.data[2] != req[1])) continue;
      if (m.data[1] != req[0] + 0x40 || r >= 0 || nResp >= 8) continue;
      Resposta &p = resp[nResp++];
      p.origem = m.identifier; p.n = p.total = len;
      for (int i = 0; i < len; i++) p.d[i] = m.data[1 + i];
    } else if (tipo == 1 && m.data_length_code == 8) {
      if (n > 1 && m.data[3] != req[1]) continue;
      if (m.data[2] != req[0] + 0x40 || r >= 0 || nResp >= 8) continue;
      Resposta &p = resp[nResp++];
      p.origem = m.identifier; p.total = ((m.data[0] & 15) << 8) | m.data[1]; p.n = 6;
      if (p.total > (int)sizeof(p.d)) p.total = sizeof(p.d);
      for (int i = 0; i < 6; i++) p.d[i] = m.data[2 + i];
      const uint8_t fc[8] = {0x30, 0, 0, 0, 0, 0, 0, 0};
      canEnvia(m.extd ? (0x18DA00F1UL | ((m.identifier & 0xFF) << 8)) : m.identifier - 8, fc);
      t = millis(); limite = 500;
    } else if (tipo == 2 && r >= 0) {
      Resposta &p = resp[r];
      for (int i = 1; i < m.data_length_code && p.n < p.total; i++) p.d[p.n++] = m.data[i];
    }
  }
  int k = 0;                                      // descarta mensagens incompletas
  for (int i = 0; i < nResp; i++) if (resp[i].n >= resp[i].total) resp[k++] = resp[i];
  nResp = k;
}

// ---------- linha K padrao ----------
void kEnviaMsg(const uint8_t *m, int n) {
  delay(60);
  limpa();
  for (int i = 0; i < n; i++) { enviaByte(m[i], 10400); delay(6); }
  for (int i = 0; i < n; i++) leByte(20);         // eco
}

int kLeMsg(uint8_t *b, int maxn, uint32_t espera) {   // devolve tamanho, ou 0
  int n = 0, c = leByte(espera), falta = -1;
  if (c < 0) return 0;
  b[n++] = c;
  while (n < maxn && n != falta) {
    if ((c = leByte(22)) < 0) break;
    b[n++] = c;
    if (proto == ISO_9141 && n == 11) break;
    if (proto != ISO_9141) {                      // KWP informa o tamanho
      int len = b[0] & 0x3F;
      if (n == 3 && len) falta = len + 4;
      if (n == 4 && !len) falta = b[3] + 5;
    }
  }
  if (n < 5) return 0;
  uint8_t soma = 0;
  for (int i = 0; i < n - 1; i++) soma += b[i];
  return soma == b[n - 1] ? n : 0;
}

void kPede(const uint8_t *req, int n) {
  uint8_t m[12];
  int k = 0;
  if (proto == ISO_9141) { m[k++] = 0x68; m[k++] = 0x6A; }
  else { m[k++] = 0xC0 | n; m[k++] = 0x33; }
  m[k++] = 0xF1;
  for (int i = 0; i < n; i++) m[k++] = req[i];
  uint8_t soma = 0;
  for (int i = 0; i < k; i++) soma += m[i];
  m[k++] = soma;
  kEnviaMsg(m, k);
  uint8_t b[140];
  uint32_t espera = 150;
  int tam;
  while (nResp < 8 && (tam = kLeMsg(b, sizeof b, espera)) > 0) {
    espera = 80;
    int cab = (proto != ISO_9141 && !(b[0] & 0x3F)) ? 4 : 3;
    int len = tam - cab - 1;
    if (len >= 3 && b[cab] == 0x7F && b[cab + 2] == 0x78) { espera = 3000; continue; }
    if (len >= 3 && b[cab] == 0x7F && b[cab + 1] == req[0]) { nRecusa++; continue; }
    if (len < 1 || len > (int)sizeof(resp[0].d) || b[cab] != req[0] + 0x40) continue;
    if (n > 1 && (len < 2 || b[cab + 1] != req[1])) continue;
    Resposta &p = resp[nResp++];
    p.origem = b[2]; p.n = p.total = len;
    for (int i = 0; i < len && i < (int)sizeof(p.d); i++) p.d[i] = b[cab + i];
    if (rapida) break;
  }
}

// ---------- J1850 VPW ----------
// O valor do bit esta na largura do pulso. Tempos em microssegundos.
bool vpwAtivo() { return digitalRead(VPW_RX) == LOW; }
void vpwPoe(bool a) { digitalWrite(VPW_TX, a ? HIGH : LOW); }

uint8_t vpwCrc(const uint8_t *d, int n) {
  uint8_t c = 0xFF;
  for (int i = 0; i < n; i++) {
    c ^= d[i];
    for (int b = 0; b < 8; b++) c = (c & 0x80) ? (c << 1) ^ 0x1D : c << 1;
  }
  return ~c;
}

// quanto tempo a linha fica neste nivel, ate um maximo
uint32_t vpwMede(bool nivel, uint32_t maximo) {
  uint32_t t = micros(), d;
  while ((d = micros() - t) < maximo) if (vpwAtivo() != nivel) return d;
  return maximo;
}

// recebe uma mensagem com CRC certo. Devolve o tamanho sem o CRC, ou 0
int vpwLe(uint8_t *b, int maxn, uint32_t ms) {
  uint32_t t0 = millis();
  while (millis() - t0 < ms) {
    if (!vpwAtivo()) continue;
    uint32_t d = vpwMede(true, 1000);
    if (d < 163 || d > 239) continue;             // nao e inicio de mensagem
    int bits = 0;
    bool nivel = false, bom = true;
    while (true) {
      d = vpwMede(nivel, 300);
      if (!nivel && d > 163) break;               // silencio: fim da mensagem
      if (d < 34 || d > 163 || bits >= maxn * 8) { bom = false; break; }
      bool longo = d > 96, um = nivel ? !longo : longo;
      if (bits % 8 == 0) b[bits / 8] = 0;
      b[bits / 8] = (b[bits / 8] << 1) | um;
      bits++;
      nivel = !nivel;
    }
    int n = bits / 8;
    if (bom && bits % 8 == 0 && n >= 2 && vpwCrc(b, n - 1) == b[n - 1]) return n - 1;
  }
  return 0;
}

// segura um nivel pelo tempo certo e confere a linha. 1 = certo, 0 = outro falou junto, -1 = a linha nao obedece
int vpwSegura(bool a, uint32_t us, uint32_t &alvo) {
  vpwPoe(a);
  uint32_t t = micros();
  alvo += us;
  while ((int32_t)(alvo - micros()) > 0) {
    if (micros() - t < 25) continue;
    if (vpwAtivo() != a) { vpwPoe(false); return a ? -1 : 0; }
  }
  return 1;
}

int vpwEnvia(const uint8_t *d, int n) {
  uint8_t m[12];
  for (int i = 0; i < n; i++) m[i] = d[i];
  m[n] = vpwCrc(d, n);
  for (int tenta = 0; tenta < 10; tenta++) {
    uint32_t t0 = millis(), quieto = micros();
    while (micros() - quieto < 320) {              // espera a linha livre
      if (vpwAtivo()) quieto = micros();
      if (millis() - t0 > 100) return -1;
    }
    int ok;
    portENTER_CRITICAL(&trava);
    uint32_t alvo = micros();
    ok = vpwSegura(true, 200, alvo);
    bool a = false;
    for (int i = 0; ok == 1 && i < (n + 1) * 8; i++) {
      bool um = (m[i / 8] >> (7 - i % 8)) & 1;
      ok = vpwSegura(a, (um != a) ? 128 : 64, alvo);
      a = !a;
    }
    vpwPoe(false);                                // numero par de bits: termina ativo e solta aqui
    portEXIT_CRITICAL(&trava);
    if (ok) return ok;
    delay(2);
  }
  return 0;
}

bool vpwTesta(bool fala) {
  vpwPoe(false); delay(2);
  bool solta = !vpwAtivo();
  for (int i = 0; !solta && i < 40; i++) { delay(1); solta = !vpwAtivo(); }
  vpwPoe(true); delayMicroseconds(150); bool puxa = vpwAtivo();
  vpwPoe(false); delayMicroseconds(60); bool volta = !vpwAtivo();
  if (fala) Tela.printf("J1850 solta: %s\nJ1850 ativa: %s\nJ1850 volta: %s\n", solta ? "OK" : "FALHOU", puxa ? "OK" : "FALHOU (sem a plaquinha isto e normal)", volta ? "OK" : "FALHOU");
  return solta && puxa && volta;
}

void vpwPede(const uint8_t *req, int n) {
  uint8_t m[8] = {0x68, 0x6A, 0xF1}, b[12];
  for (int i = 0; i < n; i++) m[3 + i] = req[i];
  if (vpwEnvia(m, 3 + n) != 1) return;
  uint32_t t = millis();
  int tam;
  while (nResp < 8 && millis() - t < 110) {       // a rede tem outras conversas: so interessa 48 6B
    if (!(tam = vpwLe(b, 12, 110 - (millis() - t) > 110 ? 1 : 110 - (millis() - t)))) continue;
    if (tam < 4 || b[0] != 0x48 || b[1] != 0x6B || b[3] != req[0] + 0x40) continue;
    if (n > 1 && b[4] != req[1]) continue;
    Resposta &p = resp[nResp++];
    p.origem = b[2]; p.n = p.total = tam - 3;
    for (int i = 0; i < p.n; i++) p.d[i] = b[3 + i];
    if (rapida) break;
  }
}

bool abreKwpRapido() {
  fechaRx(); kSolta(); delay(3000);
  proto = KWP_RAPIDO;
  abreRx(10400);
  kBaixo(); delay(25); kSolta(); delay(25);
  limpa();
  const uint8_t m[5] = {0xC1, 0x33, 0xF1, 0x81, 0x66};
  for (uint8_t b : m) { enviaByte(b, 10400); delay(6); }
  for (int i = 0; i < 5; i++) leByte(20);
  uint8_t r[20];
  int n = kLeMsg(r, sizeof r, 200);
  return n >= 5 && (r[3] == 0xC1 || r[4] == 0xC1);
}

bool abreLento() {
  fechaRx(); kSolta(); delay(3000);
  enderecoLento(0x33);
  abreRx(10400);
  limpa();
  int s = -1;
  uint32_t t = millis();
  while (millis() - t < 500 && s != 0x55) s = leByte(50);
  int k1 = leByte(60), k2 = leByte(60);
  if (s != 0x55 || k1 < 0 || k2 < 0) return false;
  delay(30);
  enviaByte(~k2, 10400);
  leByte(20);
  if (leByte(80) != 0xCC) return false;
  proto = (k2 == 0x8F) ? KWP_LENTO : ISO_9141;
  return true;
}

// ---------- comum ----------
int pede(uint8_t modo, int pid = -1) {
  if (modo != 0x01 && modo != 0x03 && modo != 0x07 && modo != 0x09 && modo != 0x0A && !(modo == 0x04 && podeApagar)) return 0;
  uint8_t q[2] = {modo, (uint8_t)pid};
  nResp = nRecusa = 0;
  int nq = pid < 0 ? 1 : 2;
  if (ehCan(proto)) canPede(q, nq); else if (proto == J1850_VPW) vpwPede(q, nq); else kPede(q, nq);
  return nResp;
}

bool abre(Proto p) {
  bool ok = false;
  Tela.printf("Tentando %s... ", NOMES[p]);
  Tela.flush();
  if (ehCan(p)) { proto = p; ok = canAbre(p == CAN11_500 || p == CAN29_500, false, ehCan29(p) ? 29 : 11); }
  else if (p == J1850_VPW) { proto = p; ok = vpwTesta(false); }
  else if (p == KWP_RAPIDO) ok = abreKwpRapido();
  else ok = abreLento();
  if (ok) ok = pede(0x01, 0x00) > 0;
  Tela.println(ok ? "CONECTOU" : "nao");
  if (ok && proto != p) Tela.printf("(na verdade e %s)\n", NOMES[proto]);
  if (!ok) { canFecha(); fechaRx(); proto = NENHUM; }
  return ok;
}

void desconecta() { canFecha(); fechaRx(); }

bool conectaOBD(bool soVpw = false) {
  pino1(false);                                   // OBD2 padrao nunca usa o pino 1
  static Proto ultimo = NENHUM;
  if (soVpw) { if (abre(J1850_VPW)) { ultimo = proto; return true; } return false; }
  if (ehCan(ultimo) && canEscuta(ultimo == CAN11_500 || ultimo == CAN29_500) < 0) ultimo = NENHUM;
  if (ultimo != NENHUM && (ehCan(ultimo) || !sessaoMut) && abre(ultimo)) return true;
  ultimo = NENHUM;
  uint8_t lixo[12];                               // so escuta: ha conversa J1850 no pino 2?
  if (vpwLe(lixo, 12, 400) && abre(J1850_VPW)) { ultimo = proto; return true; }
  int e5 = canEscuta(true), e2 = e5 == 1 ? 0 : canEscuta(false);
  Tela.printf("Rede CAN: %s\n", e5 == 1 ? "trafego em 500k" : e2 == 1 ? "trafego em 250k"
                                : (e5 < 0 || e2 < 0) ? "sinal em velocidade desconhecida, nao vou transmitir" : "sem trafego espontaneo");
  bool desconhecida = e5 != 1 && e2 != 1 && (e5 < 0 || e2 < 0);
  if (!desconhecida) {
    if (e2 != 1 && (abre(CAN11_500) || abre(CAN29_500))) { ultimo = proto; return true; }
    if (e5 != 1 && (abre(CAN11_250) || abre(CAN29_250))) { ultimo = proto; return true; }
  }
  if (!desconhecida && abre(J1850_VPW)) { ultimo = proto; return true; }
  if (sessaoMut) { Tela.println("Linha K ja em modo Mitsubishi: use m ou v. Para OBD2 padrao, desligue a chave e reinicie o ESP32."); return false; }
  if (!testaPlaca()) { Tela.println("Linha K com problema: nao testei KWP nem ISO."); return false; }
  if (abre(KWP_RAPIDO) || abre(ISO_9141)) { ultimo = proto; return true; }
  Tela.println("Nenhum protocolo OBD2 padrao respondeu. Chave em ON? Se for Mitsubishi antigo, digite p e depois s.");
  return false;
}

void mostraFalhas(uint8_t modo, const char *titulo) {
  Tela.printf("%s:", titulo);
  if (!pede(modo)) { Tela.println(" sem resposta"); return; }
  int n = 0;
  for (int r = 0; r < nResp; r++)
    for (int i = ehCan(proto) ? 2 : 1; i + 1 < resp[r].n; i += 2) {
      uint8_t a = resp[r].d[i], b = resp[r].d[i + 1];
      if (!a && !b) continue;
      Tela.printf(" %c%X%X%02X", "PCBU"[a >> 6], (a >> 4) & 3, a & 15, b);
      n++;
    }
  Tela.println(n ? "" : " nenhuma");
}

struct Pid { uint8_t id; const char *nome, *un; float a, b; int bytes; };   // valor = bruto * a + b
const Pid PIDS[] = {
  {0x0C, "Rotacao", "rpm", 0.25f, 0, 2},          {0x05, "Agua", "C", 1, -40, 1},
  {0x0B, "Pressao coletor", "kPa", 1, 0, 1},      {0x10, "MAF", "g/s", 0.01f, 0, 2},
  {0x0F, "Ar admissao", "C", 1, -40, 1},          {0x04, "Carga", "%", 100 / 255.0f, 0, 1},
  {0x11, "Borboleta", "%", 100 / 255.0f, 0, 1},   {0x0D, "Velocidade", "km/h", 1, 0, 1},
  {0x06, "Ajuste curto", "%", 100 / 128.0f, -100, 1}, {0x07, "Ajuste longo", "%", 100 / 128.0f, -100, 1},
  {0x42, "Tensao central", "V", 0.001f, 0, 2},
};
uint8_t suporta[0x61];

void leSuportados() {
  for (uint8_t &x : suporta) x = 0;
  for (int base = 0; base <= 0x40; base += 0x20) {
    if (base && !suporta[base]) break;
    pede(0x01, base);
    for (int r = 0; r < nResp; r++) {
      if (resp[r].n < 6 || resp[r].d[1] != base) continue;
      for (int i = 0; i < 32; i++) if (resp[r].d[2 + i / 8] & (0x80 >> (i % 8))) suporta[base + i + 1] = 1;
    }
  }
}

void mostraValores() {
  for (const Pid &p : PIDS) {
    if (!suporta[p.id] || !pede(0x01, p.id)) continue;
    const Resposta &r = resp[0];
    if (r.n < 2 + p.bytes || r.d[1] != p.id) continue;
    int bruto = p.bytes == 2 ? r.d[2] * 256 + r.d[3] : r.d[2];
    Tela.printf("%s=%.1f%s  ", p.nome, bruto * p.a + p.b, p.un);
  }
  Tela.println();
}

void leOBD(bool vivo) {
  if (!conectaOBD()) return;
  leSuportados();
  if (vivo) {
    Tela.println("Ao vivo. Qualquer tecla para.");
    while (!Tela.available()) mostraValores();
  } else {
    Tela.print("Leituras disponiveis:");
    for (int i = 1; i <= 0x60; i++) if (suporta[i]) Tela.printf(" %02X", i);
    Tela.println();
    mostraFalhas(0x03, "Falhas gravadas");
    mostraFalhas(0x07, "Falhas pendentes");
    mostraValores();
  }
  desconecta();
}

// =====================================================================
//  APLICATIVO: comandos que comecam com @ e respostas de uma linha com @
//  @C conecta (@C 8 = so J1850)   @L 0C,05 ao vivo   @S para   @F falhas   @A APAGAR apaga   @I chassi   @Q desconecta
//  @M 17,2A Mitsubishi ao vivo
// =====================================================================
bool appLigado = false;
uint32_t ultimoPedido = 0;

// espera o Bluetooth dar conta, em vez de perder leituras
void appRitmo(uint32_t ms) {
  delay(ms);
  uint32_t t = millis();
  while (bleLigado && xStreamBufferBytesAvailable(filaSai) > 1500 && millis() - t < 500) delay(2);
}

void appErro(const char *e) { Tela.printf("@E %s\n", e); }

bool appPronto() { if (!appLigado) appErro("conecte primeiro"); return appLigado; }

void appConecta(const char *arg) {
  if (appLigado) desconecta();
  appLigado = false;
  if (!conectaOBD(strchr(arg, '8') != nullptr)) { appErro("nenhum protocolo OBD2 respondeu"); return; }
  leSuportados();
  appLigado = true;
  Tela.printf("@C %d ", (int)proto);
  bool um = false;
  for (int i = 1; i <= 0x60; i++) if (suporta[i]) { Tela.printf(um ? ",%02X" : "%02X", i); um = true; }
  Tela.println();
  ultimoPedido = millis();
}

int listaHex(const char *t, uint8_t *v, int maxn) {
  int n = 0;
  while (*t && n < maxn) {
    if (!isxdigit((unsigned char)*t)) { t++; continue; }
    char *fim;
    v[n++] = (uint8_t)strtol(t, &fim, 16);
    t = fim;
  }
  return n;
}

void appVivo(const char *arg) {
  if (!appPronto()) return;
  uint8_t v[24], mudo[24] = {0};
  int n = listaHex(arg, v, 24), seguidas = 0;
  if (!n) { appErro("lista vazia"); return; }
  rapida = true;
  while (!Tela.available() && !bleCaiu) {
    int vivos = 0;
    for (int i = 0; i < n && !Tela.available(); i++) {
      if (v[i] > 0x60 || !suporta[v[i]] || mudo[i] >= 5) continue;
      vivos++;
      if (!pede(0x01, v[i]) || resp[0].d[1] != v[i]) {
        mudo[i]++;
        if (++seguidas > 12) { appErro("perdeu a conexao"); rapida = false; appLigado = false; desconecta(); return; }
        continue;
      }
      seguidas = 0; mudo[i] = 0;
      Tela.printf("@V %lu %02X ", (unsigned long)millis(), v[i]);
      for (int k = 2; k < resp[0].n && k < 8; k++) Tela.printf("%02X", resp[0].d[k]);
      Tela.println();
      appRitmo(6);
    }
    if (!vivos) { appErro("sensores sem resposta"); break; }
  }
  rapida = false;
  ultimoPedido = millis();
}

void appFalhas() {
  if (!appPronto()) return;
  const uint8_t modos[] = {0x03, 0x07, 0x0A};
  if (suporta[1] && pede(0x01, 0x01))             // luz da injecao e testes internos, uma linha por central
    for (int r = 0; r < nResp; r++) if (resp[r].n >= 6)
      Tela.printf("@P %02X%02X%02X%02X\n", resp[r].d[2], resp[r].d[3], resp[r].d[4], resp[r].d[5]);
  for (uint8_t m : modos) {
    int ok = pede(m);
    Tela.printf("@F %02X %s", m, ok ? "ok" : "mudo");
    for (int r = 0; r < nResp; r++)
      for (int i = ehCan(proto) ? 2 : 1; i + 1 < resp[r].n; i += 2) {
        uint8_t a = resp[r].d[i], b = resp[r].d[i + 1];
        if (a || b) Tela.printf(" %c%X%X%02X", "PCBU"[a >> 6], (a >> 4) & 3, a & 15, b);
      }
    Tela.println();
  }
  ultimoPedido = millis();
}

void appApaga(const char *arg) {
  if (!appPronto()) return;
  if (!strstr(arg, "APAGAR")) { appErro("falta confirmar"); return; }
  if (!pede(0x01, 0x0C)) { appErro("nao li a rotacao, nao vou apagar"); return; }
  for (int r = 0; r < nResp; r++) {
    if (resp[r].n < 4) { appErro("nao li a rotacao, nao vou apagar"); return; }
    if (resp[r].d[2] || resp[r].d[3]) { appErro("desligue o motor e deixe so a chave ligada"); return; }
  }
  podeApagar = true;
  int n = pede(0x04);
  podeApagar = false;
  if (n && !nRecusa) Tela.println("@A ok"); else appErro("a central recusou apagar");
  ultimoPedido = millis();
}

void appChassi() {
  if (!appPronto()) return;
  char c[24]; int k = 0;
  pede(0x09, 0x02);
  for (int r = 0; r < nResp; r++) {
    if (ehCan(proto) && r) break;                 // no CAN basta a primeira central
    for (int i = 3; i < resp[r].n && k < 17; i++) if (isalnum(resp[r].d[i])) c[k++] = resp[r].d[i];
  }
  c[k] = 0;
  Tela.printf("@I %s\n", c);
  ultimoPedido = millis();
}

void appMitsu(const char *arg) {
  if (!exigeMitsu()) { appErro("ligue o modo Mitsubishi"); return; }
  uint8_t v[16];
  int n = listaHex(arg, v, 16), falhas = 0;
  if (!n) { appErro("lista vazia"); return; }
  if (!conecta()) { appErro("a central nao conectou"); return; }
  while (!Tela.available() && !bleCaiu) {
    for (int i = 0; i < n && !Tela.available(); i++) {
      if (!permitido(v[i])) continue;
      int x = pergunta(v[i]);
      if (x < 0) { if (++falhas > 20) { appErro("perdeu a conexao"); fechaRx(); return; } continue; }
      falhas = 0;
      Tela.printf("@M %lu %02X %d\n", (unsigned long)millis(), v[i], x);
      appRitmo(4);
    }
    bool algum = false;
    for (int i = 0; i < n; i++) if (permitido(v[i])) algum = true;
    if (!algum) { appErro("lista bloqueada"); break; }
  }
  fechaRx();
}

// Leitura propria da montadora. So os servicos 21 e 22, que apenas leem. Um pedido, uma central.
// @X 7E0 7E8 22F40C  ->  @X ok 0D48 | @X nao 31 (a central recusou) | @X mudo
void appExtra(const char *a) {
  if (!appLigado) { appErro("conecte primeiro"); return; }
  if (proto != CAN11_500 && proto != CAN11_250) { appErro("extras so em CAN de 11 bits"); return; }
  unsigned tx = 0, rx = 0; char h[8] = "";
  if (sscanf(a, "%3x %3x %7s", &tx, &rx, h) != 3) { appErro("pedido invalido"); return; }
  uint8_t q[8] = {0};
  int n = strlen(h) / 2;
  for (int i = 0; i < n; i++) {
    unsigned b;
    if (!isxdigit(h[2 * i]) || !isxdigit(h[2 * i + 1]) || sscanf(h + 2 * i, "%2x", &b) != 1) { appErro("pedido invalido"); return; }
    q[i + 1] = b;
  }
  q[0] = n;
  bool leitura = strlen(h) % 2 == 0 && ((q[1] == 0x22 && n == 3) || (q[1] == 0x21 && n == 2));
  if (!leitura || tx < 0x600 || tx > 0x7FF || tx == 0x7DF || rx < 0x600 || rx > 0x7FF || rx == tx) { appErro("so leitura 21 ou 22"); return; }
  if (filtroAtual != (int)rx && !canAbre(proto == CAN11_500, false, rx)) { appErro("nao abriu o CAN"); return; }
  twai_message_t m;
  while (twai_receive(&m, 0) == ESP_OK) {}
  static uint8_t d[128];
  int tem = 0, total = 0; uint8_t seq = 1;
  uint32_t t = millis(), limite = 150;
  if (!canEnvia(tx, q)) { Tela.println("@X mudo"); return; }
  while (millis() - t < limite) {
    if (twai_receive(&m, pdMS_TO_TICKS(5)) != ESP_OK || m.extd || m.identifier != rx || m.data_length_code < 2) continue;
    int tipo = m.data[0] >> 4;
    if (tipo == 0 && !total) {
      int len = m.data[0] & 15;
      if (len < 1 || len >= m.data_length_code) continue;
      if (m.data[1] == 0x7F) {
        if (len < 3 || m.data[2] != q[1]) continue;
        if (m.data[3] == 0x78) { t = millis(); limite = 3000; continue; }
        Tela.printf("@X nao %02X\n", m.data[3]); return;
      }
      if (m.data[1] != q[1] + 0x40 || len < n || memcmp(m.data + 2, q + 2, n - 1)) continue;
      memcpy(d, m.data + 1, len); tem = total = len;
    } else if (tipo == 1 && !total && m.data_length_code == 8) {
      if (m.data[2] != q[1] + 0x40 || memcmp(m.data + 3, q + 2, n - 1)) continue;
      total = ((m.data[0] & 15) << 8) | m.data[1];
      if (total > (int)sizeof(d)) total = sizeof(d);
      memcpy(d, m.data + 2, 6); tem = 6;
      const uint8_t fc[8] = {0x30, 0, 0, 0, 0, 0, 0, 0};
      canEnvia(tx, fc);
      t = millis(); limite = 500;
    } else if (tipo == 2 && total) {
      if ((m.data[0] & 15) != (seq & 15)) break;   // faltou um pedaco
      seq++;
      for (int i = 1; i < m.data_length_code && tem < total; i++) d[tem++] = m.data[i];
    }
    if (total && tem >= total) {
      Tela.print("@X ok ");
      for (int i = n; i < total; i++) Tela.printf("%02X", d[i]);
      Tela.println();
      return;
    }
  }
  Tela.println("@X mudo");
}

void app() {                                      // ja leu o '@'
  char l[96]; int n = 0;
  uint32_t t = millis();
  while (millis() - t < 300) {
    if (!Tela.available()) { delay(1); continue; }
    char c = Tela.read();
    if (c == '\n' || c == '\r') break;
    if (n < 95) l[n++] = c;
  }
  l[n] = 0;
  const char *arg = n > 1 ? l + 1 : "";
  switch (l[0]) {
    case 'C': appConecta(arg); break;
    case 'L': appVivo(arg); break;
    case 'F': appFalhas(); break;
    case 'A': appApaga(arg); break;
    case 'I': appChassi(); break;
    case 'M': appMitsu(arg); break;
    case 'X': appExtra(arg); break;
    case 'Q': desconecta(); appLigado = false; Tela.println("@Q"); break;
    case 'S': Tela.println("@S"); break;
    default: appErro("comando desconhecido");
  }
}

void menu() {
  Tela.println("\nQUALQUER CARRO:  a = le falhas e valores | l = ao vivo | t = testa linha K | j = testa J1850");
  Tela.println("MITSUBISHI ANTIGO:  p = liga/desliga o modo | s = procura | f = procura em todos (11 min) | m = le sensores | d = falhas (teste) | v = ao vivo | g1021 = ao vivo de 10 a 21 | e = so escuta");
  Tela.println(modoMitsu ? "Modo Mitsubishi: LIGADO" : "Modo Mitsubishi: desligado");
}

void setup() {
  digitalWrite(PINO_MITSU, LOW);                  // pino 1 solto antes de qualquer coisa
  pinMode(PINO_MITSU, OUTPUT);
  digitalWrite(VPW_TX, LOW);
  pinMode(VPW_TX, OUTPUT);
  digitalWrite(VPW_TX, LOW);
  pinMode(VPW_RX, INPUT_PULLUP);                  // sem a plaquinha: le linha solta
  digitalWrite(PINO_MITSU, LOW);
  kSolta();
  pinMode(PINO_TX, OUTPUT);
  kSolta();
  pinMode(PINO_RX, INPUT);
  Serial.begin(115200);
  bleComeca();
  delay(500);
  Tela.println("\nScanLivre v12");
  Tela.println(CIRCUITO == 2 ? "Linha K: chip L9637D" : "Linha K: transistores");
  menu();
}

void loop() {
  if (bleCaiu) {                                  // celular saiu: solta o pino 1 e larga o carro
    bleCaiu = false;
    pino1(false);
    if (appLigado) { desconecta(); appLigado = false; }
  }
  static uint32_t ultimoUso = 0;
  if (Tela.available() || !modoMitsu) ultimoUso = millis();
  else if (millis() - ultimoUso > 600000UL) { pino1(false); ultimoUso = millis(); }  // 10 min parado: solta o pino 1
  if (!Tela.available()) {
    if (appLigado && !ehCan(proto) && millis() - ultimoPedido > 2000) {
      static int semResposta = 0;
      semResposta = pede(0x01, 0x00) ? 0 : semResposta + 1;
      ultimoPedido = millis();
      if (semResposta >= 2) { semResposta = 0; appLigado = false; desconecta(); appErro("perdeu a conexao"); }
    }  // nao deixa a linha K dormir
    return;
  }
  char c = Tela.read();
  if (c == '\n' || c == '\r') return;
  if (c == '@') { app(); return; }
  if (appLigado && isalpha((unsigned char)c)) { desconecta(); appLigado = false; }
  delay(60);                                      // recebe o resto da linha
  char arg[5] = "";
  int na = 0;
  while (Tela.available()) { char x = Tela.read(); if (isxdigit(x) && na < 4) arg[na++] = x; }
  arg[na] = 0;
  if (c == 't') testaPlaca();
  else if (c == 'a') leOBD(false);
  else if (c == 'l') leOBD(true);
  else if (c == 'j') vpwTesta(true);
  else if (c == 'p') pino1(!modoMitsu);
  else if (strchr("sfmdvg", c) && !exigeMitsu()) {}
  else if (c == 's') procura(false);
  else if (c == 'f') procura(true);
  else if (c == 'e') escutaLinha();
  else if (c == 'm') leTudo();
  else if (c == 'd') leFalhasDiesel();
  else if (c == 'v') aoVivo(0x00, 0x81);
  else if (c == 'g' && na == 4) { long x = strtol(arg, nullptr, 16); aoVivo(x >> 8, x & 0xFF); }
  else return;
  while (Tela.available()) Tela.read();
  menu();
}
