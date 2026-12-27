# ScanLivre para Android

O mesmo ScanLivre do site, dentro de um aplicativo, com o [Capacitor](https://capacitorjs.com). **Em desenvolvimento: ainda não foi testado num celular.**

- `nativo.js`: a ponte. Faz o Bluetooth, a voz, a tela acesa e os arquivos do Android responderem como os do Chrome. O resto do código é o da pasta de cima.
- `monta.mjs`: copia o site para `www` e junta a ponte.
- `android/`: o projeto Android.

O GitHub monta o arquivo de instalação a cada envio no ramo `android` (aba Actions, "Aplicativo Android", em Artifacts), e deixa o mais novo no ramo `apk-teste`. Para montar no computador: Node 24, Java 21 e o Android SDK, depois `npm ci`, `npm run monta` e, na pasta `android`, `./gradlew assembleDebug`.

A versão de teste é assinada com `teste.keystore`, uma chave pública de propósito, e se instala separada, com final `.teste`. A chave da loja nunca deve entrar no repositório.

Falta: gravar com a tela apagada, leitores ELM327 comuns e a publicação na Play Store.
