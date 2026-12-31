import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  DatabaseBackup,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDriveDownload,
  History,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BackupPayload,
  BackupSettings,
  downloadBackupPayload,
  downloadEmployeeImportTemplate,
  formatSnapshotTimestamp,
  LocalBackupSnapshot,
  parseBackupJsonFile,
} from '../lib/backupService';

interface BackupViewProps {
  employeesCount: number;
  leavesCount: number;
  settings: BackupSettings;
  snapshots: LocalBackupSnapshot[];
  restoring: boolean;
  onChangeSettings: (next: BackupSettings) => void;
  onDownloadJsonBackup: () => void;
  onDownloadExcelBackup: () => void;
  onOpenExcelImport: () => void;
  onRequestRestore: (payload: BackupPayload, label: string) => void;
  onClearSnapshots: () => void;
  onDeleteAllEmployees?: () => void;
  onDeleteAllData?: () => void;
  onNotify: (msg: string) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function BackupView({
  employeesCount,
  leavesCount,
  settings,
  snapshots,
  restoring,
  onChangeSettings,
  onDownloadJsonBackup,
  onDownloadExcelBackup,
  onOpenExcelImport,
  onRequestRestore,
  onClearSnapshots,
  onDeleteAllEmployees,
  onDeleteAllData,
  onNotify,
  canEdit = true,
  canDelete = true,
}: BackupViewProps) {
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const payload = await parseBackupJsonFile(file);
      onRequestRestore(payload, file.name);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'تعذر قراءة ملف النسخة الاحتياطية.');
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const latest = snapshots[0] || null;

