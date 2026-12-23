# Conector do ScanLivre para o Claude no computador

Liga o ESP32 ao Claude do computador, sem chave da API. O Claude ganha ferramentas para ler falhas, ler sensores e gravar em CSV.

**Ele só lê.** Não apaga falhas e não liga o modo Mitsubishi.

**Situação:** passou em testes com um leitor simulado numa porta serial. Falta testar com o ESP32, com o Bluetooth, no Windows e em carro. Falta também confirmar em quais planos do Claude ele funciona.

## Instalar no Windows

1. Instale o [Python](https://www.python.org/downloads/) 3.10 ou mais novo. Marque "Add python.exe to PATH".
2. No GitHub, toque em **Code** e em **Download ZIP**. Extraia, por exemplo, em `C:\scanlivre`.
3. No Prompt de Comando: `py -m pip install -r C:\scanlivre\conector\requirements.txt`
4. No Claude do computador, abra Configurações, Desenvolvedor, Editar configuração. Coloque isto no arquivo. Se ele já tiver conteúdo, acrescente só a parte do `scanlivre`:

```json
{
  "mcpServers": {
    "scanlivre": {
      "command": "py",
      "args": ["C:\\scanlivre\\conector\\scanlivre_mcp.py"]
    }
  }
}
```

5. Feche o Claude por completo e abra de novo.

No Claude Code: `claude mcp add scanlivre -- py C:\scanlivre\conector\scanlivre_mcp.py`

## Usar

- Sem o leitor: "Conecte o ScanLivre na demonstração e leia as falhas."
- Com o leitor no cabo: "Conecte o ScanLivre pela porta USB e veja por que a marcha lenta oscila."
- Pelo Bluetooth: "Conecte o ScanLivre pelo Bluetooth."

Feche o Monitor Serial da Arduino IDE antes: só um programa usa a porta por vez. No Bluetooth, desconecte o celular.

Os valores lidos vão para o Claude como parte da conversa. O número do chassi não vai. As gravações ficam na pasta `ScanLivre` do seu usuário.
