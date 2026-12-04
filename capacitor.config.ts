import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.engayeidh.homeinspector',
  appName: 'Home Inspector Mobile',
  webDir: 'public',
  bundledWebRuntime: false,
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    allowsLinkPreview: false,
    scrollEnabled: true,
    scheme: 'HomeInspector',
    backgroundColor: '#000000',
  },
  server: {
    iosScheme: 'https',
    hostname: 'him.local',
  },
};

export default config;
