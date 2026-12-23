# ScanLivre

Leitor de diagnóstico automotivo aberto, feito com ESP32, e um aplicativo que roda no Chrome por Bluetooth.

**Abrir o aplicativo:** https://samuelwn21.github.io/scanlivre/

Ele abre em modo demonstração, com um carro simulado. Dá para conhecer tudo sem ter o leitor.

## O que faz

- Lê falhas e mostra a descrição. As mais comuns estão em português.
- Mostra a luz da injeção, os testes internos e o que mudou desde a última leitura.
- Apaga falhas, só com o motor parado e depois de ler.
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
4. Grave `esp32/scanlivre/scanlivre.ino` num ESP32 comum (WROOM). Na Arduino IDE, use a placa "ESP32 Dev Module" e Partition Scheme: Huge APP. O programa vem para o chip L9637D. Na placa com transistores, mude para `#define CIRCUITO 1`.

Depois de aberto uma vez, o aplicativo abre sem internet. Ele usa Web Bluetooth. Funciona no Chrome do Android e do computador, e não funciona no iPhone.

## Diagnóstico com o Claude

Cada pessoa usa a própria chave da API da Anthropic, digitada no aplicativo. Ela fica só no aparelho e vai direto para a Anthropic. O uso é cobrado na conta da chave. **Nunca coloque uma chave neste repositório.** Os dados do carro só saem do aparelho quando você pede a análise. O chassi não é enviado.

## Formas de usar com o Claude

A mesma placa serve para todas: o programa fala por Bluetooth e pelo cabo USB.

| Forma | Precisa de | Situação |
|---|---|---|
| Demonstração, com carro simulado | Só abrir o aplicativo | Pronta |
| Celular ou computador, pelo aplicativo | Chave da API da Anthropic, cobrada por uso | Pronta, falta testar em carro |
| Computador, com o Claude lendo o aplicativo aberto no Chrome | Conta do Claude com a extensão do Chrome | Ideia, falta testar |
| Computador, com um conector próprio (servidor MCP) que lê o ESP32 pelo cabo ou Bluetooth | Conta do Claude, sem chave da API | Primeira versão em [`conector/`](conector/README.md), testada só com leitor simulado |

Falta confirmar em quais planos do Claude, inclusive o grátis, cada forma funciona.

## Cuidados

- Não use em caminhão de 24 V.
- Monte o protetor D4 (TVS 1.5KE27A). Sem ele, um pico do alternador pode queimar o leitor.
- Regule o LM2596 em 5,2 V antes de ligar no ESP32.
- O modo Mitsubishi liga o pino 1 ao terra. Não use em outros carros.
- Tire o leitor da tomada depois de usar.
- Não mexa no aplicativo dirigindo.
- Use por sua conta e risco.

## Como ajudar

O que mais falta é teste em carro. Abra uma issue com modelo, ano, motor, protocolo que apareceu e o que funcionou. Apague o chassi antes de enviar.

## Próximas etapas

- Testar o conector do Claude com o ESP32 e em carro
- Conexão pelo cabo USB também no aplicativo do Chrome
- Volkswagen e Audi antigos pelo KWP1281
- Volkswagen pela rede CAN (TP 2.0 e UDS)
- Placa de circuito impresso, com proteção no CAN (NUP2105L) e transistor mais forte e protegido no pino 1

## Créditos

Descrições de falhas em inglês: [OBDex](https://github.com/foerbsnavi/OBDex), dados em CC0.

## Licença

[GNU GPL versão 3](LICENSE). Você pode usar, estudar, modificar e até vender. Quem distribuir uma versão modificada precisa abrir o código dela com a mesma licença. Sem garantia.
