package com.rattletown.app;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LanPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Nobody touches the screen often enough in a lobby or while watching a friend.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
