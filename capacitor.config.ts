import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rattletown.app',
  appName: 'Rattletown',
  webDir: 'dist',
  backgroundColor: '#16222e',
  ios: { contentInset: 'never' },
  plugins: {
    SystemBars: { hidden: true, initialViewportFitValueHint: 'cover' },
  },
};

export default config;
