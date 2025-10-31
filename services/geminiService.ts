
import type { Vulnerability } from '../types';

/**
 * Gemini integration has been removed from the client.
 * Keep a small stub so other modules can import this function safely.
 * For production use, implement a secure server-side proxy that calls Gemini
 * using a server-side stored key and protect that endpoint with auth/rate-limiting.
 */
export const getVulnerabilityDetails = async (_vulnerability: Vulnerability): Promise<string> => {
  return Promise.resolve(
    'تم إزالة تكامل Gemini من جانب العميل لأسباب أمنيّة (مفتاح API كان يُعرّض في الحزمة).\n\n' +
    'لإعادة تمكين تحليل الذكاء الاصطناعي: أنشئ endpoint على الخادم يتعامل مع Gemini ويحتفظ بالمفتاح في متغيرات بيئة الخادم.\n' +
    'هذه الوظيفة حاليًا مجرد عنصر نائب لإبقاء الاستيرادات سليمة.'
  );
};
