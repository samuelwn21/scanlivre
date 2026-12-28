package io.github.samuelwn21.scanlivre;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SerialBt.class);
        registerPlugin(Fundo.class);
        registerPlugin(Recebe.class);
        super.onCreate(savedInstanceState);
        // com a tela apagada, a pagina continua lendo o carro: o Android nao deve tratar ela como dispensavel
        getBridge().getWebView().setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
    }
}
