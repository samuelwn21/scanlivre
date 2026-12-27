package io.github.samuelwn21.scanlivre;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SerialBt.class);
        super.onCreate(savedInstanceState);
    }
}
