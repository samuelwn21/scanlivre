# ScanLivre

Leitor de diagnóstico automotivo aberto, feito com ESP32, e um aplicativo que roda no Chrome por Bluetooth.

**Abrir o aplicativo:** https://samuelwn21.github.io/scanlivre/

Ele abre em modo demonstração, com um carro simulado. Dá para conhecer tudo sem ter o leitor.

## O que faz

- Lê falhas e mostra a descrição. As mais comuns estão em português.
- Apaga falhas, só com o motor parado e depois de salvar o relatório.
- Mostra sensores um a um, com gráfico, mínimo, máximo e gravação.
- Gráfico da sonda lambda ao vivo, com avaliação da resposta.
- Diagnóstico com o Claude: envia falhas, sensores e o relato do motorista, e recebe hipóteses e testes a fazer. Pode acompanhar ao vivo.
- Modo Mitsubishi antigo (MUT-II), usado numa Pajero Full 2004 3.2 diesel.

## Protocolos

| Protocolo | Pino do OBD | Situação |
|---|---|---|
| MUT-II (Mitsubishi) | 7, com o 1 no terra | Funcionou na Pajero, com o circuito de transistores |
| ISO 9141-2 e KWP2000 | 7 | Passou no simulador, falta testar em carro |
| CAN 11 e 29 bits, 250k e 500k | 6 e 14 | Passou no simulador, falta testar em carro |
| J1850 VPW (Chrysler e GM antigos) | 2 | Passou no simulador, falta montar e testar |

O Bluetooth compilou, mas ainda não foi testado num ESP32. **É um projeto em desenvolvimento.**

## Como montar

1. `documentos/ScanLivre_placa_principal.pdf`: esquema, lista de peças e testes.
2. `documentos/ScanLivre_placa_perfurada.pdf`: desenho da placa, fio por fio.
3. `documentos/ScanLivre_plaquinha_J1850.pdf`: circuito opcional para Chrysler e GM antigos.
4. Grave `esp32/scanlivre/scanlivre.ino` num ESP32 comum (WROOM). Na Arduino IDE, use a placa "ESP32 Dev Module" e Partition Scheme: Huge APP.

O aplicativo usa Web Bluetooth. Funciona no Chrome do Android e do computador, e não funciona no iPhone.

## Diagnóstico com o Claude

Cada pessoa usa a própria chave da API da Anthropic, digitada no aplicativo. Ela fica só no aparelho e vai direto para a Anthropic. O uso é cobrado na conta da chave. **Nunca coloque uma chave neste repositório.** Os dados do carro só saem do aparelho quando você pede a análise. O chassi não é enviado.

## Cuidados

- Não use em caminhão de 24 V.
- Regule o LM2596 em 5,2 V antes de ligar no ESP32.
- O modo Mitsubishi liga o pino 1 ao terra. Não use em outros carros.
- Tire o leitor da tomada depois de usar.
- Não mexa no aplicativo dirigindo.
- Use por sua conta e risco.

## Como ajudar

O que mais falta é teste em carro. Abra uma issue com modelo, ano, motor, protocolo que apareceu e o que funcionou. Apague o chassi antes de enviar.

## Próximas etapas

- Volkswagen e Audi antigos pelo KWP1281
- Volkswagen pela rede CAN (TP 2.0 e UDS)
- Placa de circuito impresso

## Créditos

Descrições de falhas em inglês: [OBDex](https://github.com/foerbsnavi/OBDex), dados em CC0.
