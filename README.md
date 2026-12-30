# ScanLivre

Leitor de diagnóstico automotivo aberto, feito com ESP32, e um aplicativo que roda no Chrome por Bluetooth.

**Abrir o aplicativo:** https://samuelwn21.github.io/scanlivre/

Ele abre em modo demonstração, com um carro simulado. Dá para conhecer tudo sem ter o leitor.

## O que faz

- Lê falhas e mostra a descrição. Cerca de 2.500 falhas estão em português.
- Mostra a luz da injeção, os testes internos e o que mudou desde a última leitura.
- Apaga falhas, só com o motor parado e depois de ler.
- Mostra sensores um a um, com gráfico, mínimo, máximo e gravação.
- Lê sensores próprios da montadora em alguns carros com rede CAN: câmbio, bateria, freios e detalhes do motor. Só leitura.
- Gráfico da sonda lambda ao vivo, com avaliação da resposta.
- Roteiro (planilha de trilha pelo GPS): quem mapeia grava o caminho, marca as referências e manda um arquivo; os outros seguem num mapa inclinado, com a linha do caminho, ou só pelos símbolos e a distância. Mostra o tempo até o fim e a chegada prevista pelo ritmo de quem gravou, cria o caminho de volta e abre trilhas de outros aplicativos em GPX, KML e KMZ, direto do WhatsApp no Android. Funciona sem internet, e dá para guardar antes o mapa de ruas, rios e matas em volta do caminho. Só testado em simulação.
- Arrancada: 0 a 100, 100, 201 e 402 metros, distância digitada e retomada, juntando o GPS e o acelerômetro do celular (`arrancadacalc.js`). Mostra a margem de erro, o mapa e o clima e, com o leitor ligado, os sensores e as marchas. Uma medição real no Clio, sem o leitor; falta conferir contra outra fonte.
- Marcha engatada, calculada pela rotação e pela velocidade (`marchas.js`): no Painel, nos Logs, no Trajeto e na Arrancada. Clio 2014 e Fox 1.6 MSI de seis marchas têm tabela; os outros manuais o aplicativo aprende andando. Não serve para automático nem CVT. Conferida com logs reais dos dois, ainda não ao vivo.
- Compartilhar várias gravações de uma vez, nos Logs, no Trajeto, na Moto, no Rally e na Arrancada. Use só em pista fechada ou lugar permitido.
- Diagnóstico com o Claude: envia falhas, sensores e o relato do motorista, e recebe hipóteses e testes a fazer. Pode acompanhar ao vivo.
- Modo Mitsubishi antigo (MUT-II), usado numa Pajero Full 2004 3.2 diesel.

## Protocolos

| Protocolo | Pino do OBD | Situação |
|---|---|---|
| MUT-II (Mitsubishi) | 7, com o 1 no terra | Funcionou na Pajero, com o circuito de transistores |
| ISO 9141-2 e KWP2000 | 7 | Passou no simulador, falta testar em carro |
| CAN 11 e 29 bits, 250k e 500k | 6 e 14; outros pinos pelo seletor da placa (ex.: 3 e 8 no Peugeot 3008), ainda sem teste em carro | Na placa, passou no simulador e falta testar em carro. Com leitor ELM327, funcionou em CAN de 11 bits |
| J1850 VPW (Chrysler e GM antigos) | 2 | Passou no simulador, falta montar e testar |

O Bluetooth da placa conectou no aplicativo pelo Chrome do computador, ainda sem ler um carro. **É um projeto em desenvolvimento.**

## Como montar

1. `documentos/ScanLivre_placa_principal.pdf`: esquema, lista de peças e testes.
2. `documentos/ScanLivre_placa_perfurada.pdf`: desenho da placa, fio por fio.
3. `documentos/ScanLivre_plaquinha_J1850.pdf`: circuito opcional para Chrysler e GM antigos.
4. Grave `esp32/scanlivre/scanlivre.ino` num ESP32 comum (WROOM). Na Arduino IDE, use a placa "ESP32 Dev Module" e Partition Scheme: Huge APP. O programa vem para o chip L9637D. Na placa com transistores, mude para `#define CIRCUITO 1`.

O Painel é um dash personalizável. Vem com quatro prontos: Cockpit 3D, Clássico, Pista e Mapa. Toque em Editar para mover, mudar o tamanho, trocar a informação, a cor, a escala e o aviso de cada mostrador. Dá para criar outros, e cada um guarda um arranjo em pé e outro deitado, só naquele aparelho. O consumo em km/L é uma estimativa. O dash foi testado só com o carro simulado.

