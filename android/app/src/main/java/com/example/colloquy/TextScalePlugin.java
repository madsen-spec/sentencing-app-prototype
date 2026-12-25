package com.example.colloquy;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Tells the page how large the person has set text on this phone. */
@CapacitorPlugin(name = "TextScale")
public class TextScalePlugin extends Plugin {

    @PluginMethod
    public void get(PluginCall call) {
        JSObject result = new JSObject();
        result.put("value", (double) getContext().getResources().getConfiguration().fontScale);
        call.resolve(result);
    }
}
