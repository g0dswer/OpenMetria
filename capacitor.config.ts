import type { CapacitorConfig } from '@capacitor/cli'
export default {
  appId: 'org.humantrack.local',
  appName: 'OpenMetria',
  webDir: 'dist',
  loggingBehavior: 'none',
  ios: { contentInset: 'never' },
} satisfies CapacitorConfig
