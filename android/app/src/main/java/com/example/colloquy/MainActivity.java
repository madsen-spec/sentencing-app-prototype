package com.example.colloquy;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(TextScalePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // A page of a complaint or a case can be on the screen. The list of recent apps shows no picture of it.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            setRecentsScreenshotEnabled(false);
        }
        // The page paints its own colors. This one shows for a moment when the keyboard opens or the screen turns.
        if (getBridge() != null) {
            getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.paper));
            // The page scales its own type from TextScalePlugin. Without this the web view would enlarge it a second time.
            getBridge().getWebView().getSettings().setTextZoom(100);
        }
    }

    // Before Android 13 only this flag keeps the picture out. It also forbids screenshots, so it stands only while the app is not in front.
    private void cover(boolean on) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return;
        }
        if (on) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    @Override
    public void onPause() {
        cover(true);
        super.onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        cover(false);
    }
}
