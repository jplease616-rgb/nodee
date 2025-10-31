import React from 'react';
import type { TestOptions } from '../types';
import { CodeIcon, BeakerIcon, BugIcon, CubeTransparentIcon } from './icons';

interface ScanConfigProps {
  options: TestOptions;
  setOptions: React.Dispatch<React.SetStateAction<TestOptions>>;
  onStartScan: () => void;
  fileSelected: boolean;
}

const ScanConfig: React.FC<ScanConfigProps> = ({ options, setOptions, onStartScan, fileSelected }) => {
  
  const handleOptionChange = (option: keyof TestOptions) => {
    setOptions(prev => ({ ...prev, [option]: !prev[option] }));
  };

  const isAnyOptionSelected = Object.values(options).some(v => v);

  const testModules = [
    { id: 'staticAnalysis', label: 'التحليل الثابت للكود', icon: <CodeIcon className="w-6 h-6 text-indigo-400"/>, description: 'فحص الكود المصدري بحثًا عن أنماط ضعف معروفة.' },
    { id: 'dynamicAnalysis', label: 'التحليل الديناميكي (Sandbox)', icon: <BeakerIcon className="w-6 h-6 text-green-400"/>, description: 'تشغيل الإضافة في بيئة معزولة لمراقبة السلوك الضار.' },
    { id: 'fuzzTesting', label: 'الاختبار العشوائي (Fuzzing)', icon: <BugIcon className="w-6 h-6 text-red-400"/>, description: 'إرسال مدخلات غير متوقعة للكشف عن حالات الانهيار.' },
    { id: 'dependencyScanning', label: 'فحص التبعيات والمكتبات', icon: <CubeTransparentIcon className="w-6 h-6 text-yellow-400"/>, description: 'البحث عن ثغرات في المكتبات الخارجية المستخدمة.' },
  ];

  return (
    <div className="glassmorphic rounded-xl p-4 shadow-2xl">
      <h2 className="text-lg font-bold mb-4 text-cyan-400 border-b border-gray-600 pb-2">إعدادات الفحص الأمني</h2>
      <div className="space-y-3 my-6">
        {testModules.map(module => (
            <label key={module.id} htmlFor={module.id} className="flex items-start p-3 rounded-lg hover:bg-gray-700/50 transition-colors cursor-pointer">
                <input
                    type="checkbox"
                    id={module.id}
                    className="h-5 w-5 rounded bg-gray-900 border-gray-600 text-cyan-500 focus:ring-cyan-600 mt-1"
                    checked={options[module.id as keyof TestOptions]}
                    onChange={() => handleOptionChange(module.id as keyof TestOptions)}
                />
                <div className="ms-3 flex flex-col">
                    <span className="flex items-center gap-2 text-base font-semibold text-gray-100">
                        {module.icon}
                        {module.label}
                    </span>
                    <span className="text-sm text-gray-400">{module.description}</span>
                </div>
            </label>
        ))}
      </div>
      <button
        onClick={onStartScan}
        disabled={!fileSelected || !isAnyOptionSelected}
        className="w-full bg-gradient-to-r from-cyan-600 to-teal-500 hover:from-cyan-500 hover:to-teal-400 disabled:from-gray-600 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:scale-100 shadow-lg shadow-cyan-900/50"
      >
        بدء الفحص
      </button>
      {!fileSelected && <p className="text-center text-xs text-yellow-400 mt-2">الرجاء تحديد ملف أولاً.</p>}
      {fileSelected && !isAnyOptionSelected && <p className="text-center text-xs text-yellow-400 mt-2">الرجاء تحديد خيار فحص واحد على الأقل.</p>}
    </div>
  );
};

export default ScanConfig;