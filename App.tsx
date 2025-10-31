



import React, { useState, useCallback, useEffect, useRef } from 'react';
import Header from './components/Header';
import FileUpload from './components/FileUpload';
import ScanConfig from './components/ScanConfig';
import ResultsDashboard from './components/ResultsDashboard';
import VulnerabilityDetailModal from './components/VulnerabilityDetailModal';
import { LoadingSpinner, ShieldCheckIcon, BuildIcon, AndroidIcon, DownloadIcon, PackageIcon, WifiIcon, KeyIcon, BellAlertIcon, CogIcon, TerminalIcon, CpuChipIcon, DevicePhoneMobileIcon, ClipboardDocumentListIcon, ExclamationTriangleIcon, TrashIcon, InformationCircleIcon, ServerStackIcon } from './components/icons';
import type { ScanStatus, TestOptions, ScanResults, Vulnerability, Severity, BuildStatus, BuildConfig, BuildResult } from './types';
import { Severity as SeverityEnum } from './types';
import { buildAPI } from './src/services/apiService';


//================================================================================
// MOCK DATA GENERATION
//================================================================================

const generateMockScanResults = (options: TestOptions): ScanResults => {
    const vulnerabilities: Vulnerability[] = [];
    const summary: { [key in Severity]: number } = {
        [SeverityEnum.Critical]: 0, [SeverityEnum.High]: 0, [SeverityEnum.Medium]: 0, [SeverityEnum.Low]: 0, [SeverityEnum.Info]: 0,
    };
    const addVuln = (name: string, type: string, severity: Severity, file: string) => {
        vulnerabilities.push({ id: `vuln-${vulnerabilities.length}`, name, type, severity, file });
        summary[severity]++;
    };
    if (options.staticAnalysis) {
        if (Math.random() > 0.3) addVuln('تجاوز سعة المخزن المؤقت', 'Buffer Overflow', SeverityEnum.Critical, 'src/image_processing.cpp');
        if (Math.random() > 0.5) addVuln('استخدام بعد التحرير', 'Use-After-Free', SeverityEnum.High, 'src/event_handler.cpp');
        if (Math.random() > 0.2) addVuln('تسرب مؤشر فارغ', 'Null Pointer Dereference', SeverityEnum.Medium, 'src/utils.cpp');
    }
    if (options.dynamicAnalysis) {
        if (Math.random() > 0.6) addVuln('تسرب الذاكرة', 'Memory Leak', SeverityEnum.Medium, 'src/main.cpp');
        if (Math.random() > 0.4) addVuln('كتابة خارج الحدود', 'Out-of-Bounds Write', SeverityEnum.High, 'src/parser.cpp');
    }
    if (options.fuzzTesting) {
        if (Math.random() > 0.5) addVuln('انهيار بسبب عدد صحيح سالب', 'Integer Underflow Crash', SeverityEnum.Medium, 'src/math_lib.cpp');
    }
    if (options.dependencyScanning) {
        if (Math.random() > 0.3) addVuln('OpenSSL 1.1.1g - (CVE-2021-3449)', 'Outdated Dependency', SeverityEnum.Critical, 'deps/openssl');
        if (Math.random() > 0.5) addVuln('libuv 1.40.0 - (CVE-2020-8277)', 'Outdated Dependency', SeverityEnum.High, 'deps/libuv');
    }
    const severityOrder = [SeverityEnum.Critical, SeverityEnum.High, SeverityEnum.Medium, SeverityEnum.Low, SeverityEnum.Info];
    vulnerabilities.sort((a, b) => severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity));
    return { summary, vulnerabilities };
};

const generateMockBuildResult = (config: BuildConfig): BuildResult => {
    const selectedArchs = Object.entries(config.architectures)
        .filter(([, selected]) => selected)
        .map(([arch]) => {
            if (arch === 'armv7') return 'armeabi-v7a';
            if (arch === 'arm64') return 'arm64-v8a';
            return arch;
        });
    const appNameNormalized = config.appName.replace(/\s/g, '_');
    return {
        id: `build-${Date.now()}`,
        appName: config.appName,
        version: config.versionName,
        buildDate: new Date().toLocaleString('ar-EG'),
        archs: selectedArchs.length > 0 ? selectedArchs : ['N/A'],
        status: 'Completed',
        apkFileName: `${appNameNormalized}-${config.versionName}.apk`,
        config: { ...config } // Include the config in the result
    };
};

//================================================================================
// TABS COMPONENT
//================================================================================

const MainTabs: React.FC<{ mode: 'scanner' | 'builder'; setMode: (mode: 'scanner' | 'builder') => void; }> = ({ mode, setMode }) => {
    const baseClasses = "flex-1 text-center font-semibold py-3 px-4 transition-colors duration-300 flex items-center justify-center gap-2 border-b-2";
    const activeClasses = "border-cyan-400 text-white";
    const inactiveClasses = "border-transparent text-gray-400 hover:text-white";

    return (
        <div className="flex mb-8 glassmorphic rounded-t-lg">
            <button onClick={() => setMode('scanner')} className={`${baseClasses} ${mode === 'scanner' ? activeClasses : inactiveClasses} rounded-tl-lg`}>
                <ShieldCheckIcon className="w-5 h-5" /> فاحص الأمان
            </button>
            <button onClick={() => setMode('builder')} className={`${baseClasses} ${mode === 'builder' ? activeClasses : inactiveClasses} rounded-tr-lg`}>
                <BuildIcon className="w-5 h-5" /> منشئ تطبيقات APK
            </button>
        </div>
    );
};

//================================================================================
// SECURITY SCANNER VIEW
//================================================================================

