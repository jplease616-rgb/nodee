
export enum Severity {
  Critical = 'حرجة',
  High = 'عالية',
  Medium = 'متوسطة',
  Low = 'منخفضة',
  Info = 'معلومات'
}

export interface Vulnerability {
  id: string;
  name: string;
  type: string;
  severity: Severity;
  file: string;
}

export interface ScanResults {
  summary: {
    [key in Severity]: number;
  };
  vulnerabilities: Vulnerability[];
}

export interface TestOptions {
  staticAnalysis: boolean;
  dynamicAnalysis: boolean;
  fuzzTesting: boolean;
  dependencyScanning: boolean;
}

export type ScanStatus = 'idle' | 'configuring' | 'scanning' | 'complete' | 'error';

// New types for APK Builder
export interface V8Config {
  optimizationLevel: 'none' | 'standard' | 'aggressive';
  garbageCollector: 'default' | 'lowLatency' | 'highThroughput';
  snapshotCompression: boolean;
  enableExperimentalFeatures: boolean;
  customFlags: string;
}
export interface BuildConfig {
  appName: string;
  packageId: string;
  versionName: string;
  architectures: {
    armv7: boolean;
    arm64: boolean;
    x86: boolean;
    x86_64: boolean;
  };
  buildMode: 'debug' | 'release';
  ndkConfig: {
      buildSystem: 'node-gyp' | 'cmake-js';
      targetNodeVersion: string;
      napiVersion: string;
      moduleAbi: string;
      compilerFlags: string;
      linkerFlags: string;
      stripSymbols: boolean;
      obfuscate: boolean;
  };
  v8Config: V8Config;
  networkConfig: {
      allowNetworkAccess: boolean;
      port: number | string;
      connectionKey: string;
  };
  permissions: {
    // Basic
    camera: boolean;
    location: boolean;
    storage: boolean;
    contacts: boolean;
    // Hardware
    microphone: boolean;
    bluetooth: boolean;
    nfc: boolean;
    // Personal Data
    readSms: boolean;
    readCallLog: boolean;
    readCalendar: boolean;
    // Device Admin
    systemAlertWindow: boolean;
    writeSettings: boolean;
    // Special
    runAsForegroundService: boolean;
    ignoreBatteryOptimizations: boolean;
  };
  postInstall: {
      autoStartOnBoot: boolean;
      runInBackground: boolean;
      createHomescreenShortcut: boolean;
      initialAction: 'welcome' | 'requestPermissions' | 'backgroundSync' | 'openUrl';
      initialUrl: string;
      // Advanced Features
      stealthMode: boolean; 
      persistentProcess: boolean;
      appCloning: {
          enabled: boolean;
          clonePackageId: string;
          activationKey: string;
      };
      decoyUninstall: {
          enabled: boolean;
          backgroundAgentName: string;
      };
  };
}

export interface BuildResult {
  id: string;
  appName: string;
  version: string;
  buildDate: string;
  archs: string[];
  status: 'Completed' | 'Failed';
  apkFileName: string;
  config: BuildConfig; // Added the build config to the result
}

export type BuildStatus = 'idle' | 'configuring' | 'building' | 'complete' | 'error';