package org.humantrack.local;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle state) {
        registerPlugin(VaultBiometry.class);
        registerPlugin(ReleaseInstaller.class);
        super.onCreate(state);
    }
}
