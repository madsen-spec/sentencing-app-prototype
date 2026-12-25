package com.example.colloquy;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TextScalePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // The page paints its own colors. This one shows for a moment when the keyboard opens or the screen turns.
        if (getBridge() != null) {
            getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.paper));
            // The page scales its own type from TextScalePlugin. Without this the web view would enlarge it a second time.
            getBridge().getWebView().getSettings().setTextZoom(100);
        }
    }
}
