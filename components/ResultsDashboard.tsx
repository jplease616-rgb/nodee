import React from 'react';
// Fix: Import Severity as a value for runtime usage, and other interfaces as types.
import { Severity, type ScanResults, type Vulnerability } from '../types';
import { ShieldCheckIcon } from './icons';

interface SummaryCardProps {
  title: string;
  count: number;
  color: string;
}

const SummaryCard: React.FC<SummaryCardProps> = ({ title, count, color }) => (
  <div className={`glassmorphic p-4 rounded-xl border-l-4 ${color} flex items-center justify-between shadow-lg`}>
    <div>
      <p className="text-sm text-gray-400">{title}</p>
      <p className="text-2xl font-bold text-white">{count}</p>
    </div>
  </div>
);

const severityStyles: { [key in Severity]: { color: string, bg: string, text: string } } = {
  [Severity.Critical]: { color: 'border-red-500', bg: 'bg-red-500/10', text: 'text-red-400' },
  [Severity.High]: { color: 'border-orange-500', bg: 'bg-orange-500/10', text: 'text-orange-400' },
  [Severity.Medium]: { color: 'border-yellow-500', bg: 'bg-yellow-500/10', text: 'text-yellow-400' },
  [Severity.Low]: { color: 'border-blue-500', bg: 'bg-blue-500/10', text: 'text-blue-400' },
  [Severity.Info]: { color: 'border-gray-500', bg: 'bg-gray-500/10', text: 'text-gray-400' },
};

interface ResultsDashboardProps {
  results: ScanResults;
  onSelectVulnerability: (vulnerability: Vulnerability) => void;
  onReset: () => void;
}

const ResultsDashboard: React.FC<ResultsDashboardProps> = ({ results, onSelectVulnerability, onReset }) => {
  const totalVulnerabilities = Object.values(results.summary).reduce((a, b) => a + b, 0);

  if (totalVulnerabilities === 0) {
    return (
        <div className="text-center p-8 glassmorphic rounded-xl border border-green-500/30">
            <ShieldCheckIcon className="w-16 h-16 mx-auto text-green-400" />
            <h2 className="text-2xl font-bold mt-4 text-green-300">الفحص اكتمل بنجاح!</h2>
            <p className="text-gray-300 mt-2">لم يتم العثور على أي ثغرات أمنية. عمل رائع!</p>
            <button
                onClick={onReset}
                className="mt-6 bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 px-6 rounded-lg transition-colors"
            >
                فحص جديد
            </button>
        </div>
    );
  }


  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-cyan-400">نتائج الفحص</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SummaryCard title="حرجة" count={results.summary[Severity.Critical]} color={severityStyles[Severity.Critical].color} />
        <SummaryCard title="عالية" count={results.summary[Severity.High]} color={severityStyles[Severity.High].color} />
        <SummaryCard title="متوسطة" count={results.summary[Severity.Medium]} color={severityStyles[Severity.Medium].color} />
        <SummaryCard title="منخفضة" count={results.summary[Severity.Low]} color={severityStyles[Severity.Low].color} />
      </div>

      <div className="glassmorphic rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-900/50">
              <tr>
                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">الخطورة</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">اسم الثغرة</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">الملف</th>
                <th scope="col" className="relative px-4 py-3">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700/50">
              {results.vulnerabilities.map((vuln) => (
                <tr key={vuln.id} className="hover:bg-gray-700/50 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${severityStyles[vuln.severity].bg} ${severityStyles[vuln.severity].text}`}>
                      {vuln.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-200">{vuln.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400 font-mono">{vuln.file}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-left text-sm font-medium">
                    <button onClick={() => onSelectVulnerability(vuln)} className="text-cyan-400 hover:text-cyan-300">
                      تفاصيل
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="text-center">
        <button
            onClick={onReset}
            className="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-6 rounded-lg transition-colors"
        >
            بدء فحص جديد
        </button>
      </div>
    </div>
  );
};

export default ResultsDashboard;