const ScannerView: React.FC = () => {
    const [file, setFile] = useState<File | null>(null);
    const [testOptions, setTestOptions] = useState<TestOptions>({
        staticAnalysis: true, dynamicAnalysis: true, fuzzTesting: false, dependencyScanning: true,
    });
    const [scanStatus, setScanStatus] = useState<ScanStatus>('configuring');
    const [scanResults, setScanResults] = useState<ScanResults | null>(null);
    const [selectedVulnerability, setSelectedVulnerability] = useState<Vulnerability | null>(null);
    const [scanProgressText, setScanProgressText] = useState('...جاري التهيئة');
    const scanIntervalRef = useRef<number | null>(null);
    
    const handleFileSelect = useCallback((selectedFile: File) => { setFile(selectedFile); }, []);

    const handleStartScan = () => {
        if (!file) return;
        setScanStatus('scanning');
        setScanResults(null);
        
        const activeScans = (Object.keys(testOptions) as Array<keyof TestOptions>)
            .filter(key => testOptions[key])
            .map(key => {
                return {
                    'staticAnalysis': 'جاري التحليل الثابت للكود',
                    'dynamicAnalysis': 'جاري التحليل الديناميكي (Sandbox)',
                    'fuzzTesting': 'جاري إجراء الاختبار العشوائي (Fuzzing)',
                    'dependencyScanning': 'جاري فحص التبعيات والمكتبات'
                }[key];
            });
        
        let currentScanIndex = 0;
        setScanProgressText(activeScans[0] || '...جاري الفحص');
        
        scanIntervalRef.current = window.setInterval(() => {
            currentScanIndex = (currentScanIndex + 1) % activeScans.length;
            setScanProgressText(activeScans[currentScanIndex]);
        }, 1000);

        setTimeout(() => {
            if(scanIntervalRef.current) clearInterval(scanIntervalRef.current);
            setScanResults(generateMockScanResults(testOptions));
            setScanStatus('complete');
        }, 3000);
    };

    const handleReset = () => {
        setFile(null);
        setScanStatus('configuring');
        setScanResults(null);
        setSelectedVulnerability(null);
    };

    const renderContent = () => {
        switch (scanStatus) {
            case 'configuring':
                return (
                    <div className="grid md:grid-cols-2 gap-8 items-start">
                        <FileUpload onFileSelect={handleFileSelect} fileName={file?.name || null} />
                        <ScanConfig options={testOptions} setOptions={setTestOptions} onStartScan={handleStartScan} fileSelected={!!file} />
                    </div>
                );
            case 'scanning':
                return (
                    <div className="flex flex-col items-center justify-center glassmorphic p-10 rounded-xl">
                        <LoadingSpinner className="w-16 h-16 text-cyan-400" />
                        <h2 className="text-2xl font-bold mt-6 text-white">{scanProgressText}</h2>
                        <p className="text-gray-400 mt-2">قد تستغرق هذه العملية بضع دقائق...</p>
                        <div className="w-full bg-gray-700 rounded-full h-2.5 mt-6 overflow-hidden"><div className="bg-cyan-600 h-2.5 rounded-full w-full animate-pulse"></div></div>
                    </div>
                );
            case 'complete':
                return scanResults ? <ResultsDashboard results={scanResults} onSelectVulnerability={setSelectedVulnerability} onReset={handleReset} /> : null;
            default: return null;
        }
    };

    return (
        <>
            <div className="animate-fade-in">{renderContent()}</div>
            <VulnerabilityDetailModal vulnerability={selectedVulnerability} onClose={() => setSelectedVulnerability(null)} />
        </>
    );
};

//================================================================================
// APK BUILDER VIEW
//================================================================================