A tela Logs grava vários sensores ao mesmo tempo e fica só no aparelho. Tem gráficos com o mesmo tempo, zoom, resumo, marcas e arquivo CSV para baixar e abrir. O leitor pergunta um sensor por vez, e cada leitura leva o tempo do relógio dele. Testada só com o carro simulado.

A tela Pista cronometra voltas e grava trajetos com o GPS e o acelerômetro do celular, e não precisa do leitor. Na volta: tempo, diferença ao vivo para a melhor, força G, setores automáticos, comparação curva a curva e bateria de kart com classificação e corrida. No track day e no trajeto dá para gravar junto os sensores do carro, já com uma seleção pronta. Um botão pede ao Claude onde a pessoa foi bem e onde melhorar: vão só números, sem latitude nem longitude. No trajeto: tempo, médias, paradas, freadas, arrancadas e curvas fortes. As contas ficam em `pistacalc.js` e o exemplo simulado em `pistaexemplo.js`. **Testada só com dados simulados.** No Chrome, o GPS costuma dar uma posição por segundo, então o tempo de volta vai até o décimo. A tela precisa ficar ligada com o aplicativo aberto.

**Moto (viagem, passeio ou trilha):** distância, média, tempo rodando e parado, subida e descida, força G e inclinação estimada. **Rally:** parcial que zera num toque, total, ajuste do hodômetro e adiantado ou atrasado contra a média pedida, para prova de regularidade ou trilha de jipe. A altitude vem do GPS (ou do barômetro, se o celular tiver) e erra alguns metros. A moto é um modo separado, sem leitor, com painel próprio (velocidade, inclinação, força G, tempo e distância). A rotação pode vir do som do motor, com escolha de 2 ou 4 tempos e de cilindros; é uma estimativa, e o vento atrapalha. Na análise, o mapa e os gráficos aproximam juntos, com as ruas por baixo se a pessoa quiser. **Testados só com dados simulados.**

**Desafio:** grave um trecho uma vez e tente de novo. O tempo começa sozinho na largada e para na chegada, com a diferença ao vivo, pontos de controle no meio e todas as tentativas guardadas. Na corrida aparece o mesmo mapa inclinado do Roteiro, com a posição da melhor tentativa. Tocando no caminho dá para pôr pontos de controle e instruções, como vire à esquerda ou buraco. Vale por menor tempo, só em lugar fechado ou evento organizado, ou por regularidade, que é passar em cada ponto no tempo certo. Com o leitor conectado, grava até 8 sensores do carro e compara com a melhor tentativa ao longo do trecho. Usa o GPS do celular, então cada tempo vem com a margem de erro, e diferença menor que a margem conta como empate. O desafio vai para outro aparelho num arquivo, e as tentativas se juntam. **Testado só com GPS simulado.**

O botão **Correr de kart** liga o modo kart. O aplicativo muda todo: painel com um kart 3D (desenho próprio), velocidade, força G e tempo de volta, sem as telas de OBD2. Esses números vêm do celular; sem GPS nem gravação, aparece um kart simulado, com aviso. O painel mostra a diferença para a melhor volta (verde ganhando, vermelho perdendo), os três setores (roxo: melhor da sessão, verde: melhorou, amarelo: piorou) e a volta ideal, que soma os melhores setores.

**Bateria:** os minutos da classificação e da corrida são só uma referência. A classificação termina quando o kart para no grid, e a corrida começa quando ele sai. Parada curta no meio não conta como fim.

**Sem GPS (kart indoor):** as voltas são reconhecidas pelo giroscópio e pelo acelerômetro. O aplicativo aprende a sequência de curvas em umas duas voltas e estima o traçado e a velocidade. A escolha pode ser automática, só com GPS ou sem GPS. Na simulação com vibração, a maioria das voltas errou até 0,4 s, e a pior perto de 0,8 s. Nunca foi testado num kart de verdade.

