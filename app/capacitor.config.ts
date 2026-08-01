import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jrwalker.fitness',
  appName: 'Fitness',
  webDir: 'dist',
  android: {
    // Open Food Facts 503-blocks generic-browser User-Agents on its search
    // endpoint (verified 2026-07-14). Overriding the WebView UA lets the
    // Android app call OFF directly — no proxy needed on the phone.
    overrideUserAgent: 'JamesFitness/1.0 (jrwalker502@gmail.com)',
  },
};

export default config;