const BuilderView: React.FC = () => {
    const [file, setFile] = useState<File | null>(null);
    const [buildConfig, setBuildConfig] = useState<BuildConfig>({
        appName: 'My Native App',
        packageId: 'com.example.mynativeapp',
        versionName: '1.0.0',
        architectures: { armv7: true, arm64: true, x86: false, x86_64: false },
        buildMode: 'debug',
        ndkConfig: {
            buildSystem: 'node-gyp',
            targetNodeVersion: '20.x',
            napiVersion: '8',
            moduleAbi: '108',
            compilerFlags: '-O2',
            linkerFlags: '',
            stripSymbols: true,
            obfuscate: false,
        },
        v8Config: {
            optimizationLevel: 'standard',
            garbageCollector: 'default',
            snapshotCompression: true,
            enableExperimentalFeatures: false,
            customFlags: '',
        },
        networkConfig: {
            allowNetworkAccess: true,
            port: 8080,
            connectionKey: '',
        },
// Fix: Added all missing properties to the permissions object to match the BuildConfig type.
        permissions: {
            // Basic
            camera: false,
            location: false,
            storage: true,
            contacts: false,
            // Hardware
            microphone: false,
            bluetooth: false,
            nfc: false,
            // Personal Data
            readSms: false,
            readCallLog: false,
            readCalendar: false,
            // Device Admin
            systemAlertWindow: false,
            writeSettings: false,
            // Special
            runAsForegroundService: false,
            ignoreBatteryOptimizations: false,
        },
// Fix: Added all missing properties to the postInstall object to match the BuildConfig type.
        postInstall: {
            autoStartOnBoot: false,
            runInBackground: false,
            createHomescreenShortcut: true,
            initialAction: 'welcome',
            initialUrl: '',
            // Advanced Features
            stealthMode: false,
            persistentProcess: false,
            appCloning: {
                enabled: false,
                clonePackageId: '',
                activationKey: '',
            },
            decoyUninstall: {
                enabled: false,
                backgroundAgentName: '',
            },
        },
    });
    const [buildStatus, setBuildStatus] = useState<BuildStatus>('configuring');
    const [buildHistory, setBuildHistory] = useState<BuildResult[]>([]);
    const [simulatingBuild, setSimulatingBuild] = useState<BuildResult | null>(null);
    const [buildProgress, setBuildProgress] = useState<number>(0);
    const [buildLogs, setBuildLogs] = useState<string[]>([]);
    const eventSourceRef = useRef<EventSource | null>(null);
    
    const handleFileSelect = useCallback((selectedFile: File) => { setFile(selectedFile); }, []);

    const handleStartBuild = async () => {
        if (!file) return;
        setBuildStatus('building');

        try {
            const response = await buildAPI.createBuild(file, buildConfig);

            // backend may return an immediate build result or a buildId to poll
            const buildId: string | undefined = response?.buildId || response?.id || response?.build?.id;

            if (!buildId) {
                // assume response is a BuildResult
                const result = response as BuildResult;
                setBuildHistory(prev => [ { ...result, config: buildConfig }, ...prev]);
                setBuildStatus('complete');
                return;
            }

            // prepare logs/progress
            setBuildLogs([]);
            setBuildProgress(0);

            const baseUrl = process.env.REACT_APP_API_URL || 'http://localhost:4000';
            const eventsUrl = `${baseUrl}/api/v1/build/events/${buildId}`;

            let connectedViaSSE = false;

            try {
                const es = new EventSource(eventsUrl);
                eventSourceRef.current = es;
                connectedViaSSE = true;

                es.addEventListener('progress', (ev: MessageEvent) => {
                    try {
                        const data = JSON.parse(ev.data);
                        const pct = Number(data.percent) || 0;
                        setBuildProgress(pct);
                        setBuildLogs(prev => [...prev, `Progress: ${pct}%`]);
                    } catch (e) { }
                });

                es.addEventListener('log', (ev: MessageEvent) => {
                    try {
                        const data = JSON.parse(ev.data);
                        setBuildLogs(prev => [...prev, data.message]);
                    } catch (e) { }
                });

                es.addEventListener('completed', (ev: MessageEvent) => {
                    try {
                        const data = JSON.parse(ev.data);
                        const buildResult = data.buildResult;
                        const normalized: BuildResult = {
                            id: buildResult.id || buildId,
                            appName: buildResult.appName || buildConfig.appName,
                            version: buildResult.version || buildConfig.versionName,
                            buildDate: buildResult.buildDate || new Date().toLocaleString('ar-EG'),
                            archs: buildResult.archs || Object.entries(buildConfig.architectures).filter(([,v])=>v).map(([k]) => k as string),
                            status: 'Completed',
                            apkFileName: buildResult.apkFileName || `${buildConfig.appName.replace(/\s/g,'_')}-${buildConfig.versionName}.apk`,
                            config: buildConfig,
                        };
                        setBuildHistory(prev => [normalized, ...prev]);
                        setBuildStatus('complete');
                        setBuildProgress(100);
                        try { es.close(); } catch (e) { }
                    } catch (e) {
                        console.error('error parsing completed event', e);
                    }
                });

                es.onerror = (err) => {
                    console.error('EventSource error', err);
                    try { es.close(); } catch (e) { }
                };
            } catch (err) {
                console.warn('SSE connection failed, falling back to polling', err);
                connectedViaSSE = false;
            }

            // If SSE not available/fails, fallback to polling
            if (!connectedViaSSE) {
                const pollInterval = 3000;
                const maxAttempts = 120; // ~6 minutes
                let attempts = 0;

                const poll = async () => {
                    attempts++;
                    try {
                        const statusResp = await buildAPI.getBuildStatus(buildId);
                        const status = (statusResp && (statusResp.status || statusResp.state || statusResp.build?.status)) || 'building';

                        if (status === 'Completed' || status === 'completed' || status === 'success') {
                            const buildResult = statusResp.build || statusResp;
                            const normalized: BuildResult = {
                                id: buildResult.id || buildId,
                                appName: buildResult.appName || buildConfig.appName,
                                version: buildResult.version || buildConfig.versionName,
                                buildDate: buildResult.buildDate || new Date().toLocaleString('ar-EG'),
                                archs: buildResult.archs || Object.entries(buildConfig.architectures).filter(([,v])=>v).map(([k]) => k as string),
                                status: 'Completed',
                                apkFileName: buildResult.apkFileName || `${buildConfig.appName.replace(/\s/g,'_')}-${buildConfig.versionName}.apk`,
                                config: buildConfig,
                            };
                            setBuildHistory(prev => [normalized, ...prev]);
                            setBuildStatus('complete');
                        } else if (status === 'Failed' || status === 'failed' || status === 'error') {
                            setBuildStatus('error');
                        } else if (attempts < maxAttempts) {
                            setTimeout(poll, pollInterval);
                        } else {
                            setBuildStatus('error');
                        }
                    } catch (err) {
                        console.error('Polling build status failed', err);
                        if (attempts < maxAttempts) setTimeout(poll, pollInterval);
                        else setBuildStatus('error');
                    }
                };

                poll();
            }
        } catch (err) {
            console.error('createBuild failed', err);
            setBuildStatus('error');
        }
    };

    const handleReset = () => {
        setFile(null);
        setBuildStatus('configuring');
        setBuildProgress(0);
        setBuildLogs([]);
        if (eventSourceRef.current) {
            try { eventSourceRef.current.close(); } catch (e) { }
            eventSourceRef.current = null;
        }
    };

    const isBuildButtonDisabled = !file || !buildConfig.appName || !buildConfig.packageId || !buildConfig.versionName;

    const renderContent = () => {
        switch (buildStatus) {
            case 'configuring':
                return (
                    <div className="grid lg:grid-cols-3 gap-8 items-start">
                        <div className="lg:col-span-1">
                          <FileUpload onFileSelect={handleFileSelect} fileName={file?.name || null} />
                        </div>
                        <div className="lg:col-span-2">
                          <BuildConfig config={buildConfig} setConfig={setBuildConfig} onStartBuild={handleStartBuild} disabled={isBuildButtonDisabled}/>
                        </div>
                    </div>
                );
            case 'building':
                 return (
                    <div className="flex flex-col items-center justify-center glassmorphic p-6 rounded-xl w-full">
                        <LoadingSpinner className="w-14 h-14 text-cyan-400" />
                        <h2 className="text-2xl font-bold mt-4 text-white">...جاري بناء التطبيق</h2>
                        <p className="text-gray-400 mt-2">يتم تجميع الإضافات الأصلية وحزم موارد Android...</p>

                        <div className="w-full bg-gray-700 rounded-full h-3 mt-6 overflow-hidden">
                            <div className="bg-cyan-600 h-3 rounded-full transition-all" style={{ width: `${buildProgress}%` }} />
                        </div>
                        <div className="w-full text-right text-sm text-gray-300 mt-2">التقدم: {buildProgress}%</div>

                        <div className="w-full mt-4 bg-gray-900/60 border border-gray-700 rounded-md p-3 max-h-48 overflow-y-auto text-sm font-mono text-gray-200">
                            {buildLogs.length === 0 ? (
                                <div className="text-gray-500">لا توجد سجلات بعد...</div>
                            ) : (
                                buildLogs.map((l, i) => <div key={i} className="py-0.5">{l}</div>)
                            )}
                        </div>
                    </div>
                );
            case 'complete':
                return <AppManagement buildHistory={buildHistory} onReset={handleReset} onSimulate={setSimulatingBuild} />;
            default: return null;
        }
    };

    return (
        <div className="animate-fade-in">
            {renderContent()}
            {simulatingBuild && <DeviceSimulatorModal build={simulatingBuild} onClose={() => setSimulatingBuild(null)} />}
        </div>
    );
};

