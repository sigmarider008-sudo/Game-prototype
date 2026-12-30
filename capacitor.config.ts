import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cinderbell.game',
  appName: 'Cinderbell',
  webDir: 'dist',
  backgroundColor: '#121621',
  android: {
    backgroundColor: '#121621',
    allowMixedContent: false,
  },
};

export default config;