O mapa é opcional e só mostra onde o carro está, sem rota. Usa o GPS e a internet do aparelho. Ele gira com o carro, com as mesmas ruas do mapinha redondo e os nomes sempre em pé. Também dá para deixar o norte em cima: aí as imagens são do [OpenStreetMap](https://www.openstreetmap.org/copyright), cujo servidor recebe a região vista na tela. O servidor gratuito não dá garantia e não serve para muita gente: para uso maior, troque o endereço no começo de `mapa.js`.

O mapinha redondo (`minimapa.js`) desenha só as ruas e gira com o carro. As ruas vêm do [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/), dados do [OpenStreetMap](https://www.openstreetmap.org/copyright), sem chave e sem garantia. O mapa inclinado do roteiro (`guia.js`) usa a mesma fonte.

O carro 3D é desenho próprio (`carro3d.js`) e usa a biblioteca [three.js](https://threejs.org), licença MIT (`three.module.min.js`).

Depois de aberto uma vez, o aplicativo abre sem internet. Ele usa Web Bluetooth. Funciona no Chrome do Android e do computador, e não funciona no iPhone.

## Diagnóstico com o Claude

Cada pessoa usa a própria chave da API da Anthropic, digitada no aplicativo. Ela fica só no aparelho e vai direto para a Anthropic. O uso é cobrado na conta da chave. **Nunca coloque uma chave neste repositório.** Os dados do carro só saem do aparelho quando você pede a análise. O chassi não é enviado.

No **diagnóstico guiado**, o Claude escolhe testes de uma lista fixa (`guiado.js`), a pessoa faz com o carro parado e o aplicativo mede. O aplicativo para se o carro andar, se a água passar do limite ou se a rotação subir demais. Nenhum comando vai para o carro.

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
- Volkswagen e Audi antigos pelo KWP1281
- Volkswagen pela rede CAN (TP 2.0 e UDS)
- Mais proteção no circuito: CAN (NUP2105L) e transistor mais forte no pino 1

## Sensores da montadora

| Carro no aplicativo | De onde vêm os dados |
|---|---|
| Nivus, Polo, T-Cross, Golf, Audi A3 novo, Grand Cherokee nova | Do próprio modelo |
| Mitsubishi ASX e Outlander Sport 2.0 | Do próprio modelo (leituras de 2011, 2012, 2020 e 2021). A conta da temperatura do CVT vem do projeto [shlyahten/CVT](https://github.com/shlyahten/CVT) e bateu com um carro frio. Códigos próprios traduzidos dos manuais de oficina. Painel, ar-condicionado e pneus só com leitor ELM327, porque o programa da placa ainda não escuta esses endereços. |
| Fox 2015 | Tentativa, com dados de Polo, T-Cross e Nivus |
| Clio 2014 | Tentativa, com dados do Clio europeu |
| Peugeot 2008 THP | Tentativa, com dados do 2008 de 2021 |

Só entraram os sensores em que a conta bate com uma leitura real gravada na OBDb. No Fox 2015 e no Clio 2014, parte já respondeu em carro. Audi A3 2001, Grand Cherokee 2002 e Pajero não têm dados desse tipo.

**Biblioteca de carros.** Além desses, o buscador tem mais 126 modelos vindos da OBDb (`carros.json` e `biblioteca.json`, montados por `biblioteca/importa.py`). Só entra pedido de leitura (serviços 21 e 22), com resposta gravada de carro real e valor que faz sentido. **Nenhum foi testado pelo ScanLivre.** BMW, Mini, alguns Toyota, Honda, Fiat, Jeep e RAM precisam de leitor ELM327, porque a placa ainda não faz esse tipo de pergunta. Se você testar um, abra uma issue contando.

O aplicativo também sugere o carro pelo chassi (marca e, nas Américas, ano). Isso acontece só no aparelho, e a pessoa confirma.

## Créditos

| Projeto | O que veio dele | Licença |
|---|---|---|
| [OBDb](https://github.com/OBDb) | Sensores da montadora, em `extras.json`, `biblioteca.json` e `carros.json`, selecionados e traduzidos | CC BY-SA 4.0 |
| [AndrOBD](https://github.com/fr3ts0n/AndrOBD) | Falhas em português, em `falhas_pt.json`, com correções | GPL versão 3 |
| [OBDex](https://github.com/foerbsnavi/OBDex) | Falhas em inglês, em `codigos.json` | CC0 |

## Licença

[GNU GPL versão 3](LICENSE). Você pode usar, estudar, modificar e até vender. Quem distribuir uma versão modificada precisa abrir o código dela com a mesma licença. Sem garantia.

Os arquivos `extras.json`, `biblioteca.json` e `carros.json` são a exceção: eles vêm da OBDb e seguem a licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Leitores OBD2 comuns

Além da placa ScanLivre, o aplicativo conversa com leitores ELM327 (`elm.js`). No Chrome, só os de Bluetooth de baixa energia (BLE). No aplicativo Android, também os de Bluetooth comum, depois de pareados. No computador, os de Bluetooth comum pareados no Windows (só simulado). São mais lentos que a placa e não fazem o modo Mitsubishi antigo. **Testado em carro com leitor de Bluetooth comum: ASX 2011, Fox 2015 e Clio 2014. Os de baixa energia (BLE), só simulados.**

## Segurança e privacidade

- As gravações, os relatórios e a chave da API ficam só no aparelho.
- A página só executa código do próprio ScanLivre e só se conecta à Anthropic, ao Open-Meteo, aos mapas e às fontes do Google.
- O aplicativo só lê o carro. A única escrita é apagar falhas, com confirmação e o motor parado.
- Achou uma falha de segurança? Avise os autores antes de publicar.
- No Android, a gravação com a tela apagada usa um serviço com aviso fixo na barra. O microfone só liga se você marcar "Som do motor", e o áudio só é guardado se você pedir.
- O ranking não tem servidor. Os códigos trocados levam apelido, pista e tempos, sem o trajeto. Quem manda o código pode mentir o tempo.

## Levar gravações para outro aparelho

**Enviar**, dentro de um log, gravação da Pista, arrancada ou roteiro, gera um arquivo. No outro ScanLivre, **Abrir arquivo** reconhece o tipo sozinho e aceita vários de uma vez (`arquivo.js`). Relatórios em texto de arrancada e de log também abrem, com menos dados. O arquivo leva o lugar exato por onde a pessoa passou e não leva o chassi. Também abre GPX, KML e KMZ.

## Aplicativo de computador (teste)

A pasta `computador/` monta o ScanLivre para Windows (Electron). Ele tem as mesmas telas, liga a placa pelo **cabo USB** e conversa direto com o aplicativo do Claude:

1. Na tela Claude, aperte **Ligar ao Claude**. Isso acrescenta o ScanLivre na configuração do Claude e guarda uma cópia da anterior.
2. Feche o Claude por completo e abra de novo. Deixe o ScanLivre aberto.
3. Peça: "olhe o meu carro no ScanLivre".

O Claude só lê: estado, sensores, falhas e gravações. Não existe pedido de apagar falha nem de mudar nada. O cabo USB também funciona no Chrome do computador. O instalador não tem assinatura digital, então o Windows avisa que não conhece o programa.

## O que já foi testado

| Parte | Em carro ou kart | Simulado |
|---|---|---|
| Voltas, setores e fases da bateria | não | sim |
| Contagem sem GPS | não | sim |
| Moto, rally, altitude e inclinação | não | sim |
| Desafio, por tempo e por regularidade | não | sim |
| Painel da moto e rotação da moto pelo som | não | sim, com som inventado |
| Roteiro de trilha | não, só o teste parado no celular | sim |
| Arrancada, sem o leitor | uma vez, no Clio | sim |
| Arrancada com o leitor ligado | sim, no Fox 2015 e no Clio 2014; a conta que segue as rodas foi refeita com as leituras dessas 8 medições | sim |
| Retomada começando andando | não | sim |
| Marcha engatada | só com logs gravados do Clio e do Fox | sim |
| Sensores de fábrica do Fox 2015 e do Clio 2014 | sim, parte respondeu; alguns valores falta conferir | sim |
| Sensores de fábrica dentro dos Logs | sim, no Clio 2014 | sim |
| Sensores de fábrica dentro do trajeto | não | sim |
| Biblioteca de carros, BMW e CAN de 29 bits | não | sim, com respostas gravadas e leitor imitado |
| Reconhecer o carro pelo chassi | sim, no Clio 2014 | sim |
| Barra da sonda lambda | não | sim |
| Som do motor | não | sim, com som gerado |
| Gravação com a tela apagada | não | sim, com o serviço do Android imitado |
| Leitores ELM327 comuns | sim, em ASX 2011, Fox 2015 e Clio 2014 | sim |
| Sensores do carro com outro aplicativo na frente (Bluetooth comum) | não | sim |
| Cabo USB | não | sim |
| Ranking | não se aplica | sim |
| Aplicativo de Windows e ligação com o Claude | sim, no Clio 2014 com ELM327 por Bluetooth, só leitura | sim |
| Pedal em % | sim, no Clio 2014 e no Fox 2015 andando | sim |
| Pedal que aprende sozinho | não | sim |
| Inclinação da moto no painel, parada e andando | não | sim |
| Tempo da arrancada sem o rolamento antes da saída | conta refeita com 10 medições reais | sim |
| Sensores de fábrica na tela Sensores | não | sim, com leitor imitado |
| Combustível do Clio pelo painel | não: pedidos da OBDb, falta ver se o carro brasileiro responde | sim, com leitor imitado |
| Diagnóstico guiado | uma vez, no Clio: encerrou sem pedir teste, corrigido depois | sim, com leitor e respostas imitados |
| Levar gravações de um aparelho para outro | não se aplica | sim |
| Desenhar caminho e ligar trechos na mão | não | sim |