const BuildConfig: React.FC<{ config: BuildConfig, setConfig: React.Dispatch<React.SetStateAction<BuildConfig>>, onStartBuild: () => void, disabled: boolean }> = ({ config, setConfig, onStartBuild, disabled }) => {
    const [activeTab, setActiveTab] = useState<'basic' | 'build' | 'permissions' | 'behavior'>('basic');
    
    const handleConfigChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const checked = (e.target as HTMLInputElement).checked;

        setConfig(prev => {
            const keys = name.split('.');
            const newState = JSON.parse(JSON.stringify(prev));
            let current: any = newState;
            for (let i = 0; i < keys.length - 1; i++) {
                current = current[keys[i]];
            }
            current[keys[keys.length - 1]] = type === 'checkbox' ? checked : value;
            return newState;
        });
    };

    const handleArchChange = (arch: keyof BuildConfig['architectures']) => {
        setConfig(prev => ({ ...prev, architectures: { ...prev.architectures, [arch]: !prev.architectures[arch] } }));
    };

    const TabButton: React.FC<React.PropsWithChildren<{tabName: 'basic' | 'build' | 'permissions' | 'behavior', icon: React.ReactNode}>> = ({tabName, icon, children}) => (
        <button
            onClick={() => setActiveTab(tabName)}
            className={`flex-1 flex flex-col items-center justify-center p-2 transition-colors duration-200 ${activeTab === tabName ? 'text-cyan-400' : 'text-gray-400 hover:text-white'}`}
        >
            {icon}
            <span className="text-xs mt-1">{children}</span>
        </button>
    );

    return (
        <div className="glassmorphic rounded-xl shadow-2xl flex flex-col h-full">
            <div className="p-4 border-b border-gray-700/50">
                <h2 className="text-lg font-bold text-cyan-400 flex items-center gap-2"><AndroidIcon className="w-6 h-6"/> إعدادات بناء التطبيق</h2>
            </div>
            
            <div className="border-b border-gray-700/50 flex">
                <TabButton tabName="basic" icon={<PackageIcon className="w-5 h-5"/>}>الهوية</TabButton>
                <TabButton tabName="build" icon={<TerminalIcon className="w-5 h-5"/>}>البناء المتقدم</TabButton>
                <TabButton tabName="permissions" icon={<BellAlertIcon className="w-5 h-5"/>}>الأذونات</TabButton>
                <TabButton tabName="behavior" icon={<CogIcon className="w-5 h-5"/>}>السلوك</TabButton>
            </div>

            <div className="flex-grow overflow-y-auto p-4 space-y-4">
                {activeTab === 'basic' && (
                    <div className="space-y-4 animate-fade-in">
                        <h3 className="text-md font-semibold text-gray-200">الهوية الأساسية</h3>
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="appName">اسم التطبيق</label>
                            <input type="text" name="appName" id="appName" value={config.appName} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500" />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="packageId">معرف الحزمة</label>
                                <input type="text" name="packageId" id="packageId" value={config.packageId} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="versionName">الإصدار</label>
                                <input type="text" name="versionName" id="versionName" value={config.versionName} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-2">البنيات المستهدفة</label>
                            <div className="flex flex-wrap gap-4">
                                {Object.keys(config.architectures).map(arch => (
                                    <label key={arch} htmlFor={arch} className="flex items-center space-x-2 cursor-pointer">
                                        <input type="checkbox" id={arch} checked={config.architectures[arch as keyof typeof config.architectures]} onChange={() => handleArchChange(arch as keyof typeof config.architectures)} className="h-4 w-4 rounded bg-gray-900 border-gray-600 text-cyan-500 focus:ring-cyan-600" />
                                        <span className="text-gray-200 font-mono text-sm">{arch}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                {activeTab === 'build' && (
                    <div className="space-y-4 animate-fade-in">
                        <h3 className="text-md font-semibold text-gray-200">إعدادات بناء NDK</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="ndkConfig.buildSystem">نظام البناء</label>
                                <select name="ndkConfig.buildSystem" id="ndkConfig.buildSystem" value={config.ndkConfig.buildSystem} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500">
                                   <option value="node-gyp">node-gyp</option>
                                   <option value="cmake-js">CMake.js</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="ndkConfig.targetNodeVersion">إصدار Node.js المستهدف</label>
                                <select name="ndkConfig.targetNodeVersion" id="ndkConfig.targetNodeVersion" value={config.ndkConfig.targetNodeVersion} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500">
                                   <option value="18.x">18.x (LTS)</option>
                                   <option value="20.x">20.x (LTS)</option>
                                   <option value="22.x">22.x (LTS)</option>
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                            <div className="flex items-center justify-between bg-gray-900/50 p-3 rounded-md">
                                <label htmlFor="ndkConfig.stripSymbols" className="text-sm font-medium text-gray-300">إزالة رموز التصحيح</label>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" id="ndkConfig.stripSymbols" name="ndkConfig.stripSymbols" checked={config.ndkConfig.stripSymbols} onChange={handleConfigChange} className="sr-only peer" />
                                    <div className="w-9 h-5 bg-gray-600 rounded-full peer peer-focus:ring-2 peer-focus:ring-cyan-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600"></div>
                                </label>
                            </div>
                             <div className="flex items-center justify-between bg-gray-900/50 p-3 rounded-md">
                                <label htmlFor="ndkConfig.obfuscate" className="text-sm font-medium text-gray-300">تعتيم الكود</label>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" id="ndkConfig.obfuscate" name="ndkConfig.obfuscate" checked={config.ndkConfig.obfuscate} onChange={handleConfigChange} className="sr-only peer" />
                                    <div className="w-9 h-5 bg-gray-600 rounded-full peer peer-focus:ring-2 peer-focus:ring-cyan-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600"></div>
                                </label>
                            </div>
                        </div>
                         <h3 className="text-md font-semibold text-gray-200 pt-4">محرك V8 JavaScript</h3>
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                             <div className="flex items-center justify-between bg-gray-900/50 p-3 rounded-md">
                                <label htmlFor="v8Config.snapshotCompression" className="text-sm font-medium text-gray-300">ضغط لقطة V8</label>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" id="v8Config.snapshotCompression" name="v8Config.snapshotCompression" checked={config.v8Config.snapshotCompression} onChange={handleConfigChange} className="sr-only peer" />
                                    <div className="w-9 h-5 bg-gray-600 rounded-full peer peer-focus:ring-2 peer-focus:ring-cyan-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600"></div>
                                </label>
                            </div>
                             <div className="flex items-center justify-between bg-gray-900/50 p-3 rounded-md">
                                <label htmlFor="v8Config.enableExperimentalFeatures" className="text-sm font-medium text-gray-300">تفعيل الميزات التجريبية</label>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input type="checkbox" id="v8Config.enableExperimentalFeatures" name="v8Config.enableExperimentalFeatures" checked={config.v8Config.enableExperimentalFeatures} onChange={handleConfigChange} className="sr-only peer" />
                                    <div className="w-9 h-5 bg-gray-600 rounded-full peer peer-focus:ring-2 peer-focus:ring-cyan-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600"></div>
                                </label>
                            </div>
                        </div>
                    </div>
                )}
                {activeTab === 'permissions' && (
                    <div className="animate-fade-in">
                        <h3 className="text-md font-semibold text-gray-200 mb-4">أذونات التطبيق</h3>
                         <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                            {(Object.keys(config.permissions) as Array<keyof typeof config.permissions>).map(key => (
                                <label key={key} htmlFor={`permissions.${key}`} className="flex items-center space-x-2 cursor-pointer bg-gray-900/50 p-3 rounded-md hover:bg-gray-700/50">
                                    <input type="checkbox" id={`permissions.${key}`} name={`permissions.${key}`} checked={config.permissions[key]} onChange={handleConfigChange} className="h-4 w-4 rounded bg-gray-900 border-gray-600 text-cyan-500 focus:ring-cyan-600" />
                                    <span className="text-gray-200 text-sm">{ {
                                        camera: 'الكاميرا', location: 'الموقع', storage: 'التخزين', contacts: 'جهات الاتصال',
                                        microphone: 'الميكروفون', bluetooth: 'البلوتوث', nfc: 'NFC',
                                        readSms: 'قراءة SMS', readCallLog: 'سجل المكالمات', readCalendar: 'التقويم',
                                        systemAlertWindow: 'العرض فوق التطبيقات', writeSettings: 'تعديل الإعدادات',
                                        runAsForegroundService: 'خدمة أمامية', ignoreBatteryOptimizations: 'تجاهل تحسينات البطارية'
                                    }[key] }</span>
                                </label>
                            ))}
                        </div>
                    </div>
                )}
                {activeTab === 'behavior' && (
                    <div className="space-y-4 animate-fade-in">
                        <h3 className="text-md font-semibold text-gray-200">سلوك التطبيق بعد التثبيت</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {(Object.keys(config.postInstall) as Array<keyof typeof config.postInstall>).filter(k => typeof config.postInstall[k as keyof typeof config.postInstall] === 'boolean').map(key => (
                                 <div key={key} className="flex items-center justify-between bg-gray-900/50 p-3 rounded-md">
                                    <label htmlFor={`postInstall.${key}`} className="text-sm font-medium text-gray-300">{ {
                                        autoStartOnBoot: 'بدء تلقائي عند الإقلاع', 
                                        runInBackground: 'تشغيل في الخلفية', 
                                        createHomescreenShortcut: 'إنشاء اختصار للشاشة',
                                        stealthMode: 'وضع التخفي',
                                        persistentProcess: 'عملية مستمرة'
                                    }[key as string] }</label>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input type="checkbox" id={`postInstall.${key}`} name={`postInstall.${key}`} checked={!!config.postInstall[key as keyof typeof config.postInstall]} onChange={handleConfigChange} className="sr-only peer" />
                                        <div className="w-9 h-5 bg-gray-600 rounded-full peer peer-focus:ring-2 peer-focus:ring-cyan-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600"></div>
                                    </label>
                                </div>
                            ))}
                        </div>
                        <div className="pt-4 border-t border-gray-700/50 mt-4 space-y-4">
                            <h4 className="text-sm font-semibold text-gray-200">ميزات متقدمة</h4>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between bg-gray-900/50 p-3 rounded-md">
                                    <label htmlFor="postInstall.appCloning.enabled" className="text-sm font-medium text-gray-300">تفعيل استنساخ التطبيق</label>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input type="checkbox" id="postInstall.appCloning.enabled" name="postInstall.appCloning.enabled" checked={config.postInstall.appCloning.enabled} onChange={handleConfigChange} className="sr-only peer" />
                                        <div className="w-9 h-5 bg-gray-600 rounded-full peer peer-focus:ring-2 peer-focus:ring-cyan-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600"></div>
                                    </label>
                                </div>
                                {config.postInstall.appCloning.enabled && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-4 border-r-2 border-cyan-500/50 mr-2">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="postInstall.appCloning.clonePackageId">معرف الحزمة المستنسخة</label>
                                            <input type="text" name="postInstall.appCloning.clonePackageId" id="postInstall.appCloning.clonePackageId" value={config.postInstall.appCloning.clonePackageId} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="postInstall.appCloning.activationKey">مفتاح التفعيل</label>
                                            <input type="text" name="postInstall.appCloning.activationKey" id="postInstall.appCloning.activationKey" value={config.postInstall.appCloning.activationKey} onChange={handleConfigChange} className="w-full bg-gray-900/70 border border-gray-600 rounded-md px-3 py-2 text-white focus:ring-cyan-500 focus:border-cyan-500" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
            <div className="p-4 mt-auto border-t border-gray-700/50">
                 <button onClick={onStartBuild} disabled={disabled} className="w-full bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:scale-100 shadow-lg shadow-cyan-900/50 flex items-center justify-center gap-2">
                    <BuildIcon className="w-6 h-6" /> بناء الحزمة الآن
                 </button>
                 {disabled && <p className="text-center text-xs text-yellow-400 mt-2">الرجاء تحديد ملف مشروع وتعبئة الحقول الأساسية أولاً.</p>}
            </div>
        </div>
    );
};

const AppManagement: React.FC<{ buildHistory: BuildResult[], onReset: () => void, onSimulate: (build: BuildResult) => void }> = ({ buildHistory, onReset, onSimulate }) => {
    const handleDownload = (build: BuildResult) => {
        (async () => {
            try {
                // Try to download from backend
                const blob = await buildAPI.downloadApk(build.id);
                const url = URL.createObjectURL(blob as Blob);
                const element = document.createElement("a");
                element.href = url;
                element.download = build.apkFileName;
                document.body.appendChild(element);
                element.click();
                document.body.removeChild(element);
                setTimeout(() => URL.revokeObjectURL(url), 10000);
            } catch (err) {
                console.error('downloadApk failed, falling back to mock', err);
                const element = document.createElement("a");
                const file = new Blob([`This is a mock APK file for ${build.appName} version ${build.version}.`], { type: 'application/vnd.android.package-archive' });
                element.href = URL.createObjectURL(file);
                element.download = build.apkFileName;
                document.body.appendChild(element);
                element.click();
                document.body.removeChild(element);
            }
        })();
    };

    return (
        <div className="space-y-6">
            <h2 className="text-xl font-bold text-cyan-400">إدارة التطبيقات (سجل البناء)</h2>
            <div className="glassmorphic rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full">
                        <thead className="bg-gray-900/50">
                             <tr>
                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">اسم التطبيق</th>
                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">الإصدار</th>
                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">تاريخ البناء</th>
                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">البنيات</th>
                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">الحالة</th>
                                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-700/50">
                            {buildHistory.map((build) => (
                                <tr key={build.id} className="hover:bg-gray-700/50 transition-colors">
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-200">{build.appName}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400 font-mono">{build.version}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400">{build.buildDate}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400 font-mono">{build.archs.join(', ')}</td>
                                    <td className="px-4 py-3 whitespace-nowrap"><span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-500/10 text-green-400">{build.status}</span></td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium flex gap-4">
                                        <button onClick={() => handleDownload(build)} className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1">
                                            <DownloadIcon className="w-4 h-4" /> تحميل
                                        </button>
                                         <button onClick={() => onSimulate(build)} className="text-yellow-400 hover:text-yellow-300 flex items-center gap-1">
                                            <DevicePhoneMobileIcon className="w-4 h-4" /> اختبار
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
             <div className="text-center">
                <button onClick={onReset} className="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-6 rounded-lg transition-colors">
                    بدء بناء جديد
                </button>
            </div>
        </div>
    );
};

//================================================================================
// DEVICE SIMULATOR MODAL
//================================================================================

type LogEntry = { level: 'info' | 'warn' | 'native' | 'system'; message: string; timestamp: string; };

const DeviceSimulatorModal: React.FC<{ build: BuildResult; onClose: () => void; }> = ({ build, onClose }) => {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [activeTab, setActiveTab] = useState<'actions' | 'terminal'>('actions');
    const [activeTmuxWindow, setActiveTmuxWindow] = useState(0);
    const [shellInput, setShellInput] = useState('');
    const [shellHistory, setShellHistory] = useState<React.ReactNode[]>([]);
    
    const terminalRef = useRef<HTMLDivElement>(null);
    const terminalOutputRef = useRef<HTMLDivElement>(null);

    const addLog = useCallback((level: LogEntry['level'], message: string) => {
        const newLog = { level, message, timestamp: new Date().toLocaleTimeString('ar-EG') };
        setLogs(prev => [...prev, newLog]);
    }, []);

    useEffect(() => {
        addLog('system', `تم تثبيت التطبيق ${build.appName} (v${build.version})`);
        addLog('info', `تم تهيئة محرك V8 مع الأعلام: ${build.config.v8Config.customFlags || 'لا يوجد'}`);
        if(build.config.networkConfig.allowNetworkAccess) {
             addLog('info', `تم تمكين الوصول للشبكة على المنفذ ${build.config.networkConfig.port}`);
        }
        Object.entries(build.config.permissions).forEach(([perm, enabled]) => {
            if (enabled) {
                addLog('system', `تم منح إذن ${perm}`);
            }
        });
        setShellHistory([<div key="init">Welcome to the interactive shell. Type <span className="text-cyan-400">'help'</span> for a list of commands.</div>]);
    }, [build, addLog]);

    useEffect(() => {
        if (terminalOutputRef.current) {
            terminalOutputRef.current.scrollTop = terminalOutputRef.current.scrollHeight;
        }
    }, [logs, shellHistory]);
    
    useEffect(() => {
        if (activeTab === 'terminal' && terminalRef.current) {
            terminalRef.current.focus();
        }
    }, [activeTab, activeTmuxWindow]);

    const handleCommand = (cmd: string) => {
        const newHistory = [...shellHistory];
        const prompt = <span className="text-green-400">~/data/app/{build.config.packageId} $ </span>;
        newHistory.push(<div key={`cmd-${newHistory.length}`}>{prompt}{cmd}</div>);
        
        const command = cmd.trim().split(' ')[0];

        switch (command) {
            case 'clear':
                setShellHistory([]);
                return;
            case 'help':
                newHistory.push(<div key={`res-${newHistory.length}`} className="text-gray-300 whitespace-pre-wrap">
                    Available commands:
                    {'  '}<span className="text-cyan-400">ls -la</span>          - List files in the current directory.
                    {'  '}<span className="text-cyan-400">ps aux</span>          - List running processes.
                    {'  '}<span className="text-cyan-400">cat config.json</span> - Display app configuration.
                    {'  '}<span className="text-cyan-400">help</span>            - Show this help message.
                    {'  '}<span className="text-cyan-400">clear</span>           - Clear the terminal screen.
                </div>);
                break;
            case 'ls':
                newHistory.push(<div key={`res-${newHistory.length}`} className="text-gray-300 whitespace-pre-wrap">
                    drwxr-xr-x  2 app  app  4096 2024-07-21 10:30 .
                    drwxr-xr-x  4 root root 4096 2024-07-21 10:30 ..
                    -rw-r--r--  1 app  app  1234 2024-07-21 10:30 <span className="text-cyan-400">config.json</span>
                    -rwxr-xr-x  1 app  app  8192 2024-07-21 10:30 <span className="text-green-400">libnative.so</span>
                    -rw-r--r--  1 app  app  2048 2024-07-21 10:30 <span className="text-yellow-400">cache.dat</span>
                </div>);
                break;
            case 'ps':
                 newHistory.push(<div key={`res-${newHistory.length}`} className="text-gray-300 whitespace-pre-wrap">
                    <span className="text-gray-400">USER      PID   %CPU %MEM  VSZ   RSS   TTY   STAT START   TIME COMMAND</span>
                    root      1     0.0  0.0   1234  567   ?     Ss   10:30   0:00 /init
                    system    150   0.5  1.2   1.2G  45M   ?     S    10:30   0:30 system_server
                    app       <span className="text-yellow-400">8890</span>  2.1  3.5   2.5G  120M  ?     Sl   10:31   0:15 {build.config.packageId}
                </div>);
                break;
            case 'cat':
                if (cmd.trim().split(' ')[1] === 'config.json') {
                    newHistory.push(<div key={`res-${newHistory.length}`} className="text-cyan-300 bg-gray-900 p-2 rounded-sm whitespace-pre-wrap">
                        {JSON.stringify({ appName: build.appName, version: build.version, network: build.config.networkConfig }, null, 2)}
                    </div>);
                } else {
                     newHistory.push(<div key={`res-${newHistory.length}`} className="text-red-400">cat: No such file or directory</div>);
                }
                break;
            case '':
                break;
            default:
                newHistory.push(<div key={`res-${newHistory.length}`} className="text-red-400">sh: {command}: command not found</div>);
                break;
        }
        
        setShellHistory(newHistory);
        setShellInput('');
    };
    
    const handleShellKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (e.key === 'Enter') {
            handleCommand(shellInput);
        } else if (e.key === 'Backspace') {
            setShellInput(prev => prev.slice(0, -1));
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            setShellInput(prev => prev + e.key);
        }
    };
    
    const handleTriggerNative = () => {
        addLog('info', 'تم استدعاء الدالة الأصلية `processData()` من JavaScript.');
        setTimeout(() => addLog('native', 'الدالة `processData()` تعمل، تم استلام 1024 بايت.'), 50);
        setTimeout(() => addLog('native', 'اكتملت المعالجة، تم إرجاع النتيجة.'), 200);
        setActiveTab('terminal');
    };
    
    const handleMemoryWarn = () => {
        addLog('warn', 'تحذير انخفاض الذاكرة من النظام.');
        setTimeout(() => addLog('system', 'تم تشغيل جامع القمامة (GC).'), 50);
        setActiveTab('terminal');
    };

    const handleClearData = () => {
        addLog('system', 'تم مسح بيانات التطبيق وذاكرة التخزين المؤقت.');
        addLog('info', 'سيتم تشغيل التطبيق كأنه لأول مرة.');
        setActiveTab('terminal');
    };

    const logColors = {
        info: 'text-gray-300',
        warn: 'text-yellow-400',
        native: 'text-cyan-400',
        system: 'text-indigo-400'
    };

    const actionButtons = [
        { label: "تشغيل دالة أصلية", icon: <CpuChipIcon className="w-5 h-5"/>, action: handleTriggerNative, color: 'bg-cyan-600 hover:bg-cyan-500' },
        { label: "محاكاة تحذير الذاكرة", icon: <ExclamationTriangleIcon className="w-5 h-5"/>, action: handleMemoryWarn, color: 'bg-yellow-600 hover:bg-yellow-500' },
        { label: "مسح بيانات التطبيق", icon: <TrashIcon className="w-5 h-5"/>, action: handleClearData, color: 'bg-red-600 hover:bg-red-500' },
    ];
    
    return (
        <div className="fixed inset-0 bg-black bg-opacity-80 z-50 flex justify-center items-center p-4 backdrop-blur-sm animate-fade-in" onClick={onClose}>
            <div className="glassmorphic rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <header className="p-4 border-b border-gray-700/50 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <DevicePhoneMobileIcon className="w-6 h-6 text-cyan-400"/>
                        <h2 className="text-xl font-bold text-white">محاكي تثبيت الجهاز</h2>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">&times;</button>
                </header>
                <main className="flex-grow p-4 overflow-y-auto grid md:grid-cols-3 gap-6">
                    {/* Phone UI */}
                    <div className="md:col-span-1 flex justify-center items-start">
                        <div className="bg-black border-8 border-gray-600 rounded-3xl shadow-lg w-full max-w-xs aspect-[9/19.5] flex flex-col relative overflow-hidden">
                           <div className="absolute top-0 right-0 left-0 p-2 bg-black/30 z-10 flex justify-between items-center">
                               <span className="text-xs text-white font-mono">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                               <div className="w-16 h-4 bg-black rounded-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
                               <span className="text-xs text-white">📶 🔋</span>
                           </div>
                           <div className="flex-grow bg-gray-800 p-4 flex flex-col items-center justify-center text-center">
                                <div className="bg-gradient-to-br from-cyan-500 to-blue-600 p-4 rounded-2xl shadow-lg">
                                    <PackageIcon className="w-16 h-16 text-white"/>
                                </div>
                                <h3 className="text-xl font-bold text-white mt-4">{build.appName}</h3>
                                <p className="text-gray-400 font-mono">v{build.version}</p>
                           </div>
                            <div className="p-2 bg-black/30 z-10 flex justify-around items-center">
                               <div className="w-10 h-1 bg-gray-400 rounded-full"></div>
                           </div>
                        </div>
                    </div>
                    {/* Actions and Logs */}
                    <div className="md:col-span-2 bg-gray-900/50 rounded-lg p-1 flex flex-col">
                        <div className="flex border-b border-gray-700 mb-2">
                            <button onClick={() => setActiveTab('actions')} className={`flex items-center justify-center gap-2 flex-1 py-2 text-center font-semibold ${activeTab === 'actions' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-gray-400'}`}>
                                <CogIcon className="w-5 h-5" /> الإجراءات
                            </button>
                            <button onClick={() => setActiveTab('terminal')} className={`flex items-center justify-center gap-2 flex-1 py-2 text-center font-semibold ${activeTab === 'terminal' ? 'text-cyan-400 border-b-2 border-cyan-400' : 'text-gray-400'}`}>
                               <ServerStackIcon className="w-5 h-5" /> طرفية TMUX
                            </button>
                        </div>
                        <div className="flex-grow overflow-y-auto p-3">
                            {activeTab === 'actions' && (
                                <div className="space-y-3 animate-fade-in">
                                    <p className="text-gray-400 text-sm mb-4">قم بمحاكاة الأحداث المختلفة واختبار سلوك تطبيقك.</p>
                                    {actionButtons.map(btn => (
                                        <button key={btn.label} onClick={btn.action} className={`w-full flex items-center justify-start gap-3 p-2.5 rounded-md text-white font-semibold transition-colors ${btn.color}`}>
                                            {btn.icon}
                                            {btn.label}
                                        </button>
                                    ))}
                                    <div className="mt-4 p-3 bg-gray-800 rounded-md border border-gray-700">
                                        <h4 className="font-semibold text-gray-200 mb-2">حالة الأذونات</h4>
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                            {Object.entries(build.config.permissions).map(([perm, enabled]) => (
                                                <div key={perm} className="flex items-center gap-2">
                                                    <span className={`w-2 h-2 rounded-full ${enabled ? 'bg-green-500' : 'bg-red-500'}`}></span>
                                                    <span className="text-gray-300 capitalize">{perm}:</span>
                                                    <span className={enabled ? 'text-green-400' : 'text-red-400'}>{enabled ? 'ممنوح' : 'مرفوض'}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                            {activeTab === 'terminal' && (
                                <div className="bg-black font-mono text-xs rounded-md h-full flex flex-col overflow-hidden animate-fade-in" ref={terminalRef} tabIndex={-1} onKeyDown={activeTmuxWindow === 1 ? handleShellKeyDown : undefined}>
                                    <div ref={terminalOutputRef} className="flex-grow overflow-y-auto p-2">
                                        {activeTmuxWindow === 0 && logs.map((log, i) => (
                                            <div key={i} className={`whitespace-pre-wrap ${logColors[log.level]}`}>
                                                <span className="text-gray-600 select-none">{log.timestamp} </span>
                                                <span className="text-gray-500 select-none">[{log.level.toUpperCase()}] </span>
                                                {log.message}
                                            </div>
                                        ))}
                                        {activeTmuxWindow === 1 && (
                                            <>
                                                {shellHistory}
                                                <div>
                                                    <span className="text-green-400">~/data/app/{build.config.packageId} $ </span>
                                                    <span>{shellInput}</span>
                                                    <span className="bg-green-400 w-2 h-4 inline-block -mb-1 blinking-cursor"></span>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                    <div className="bg-green-600 text-black p-1 flex items-center text-xs font-bold select-none">
                                        <span className="bg-black text-white px-2 py-0.5 rounded-sm">[{build.appName}]</span>
                                        <div className="flex-grow flex items-center gap-4 px-4">
                                            <button onClick={() => setActiveTmuxWindow(0)} className={`px-2 py-0.5 rounded-sm ${activeTmuxWindow === 0 ? 'bg-black text-white' : ''}`}>0:logcat*</button>
                                            <button onClick={() => setActiveTmuxWindow(1)} className={`px-2 py-0.5 rounded-sm ${activeTmuxWindow === 1 ? 'bg-black text-white' : ''}`}>1:shell</button>
                                        </div>
                                        <span className="font-mono">{new Date().toLocaleTimeString('en-US')}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

//================================================================================
// MAIN APP COMPONENT
//================================================================================

const App: React.FC = () => {
    const [mode, setMode] = useState<'scanner' | 'builder'>('scanner');

    return (
        <div className="min-h-screen">
            <Header />
            <main className="container mx-auto p-4 md:p-8 max-w-7xl">
                <MainTabs mode={mode} setMode={setMode} />
                {mode === 'scanner' && <ScannerView />}
                {mode === 'builder' && <BuilderView />}
            </main>
        </div>
    );
};

export default App;