import React, { useState } from 'react';
import { Download, Monitor, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'auth';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        return;
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[#E5CF97] bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors whitespace-nowrap'
      : variant === 'auth'
        ? 'w-full mt-3 flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0E2439] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap'
        : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0E2439] bg-[#F5EFE4] border border-[#E6D5B3] rounded-lg hover:bg-[#EDE3CE] transition-colors whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>تثبيت على الجهاز</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain bg-white border border-slate-200 rounded-xl p-5 sm:p-6 text-right"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 id="pwa-guide-title" className="text-base font-bold text-[#0E2439]">
                  تشغيل وتثبيت البرنامج على الكمبيوتر والهاتف
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  يعمل البرنامج كتطبيق مستقل بأيقونة وزارة الإعلام على الشاشة الرئيسية.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              {/* iOS Safari */}
              <div
                className={`p-3.5 rounded-lg border ${
                  isIOS ? 'border-[#9E7B3B] bg-[#F5EFE4]/60' : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-[#0E2439] mb-1.5 text-xs">
                  <Smartphone className="w-4 h-4 text-[#9E7B3B]" />
                  <span>على iPhone / iPad (متصفح Safari)</span>
                </div>
                <ol className="text-xs text-slate-700 space-y-1 pr-4 list-decimal leading-relaxed">
                  <li>
                    اضغط على زر <strong>المشاركة</strong>{' '}
                    <Share2 className="inline w-3.5 h-3.5 text-slate-500 mx-0.5" /> أسفل الشاشة.
                  </li>
                  <li>
                    اختر <strong>إضافة إلى الصفحة الرئيسية (Add to Home Screen)</strong>.
                  </li>
                  <li>اضغط <strong>إضافة</strong> لتظهر أيقونة وزارة الإعلام على هاتفك.</li>
                </ol>
              </div>

              {/* Android */}
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="flex items-center gap-2 font-bold text-[#0E2439] mb-1.5 text-xs">
                  <Smartphone className="w-4 h-4 text-emerald-700" />
                  <span>على هواتف Android (متصفح Chrome)</span>
                </div>
                <ol className="text-xs text-slate-700 space-y-1 pr-4 list-decimal leading-relaxed">
                  <li>افتح القائمة (النقاط الثلاث أعلى المتصفح).</li>
                  <li>
                    اختر <strong>تثبيت التطبيق (Install app)</strong> أو{' '}
                    <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                </ol>
              </div>

              {/* Desktop */}
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="flex items-center gap-2 font-bold text-[#0E2439] mb-1.5 text-xs">
                  <Monitor className="w-4 h-4 text-[#0E2439]" />
                  <span>على الكمبيوتر (Windows / Mac — Chrome أو Edge)</span>
                </div>
                <ol className="text-xs text-slate-700 space-y-1 pr-4 list-decimal leading-relaxed">
                  <li>
                    اضغط على أيقونة <strong>التثبيت</strong> داخل شريط العنوان في المتصفح (أو من
                    قائمة المتصفح).
                  </li>
                  <li>
                    اختر <strong>تثبيت</strong> لتشغيله كبرنامج مستقل من سطح المكتب أو شريط المهام.
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 bg-[#0E2439] text-white text-sm font-semibold rounded-lg hover:bg-[#16334F] transition-colors"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
