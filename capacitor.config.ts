import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.alonespace.personal',
  appName: 'Alone Space',
  webDir: 'dist',
  android: {
    // Everything ships inside the APK; no remote content is loaded.
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      // Edge-to-edge with correct env(safe-area-inset-*) values (Capacitor 8 core plugin).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
    SplashScreen: {
      launchShowDuration: 700,
      launchAutoHide: true,
      backgroundColor: '#151b2b',
      showSpinner: false,
    },
    Keyboard: {
      resizeOnFullScreen: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_moon',
      iconColor: '#A69BC9',
    },
  },
}

export default config