  return (
    <div className="space-y-5">
      {/* Status Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-lg bg-[#0E2439] text-[#E5CF97] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0E2439]">
              مركز النسخ الاحتياطي واستيراد البيانات
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              تُحفظ بياناتك سحابياً بشكل فوري، مع نسخة احتياطية تلقائية على الهاتف أو الكمبيوتر بعد
              كل عملية إضافة أو تعديل أو حذف.
            </p>
            {latest && (
              <p className="text-[11px] font-semibold text-emerald-700 mt-1.5">
                آخر نسخة محلية تلقائية: {formatSnapshotTimestamp(latest.createdAt)} — ({latest.reason})
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 text-center">
          <div className="bg-[#F4F7FB] border border-slate-200 rounded-lg px-4 py-2">
            <p className="text-[11px] text-slate-500">الموظفين</p>
            <p className="text-lg font-bold text-[#0E2439] tabular-nums">{employeesCount}</p>
          </div>
          <div className="bg-[#F4F7FB] border border-slate-200 rounded-lg px-4 py-2">
            <p className="text-[11px] text-slate-500">الإجازات</p>
            <p className="text-lg font-bold text-[#0E2439] tabular-nums">{leavesCount}</p>
          </div>
        </div>
      </div>

      {parseError && (
        <div className="flex items-start gap-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Auto-Backup Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <DatabaseBackup className="w-4 h-4 text-[#9E7B3B]" />
          <h3 className="text-sm font-bold text-[#0E2439]">إعدادات النسخ الاحتياطي التلقائي</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={settings.autoLocalBackup}
              onChange={(e) => {
                const next = { ...settings, autoLocalBackup: e.target.checked };
                onChangeSettings(next);
                onNotify(
                  next.autoLocalBackup
                    ? 'تم تفعيل الحفظ التلقائي للنسخة المحلية بعد كل عملية.'
                    : 'تم إيقاف الحفظ التلقائي للنسخة المحلية.',
                );
              }}
              className="w-4 h-4 mt-0.5 accent-[#0E2439] shrink-0"
            />
            <div className="text-xs leading-relaxed">
              <p className="font-bold text-[#0E2439]">
                حفظ نسخة محلية تلقائياً بعد كل عملية على هذا الجهاز
              </p>
              <p className="text-slate-500 mt-0.5">
                يحفظ آخر 5 نسخ تلقائية داخل متصفح الهاتف أو الكمبيوتر دون إزعاجك بنوافذ تنزيل.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={settings.autoDownloadFile}
              onChange={(e) => {
                const next = { ...settings, autoDownloadFile: e.target.checked };
                onChangeSettings(next);
                onNotify(
                  next.autoDownloadFile
                    ? 'سيتم تنزيل ملف نسخة احتياطية (JSON) تلقائياً بعد كل عملية.'
                    : 'تم إيقاف التنزيل التلقائي للملفات بعد كل عملية.',
                );
              }}
              className="w-4 h-4 mt-0.5 accent-[#0E2439] shrink-0"
            />
            <div className="text-xs leading-relaxed">
              <p className="font-bold text-[#0E2439]">
                تنزيل ملف نسخة احتياطية (.json) تلقائياً بعد كل عملية
              </p>
              <p className="text-slate-500 mt-0.5">
                عند التفعيل، يتم حفظ ملف نسخة كاملة تلقائياً في مجلد التنزيلات بعد كل إضافة أو تعديل أو حذف.
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Backup & Import Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={onDownloadJsonBackup}
          className="text-right bg-white border border-slate-200 hover:border-[#0E2439] rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-lg bg-[#E8EEF5] text-[#0E2439] flex items-center justify-center">
            <FileJson className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0E2439]">نسخة احتياطية كاملة (JSON)</p>
            <p className="text-xs text-slate-500 mt-1">
              ملف كامل يشمل الموظفين والإجازات ويمكن استعادته بضغطة واحدة.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onDownloadExcelBackup}
          className="text-right bg-white border border-slate-200 hover:border-emerald-600 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0E2439]">نسخة احتياطية شاملة (Excel)</p>
            <p className="text-xs text-slate-500 mt-1">
              ملف Excel واحد يحتوي على ورقتين: ورقة الموظفين وورقة الإجازات.
            </p>
          </div>
        </button>

        {canEdit && (
          <button
            type="button"
            onClick={onOpenExcelImport}
            className="text-right bg-[#0E2439] hover:bg-[#16334F] text-white rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="w-10 h-10 rounded-lg bg-white/10 text-[#E5CF97] flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">استيراد الموظفين من Excel</p>
              <p className="text-xs text-slate-300 mt-1">
                ارفع ملف Excel أو CSV لإضافة قاعدة بيانات موظفين كاملة دفعة واحدة.
              </p>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={downloadEmployeeImportTemplate}
          className="text-right bg-white border border-slate-200 hover:border-[#9E7B3B] rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
        >
          <div className="w-10 h-10 rounded-lg bg-[#F5EFE4] text-[#9E7B3B] flex items-center justify-center">
            <HardDriveDownload className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0E2439]">تحميل نموذج Excel فارغ</p>
            <p className="text-xs text-slate-500 mt-1">
              نموذج جاهز بجميع الأعمدة الصحيحة مع إرشادات التعبئة.
            </p>
          </div>
        </button>

        <div className="sm:col-span-2 lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0E2439]">استعادة من ملف نسخة احتياطية (JSON)</p>
              <p className="text-xs text-slate-500 mt-1">
                اختر ملف نسخة محفوظ مسبقاً لاستعادة الموظفين والإجازات المفقودة دون تكرار السجلات الموجودة.
              </p>
            </div>
          </div>
          {canDelete && (
            <>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={restoring}
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0E2439] bg-[#F5EFE4] border border-[#DECBA6] rounded-lg hover:bg-[#EDE3CE] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                {restoring ? 'جارٍ الاستعادة...' : 'اختيار ملف للاستعادة'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Rolling Automatic Snapshots List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#9E7B3B]" />
            <h3 className="text-sm font-bold text-[#0E2439]">
              سجل النسخ الاحتياطية التلقائية على هذا الجهاز ({snapshots.length})
            </h3>
          </div>
          {snapshots.length > 0 && (
            <button
              type="button"
              onClick={onClearSnapshots}
              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-800 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              مسح السجل
            </button>
          )}
        </div>

        {snapshots.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            ستظهر هنا أحدث 5 نسخ احتياطية محفوظة تلقائياً بعد تنفيذ أي عملية إضافة أو تعديل أو حذف.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {snapshots.map((snap, idx) => (
              <div
                key={snap.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#0E2439]">{snap.reason}</span>
                    {idx === 0 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        الأحدث
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {formatSnapshotTimestamp(snap.createdAt)} · {snap.employeesCount} موظف ·{' '}
                    {snap.leavesCount} سجل إجازة
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      downloadBackupPayload(snap.payload);
                      onNotify('تم تنزيل النسخة الاحتياطية بنجاح.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    تنزيل
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => onRequestRestore(snap.payload, snap.reason)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0E2439] bg-[#F5EFE4] border border-[#DECBA6] rounded-lg hover:bg-[#EDE3CE] disabled:opacity-50 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      استعادة
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger Zone: Delete All Data */}
      {(onDeleteAllEmployees || onDeleteAllData) && (
        <div className="bg-red-50/40 border border-red-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-red-900">مسح البيانات وإعادة الاستيراد</h3>
              <p className="text-xs text-red-800/80 mt-1 leading-relaxed">
                يمكنك حذف جميع البيانات لإعادة رفع ملف Excel جديد من الصفر. سيقوم البرنامج بحفظ
                نسخة أمان محلية تلقائياً على هذا الجهاز قبل الحذف لإمكانية الاستعادة في أي وقت.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onDeleteAllEmployees && (
              <button
                type="button"
                disabled={employeesCount === 0 || restoring}
                onClick={onDeleteAllEmployees}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-800 bg-white border border-red-300 rounded-lg hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف جميع الموظفين فقط ({employeesCount})
              </button>
            )}
            {onDeleteAllData && (
              <button
                type="button"
                disabled={(employeesCount === 0 && leavesCount === 0) || restoring}
                onClick={onDeleteAllData}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف كل البيانات (الموظفين والإجازات والأرشفة)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
