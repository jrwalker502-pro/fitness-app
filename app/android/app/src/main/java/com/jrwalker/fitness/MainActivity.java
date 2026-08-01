package com.jrwalker.fitness;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register app-local plugins BEFORE super.onCreate (the bridge is built there).
        registerPlugin(MediaRemotePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
