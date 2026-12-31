import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { APP_ICON_URL } from '../types/hr';
import { ShieldCheck, FileSpreadsheet, CalendarCheck2, Printer } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

const ATRIUM_URL = '/src/assets/images/ministry_atrium_1798470009771.jpg';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [atriumFailed, setAtriumFailed] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('تم حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع.');
      } else {
        setErrorMsg('تعذر تسجيل الدخول في الوقت الحالي. يرجى المحاولة مجدداً.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] grid grid-cols-1 lg:grid-cols-12 items-stretch" dir="rtl">
      {/* Right Column: Official Sign-In Panel */}
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16 bg-white border-l border-slate-200">
        <div className="flex items-center gap-4">
          {!emblemFailed ? (
            <img
              src={APP_ICON_URL}
              alt="أيقونة برنامج شئون الموظفين"
              referrerPolicy="no-referrer"
              onError={() => setEmblemFailed(true)}
              className="w-16 h-16 rounded-2xl object-cover shadow-sm ring-1 ring-slate-200 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-[#0E2439] text-[#D4B97A] flex items-center justify-center font-bold text-lg shrink-0">
              إ
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-[#9E7B3B]">وزارة الإعلام</p>
            <p className="text-lg font-bold text-[#0E2439]">إدارة الخدمات العامة</p>
            <p className="text-xs font-semibold text-slate-600 mt-0.5">برنامج شئون الموظفين</p>
          </div>
        </div>

        <div className="my-12 max-w-md">
          <h1 className="text-3xl font-bold text-[#0E2439] leading-snug mb-3">
            نظام شؤون الموظفين وسجل الإجازات
          </h1>
          <p className="text-sm text-slate-600 leading-7 mb-8">
            منصة إدارية داخلية لإدارة ملفات الموظفين، متابعة البدلات المستحقة (بدل نوبة وبدل موقع)،
            تنظيم الإجازات والاستئذانات، وإصدار التقارير الرسمية الجاهزة للطباعة.
          </p>

          <div className="space-y-4 mb-9 border-t border-b border-slate-200 py-5">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-[#9E7B3B] mt-1 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-[#0E2439]">سجل الموظفين والبدلات</span>
                <span className="text-slate-600"> — البحث والتعديل بالاسم أو هوية العمل أو الرقم المدني.</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarCheck2 className="w-4 h-4 text-[#9E7B3B] mt-1 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-[#0E2439]">قائمة الإجازات والاستئذانات</span>
                <span className="text-slate-600"> — دورية، طارئة، مرضية، حج، تمديد، واستئذان.</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Printer className="w-4 h-4 text-[#9E7B3B] mt-1 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-[#0E2439]">تقارير رسمية للطباعة</span>
                <span className="text-slate-600"> — طباعة فورية بتنسيق A4 وتصدير CSV.</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="w-full flex items-center justify-center gap-3 px-6 py-3.5 bg-[#0E2439] text-white text-sm font-semibold rounded-lg hover:bg-[#16334F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7B3B] transition-colors disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4 text-[#D4B97A]" />
            <span>{signingIn ? 'جارٍ التحقق وتسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}</span>
          </button>

          <PWAInstallButton variant="auth" />

          {errorMsg && (
            <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="text-xs text-slate-500 space-y-1">
          <p>جميع البيانات محفوظة ومحمية بصلاحيات المستخدم الموثّق</p>
          <p className="text-[#0E2439] font-semibold" dir="ltr">
            © GHASSAN ALESSA
          </p>
        </div>
      </div>

      {/* Left Column: Dignified Architectural Showcase */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#0E2439]">
        {!atriumFailed ? (
          <img
            src={ATRIUM_URL}
            alt="مبنى وزارة الإعلام - بهو الاستقبال"
            referrerPolicy="no-referrer"
            onError={() => setAtriumFailed(true)}
            className="w-full h-full object-cover object-center opacity-90"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-bl from-[#0E2439] via-[#16334F] to-[#0B1B2A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E2439]/90 via-[#0E2439]/25 to-transparent" />
        <div className="absolute bottom-12 right-12 left-12 text-white">
          <p className="text-xs font-medium text-[#E5CF97] mb-2">
            دولة المؤسسات · خدمة إدارية دقيقة
          </p>
          <h2 className="text-3xl font-bold leading-snug max-w-xl mb-3">
            إدارة مركزية موحدة لبيانات الكوادر والإجازات في إدارة الخدمات العامة
          </h2>
          <p className="text-sm text-slate-200 max-w-lg leading-7">
            متابعة فورية للموظفين على رأس عملهم والمجازين، وتدقيق مستحقات بدل النوبة وبدل الموقع
            مع تقارير رسمية جاهزة للاعتماد والطباعة.
          </p>
        </div>
      </div>
    </div>
  );
}
