import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { Employee, EmployeeInput } from '../types/hr';
import {
  autoDetectColumnMapping,
  buildImportPreview,
  buildUpdatePreview,
  ColumnMapping,
  ExcelImportMode,
  ExcelMatchKey,
  exportUnmatchedUpdateRowsExcel,
  IMPORT_FIELD_KEYS,
  IMPORT_FIELD_LABELS,
  ImportFieldKey,
  MatchedUpdateRow,
  ParsedExcelFile,
  readExcelOrCsvFile,
} from '../lib/excelImport';
import { downloadEmployeeImportTemplate } from '../lib/backupService';

interface ExcelImportModalProps {
  open: boolean;
  existingEmployees: Employee[];
  importing: boolean;
  onClose: () => void;
  onImport: (rows: EmployeeInput[]) => Promise<void>;
  onUpdateExisting?: (updates: MatchedUpdateRow[]) => Promise<void>;
}

const MATCH_KEY_LABELS: Record<ExcelMatchKey, string> = {
  fullName: 'اسم الموظف (مطابقة ذكية للأسماء العربية)',
  workId: 'هوية العمل',
  civilId: 'الرقم المدني',
  auto: 'تلقائي (هوية العمل ← المدني ← الاسم)',
};

function formatPatchValue(field: ImportFieldKey, val: unknown): string {
  if (typeof val === 'boolean') return val ? 'نعم' : 'لا';
  if (field === 'employmentStatus') return val === 'on_leave' ? 'في إجازة' : 'على رأس عمله';
  return String(val ?? '') || '—';
}

export function ExcelImportModal({
  open,
  existingEmployees,
  importing,
  onClose,
  onImport,
  onUpdateExisting,
}: ExcelImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ExcelImportMode>('add');
  const [matchKey, setMatchKey] = useState<ExcelMatchKey>('fullName');
  const [onlyFillNonEmpty, setOnlyFillNonEmpty] = useState(true);
  const [updatePreviewFilter, setUpdatePreviewFilter] = useState<'all' | 'matched' | 'unmatched'>(
    'all',
  );
  const [manualMatches, setManualMatches] = useState<Record<number, string>>({});
  const [parsed, setParsed] = useState<ParsedExcelFile | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const activeSheet = parsed?.sheets[sheetIdx] || null;

  const previewRows = useMemo(() => {
    if (!activeSheet || !mapping || mode !== 'add') return [];
    return buildImportPreview(activeSheet, mapping, existingEmployees);
  }, [activeSheet, mapping, existingEmployees, mode]);

  const updateRows = useMemo(() => {
    if (!activeSheet || !mapping || mode !== 'update') return [];
    return buildUpdatePreview(
      activeSheet,
      mapping,
      existingEmployees,
      matchKey,
      onlyFillNonEmpty,
      manualMatches,
    );
  }, [activeSheet, mapping, existingEmployees, mode, matchKey, onlyFillNonEmpty, manualMatches]);

  if (!open) return null;

  const duplicateCount = previewRows.filter((r) => Boolean(r.duplicateReason)).length;
  const rowsToImport = skipDuplicates
    ? previewRows.filter((r) => !r.duplicateReason)
    : previewRows;

  const matchedToUpdate = updateRows.filter((r) => r.matchStatus === 'matched');
  const unmatchedUpdateRows = updateRows.filter((r) => r.matchStatus === 'unmatched');
  const ambiguousUpdateRows = updateRows.filter((r) => r.matchStatus === 'ambiguous');
  const noChangeUpdateRows = updateRows.filter((r) => r.matchStatus === 'no_changes');

  const visibleUpdateRows =
    updatePreviewFilter === 'matched'
      ? matchedToUpdate
      : updatePreviewFilter === 'unmatched'
        ? updateRows.filter((r) => r.matchStatus === 'unmatched' || r.matchStatus === 'ambiguous')
        : updateRows;

  const resetAll = () => {
    setParsed(null);
    setSheetIdx(0);
    setMapping(null);
    setError(null);
    setUpdatePreviewFilter('all');
    setManualMatches({});
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (importing) return;
    resetAll();
    onClose();
  };

  const detectSmartMode = (nextMapping: ColumnMapping) => {
    if (!onUpdateExisting || existingEmployees.length === 0) return;
    const hasOnlyPartialUpdateCols =
      nextMapping.fullName >= 0 &&
      nextMapping.workId < 0 &&
      nextMapping.civilId < 0 &&
      (nextMapping.fileNumber >= 0 ||
        nextMapping.hireDate >= 0 ||
        nextMapping.nationality >= 0 ||
        nextMapping.grade >= 0);
    if (hasOnlyPartialUpdateCols) {
      setMode('update');
      setMatchKey('fullName');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReading(true);
    try {
      const result = await readExcelOrCsvFile(file);
      const detected = autoDetectColumnMapping(result.sheets[0].headers);
      setParsed(result);
      setSheetIdx(0);
      setMapping(detected);
      setUpdatePreviewFilter('all');
      setManualMatches({});
      detectSmartMode(detected);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر قراءة الملف.');
      setParsed(null);
      setMapping(null);
    } finally {
      setReading(false);
    }
  };

  const handleSheetChange = (nextIdx: number) => {
    if (!parsed || !parsed.sheets[nextIdx]) return;
    const detected = autoDetectColumnMapping(parsed.sheets[nextIdx].headers);
    setSheetIdx(nextIdx);
    setMapping(detected);
    setUpdatePreviewFilter('all');
    setManualMatches({});
    detectSmartMode(detected);
  };

  const handleMapChange = (field: ImportFieldKey, colIndex: number) => {
    if (!mapping) return;
    setMapping({ ...mapping, [field]: colIndex });
  };

  const handleConfirm = async () => {
    if (mode === 'update') {
      if (!onUpdateExisting) return;
      if (matchedToUpdate.length === 0) {
        setError('لا توجد صفوف مطابقة تحتوي على بيانات جديدة للتحديث.');
        return;
      }
      setError(null);
      await onUpdateExisting(matchedToUpdate);
      resetAll();
      return;
    }

    if (rowsToImport.length === 0) {
      setError('لا توجد صفوف صالحة للاستيراد بعد تطبيق التصفية.');
      return;
    }
    setError(null);
    await onImport(rowsToImport.map((r) => r.input));
    resetAll();
  };

  const mappedFieldsCount = mapping
    ? Object.values(mapping).filter((idx) => idx >= 0).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4 no-print"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-[#F9FAFB]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0E2439] text-[#E5CF97] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="excel-import-title"
                className="text-base sm:text-lg font-bold text-[#0E2439] truncate"
              >
                {mode === 'update'
                  ? 'تحديث بيانات الموظفين من Excel'
                  : 'استيراد قاعدة بيانات الموظفين (Excel / CSV)'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {mode === 'update'
                  ? 'تحديث رقم الملف أو تاريخ التعيين أو أي خانة أخرى بمطابقة الأسماء دون إضافة مكرر'
                  : 'مطابقة تلقائية للأعمدة العربية والإنجليزية مع فحص التكرار قبل الحفظ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            aria-label="إغلاق"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {/* Import Mode Switcher */}
          {onUpdateExisting && existingEmployees.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMode('add');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition-colors ${
                  mode === 'add'
                    ? 'bg-white text-[#0E2439] border border-slate-200 shadow-xs'
                    : 'text-slate-600 hover:text-[#0E2439]'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                إضافة موظفين جدد
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('update');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition-colors ${
                  mode === 'update'
                    ? 'bg-[#0E2439] text-white'
                    : 'text-slate-600 hover:text-[#0E2439]'
                }`}
              >
                <RefreshCw className="w-4 h-4 text-[#E5CF97]" />
                تحديث بيانات موجودين (بدون إضافة مكرر)
              </button>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!parsed ? (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={reading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-slate-300 hover:border-[#0E2439] hover:bg-[#F4F7FB] rounded-xl py-10 px-6 flex flex-col items-center justify-center text-center transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-[#E8EEF5] text-[#0E2439] flex items-center justify-center mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-[#0E2439]">
                  {reading ? 'جارٍ قراءة الملف...' : 'اضغط هنا لاختيار ملف Excel أو CSV'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'update'
                    ? 'مثال: ملف يحتوي على (اسم الموظف، رقم ملف الموظف، تاريخ التعيين) لتحديث الموجودين تلقائياً'
                    : 'يدعم جميع إصدارات Excel (.xlsx و .xls) وملفات CSV من الهاتف أو الكمبيوتر'}
                </p>
              </button>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F5EFE4]/60 border border-[#E6D5B3] rounded-lg px-4 py-3">
                <div className="text-xs text-[#0E2439]">
                  <p className="font-bold">ليس لديك ملف منسّق جاهز؟</p>
                  <p className="text-slate-600 mt-0.5">
                    حمّل نموذج Excel الجاهز، املأ بيانات الموظفين، ثم أعد رفعه هنا مباشرة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadEmployeeImportTemplate}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0E2439] bg-white border border-[#C9B387] rounded-lg hover:bg-[#F5EFE4] whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  تحميل نموذج Excel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* File Info + Sheet Picker */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F7FB] border border-slate-200 rounded-lg px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="text-xs font-bold text-[#0E2439] truncate" dir="ltr">
                    {parsed.filename}
                  </span>
                  <span className="text-[11px] text-slate-500 whitespace-nowrap">
                    ({mode === 'update' ? updateRows.length : previewRows.length} صف مكتشف)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {parsed.sheets.length > 1 && (
                    <select
                      value={sheetIdx}
                      onChange={(e) => handleSheetChange(Number(e.target.value))}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0E2439]"
                    >
                      {parsed.sheets.map((sh, i) => (
                        <option key={sh.name} value={i}>
                          ورقة: {sh.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={resetAll}
                    disabled={importing}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    اختيار ملف آخر
                  </button>
                </div>
              </div>

              {/* Update Mode Matching Controls */}
              {mode === 'update' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F5EFE4]/50 border border-[#E6D5B3] rounded-xl p-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0E2439] mb-1.5">
                      مطابقة الصفوف مع الموظفين الحاليين حسب
                    </label>
                    <select
                      value={matchKey}
                      onChange={(e) => {
                        setMatchKey(e.target.value as ExcelMatchKey);
                        setUpdatePreviewFilter('all');
                      }}
                      className="w-full px-3 py-2 text-xs font-medium border border-[#C9B387] rounded-lg bg-white focus:outline-none focus:border-[#0E2439]"
                    >
                      {(['fullName', 'workId', 'civilId', 'auto'] as ExcelMatchKey[]).map((k) => (
                        <option key={k} value={k}>
                          {MATCH_KEY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-start gap-2.5 cursor-pointer self-center pt-1 md:pt-5">
                    <input
                      type="checkbox"
                      checked={onlyFillNonEmpty}
                      onChange={(e) => setOnlyFillNonEmpty(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#0E2439] shrink-0"
                    />
                    <span className="text-xs font-semibold text-[#0E2439] leading-relaxed">
                      تحديث الخانات الممتلئة فقط (عدم مسح البيانات الموجودة عند وجود خلية فارغة في
                      الملف)
                    </span>
                  </label>
                </div>
              )}

              {/* Column Mapping Grid */}
              {activeSheet && mapping && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#0E2439]">
                      مطابقة أعمدة الملف مع حقول البرنامج ({mappedFieldsCount} من{' '}
                      {IMPORT_FIELD_KEYS.length})
                    </h3>
                    <span className="text-[11px] text-slate-500">يمكنك تعديل أي عمود يدوياً</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {IMPORT_FIELD_KEYS.map((field) => {
                      const val = mapping[field];
                      return (
                        <div
                          key={field}
                          className="bg-[#F9FAFB] border border-slate-200 rounded-lg p-2"
                        >
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1 truncate">
                            {IMPORT_FIELD_LABELS[field]}
                          </label>
                          <select
                            value={val}
                            onChange={(e) => handleMapChange(field, Number(e.target.value))}
                            className={`w-full px-2 py-1.5 text-[11px] border rounded bg-white focus:outline-none focus:border-[#0E2439] ${
                              val >= 0
                                ? 'border-emerald-300 text-[#0E2439]'
                                : 'border-slate-200 text-slate-500'
                            }`}
                          >
                            <option value={-1}>— غير مرتبط —</option>
                            {activeSheet.headers.map((h, colIdx) => (
                              <option key={`${colIdx}-${h}`} value={colIdx}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {mode === 'add' ? (
                <>
                  {/* Add Mode Stats & Duplicate Handling */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold tabular-nums">
                        إجمالي: {previewRows.length}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold tabular-nums">
                        جاهز للإضافة: {rowsToImport.length}
                      </span>
                      {duplicateCount > 0 && (
                        <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold tabular-nums">
                          مكرر: {duplicateCount}
                        </span>
                      )}
                    </div>

                    {duplicateCount > 0 && (
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={skipDuplicates}
                          onChange={(e) => setSkipDuplicates(e.target.checked)}
                          className="w-4 h-4 accent-[#0E2439]"
                        />
                        <span>تخطي الصفوف المكررة تلقائياً</span>
                      </label>
                    )}
                  </div>

                  {duplicateCount > 0 && (
                    <div className="flex items-start gap-2 text-[11px] font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                      <span>
                        إذا كنت تريد تحديث بيانات الموظفين الموجودين (مثل رقم الملف أو تاريخ
                        التعيين) بدلاً من إضافتهم، بدّل بالأعلى إلى{' '}
                        <strong>«تحديث بيانات موجودين (بدون إضافة مكرر)»</strong>.
                      </span>
                    </div>
                  )}

                  {/* Add Preview Table */}
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto max-h-60">
                      <table className="w-full text-xs border-collapse">
                        <thead className="bg-[#0E2439] text-white sticky top-0">
                          <tr>
                            <th className="px-2.5 py-2 text-center font-semibold">م</th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              اسم الموظف
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              رقم الملف
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              هوية العمل
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              الرقم المدني
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              الوظيفة
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              القسم
                            </th>
                            <th className="px-2.5 py-2 text-center font-semibold whitespace-nowrap">
                              الحالة
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {previewRows.slice(0, 50).map((r, i) => {
                            const isDup = Boolean(r.duplicateReason);
                            return (
                              <tr
                                key={`${r.rowNumber}-${i}`}
                                className={
                                  isDup
                                    ? 'bg-amber-50/70'
                                    : i % 2 === 1
                                      ? 'bg-slate-50/60'
                                      : 'bg-white'
                                }
                              >
                                <td className="px-2.5 py-1.5 text-center tabular-nums text-slate-500">
                                  {i + 1}
                                </td>
                                <td className="px-2.5 py-1.5 font-medium text-[#0E2439] whitespace-nowrap">
                                  {r.input.fullName || '—'}
                                </td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums text-[#0E5690] font-semibold whitespace-nowrap">
                                  {r.input.fileNumber || '—'}
                                </td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums whitespace-nowrap">
                                  {r.input.workId || '—'}
                                </td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums whitespace-nowrap">
                                  {r.input.civilId || '—'}
                                </td>
                                <td className="px-2.5 py-1.5 whitespace-nowrap">
                                  {r.input.jobTitle || '—'}
                                </td>
                                <td className="px-2.5 py-1.5 whitespace-nowrap">
                                  {r.input.department || '—'}
                                </td>
                                <td className="px-2.5 py-1.5 text-center whitespace-nowrap">
                                  {isDup ? (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800"
                                      title={r.duplicateReason || ''}
                                    >
                                      <AlertTriangle className="w-3 h-3" />
                                      {r.duplicateReason}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                                      <CheckCircle2 className="w-3 h-3" />
                                      جديد
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {previewRows.length > 50 && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 border-t border-slate-200 px-3 py-1.5 text-center">
                        يتم عرض أول 50 صفاً للمعاينة من أصل {previewRows.length} صف — سيتم استيراد
                        جميع الصفوف المختارة.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Update Mode Stats & Filter Chips */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setUpdatePreviewFilter('all')}
                        className={`px-2.5 py-1 rounded-md font-semibold tabular-nums border ${
                          updatePreviewFilter === 'all'
                            ? 'bg-[#0E2439] text-white border-[#0E2439]'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        الكل: {updateRows.length}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUpdatePreviewFilter('matched')}
                        className={`px-2.5 py-1 rounded-md font-semibold tabular-nums border ${
                          updatePreviewFilter === 'matched'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        جاهز للتحديث: {matchedToUpdate.length}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUpdatePreviewFilter('unmatched')}
                        className={`px-2.5 py-1 rounded-md font-semibold tabular-nums border ${
                          updatePreviewFilter === 'unmatched'
                            ? 'bg-amber-700 text-white border-amber-700'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        غير مطابق: {unmatchedUpdateRows.length + ambiguousUpdateRows.length}
                      </button>
                      {noChangeUpdateRows.length > 0 && (
                        <span className="px-2.5 py-1 rounded-md bg-slate-50 text-slate-600 border border-slate-200 font-medium tabular-nums">
                          بدون تغيير: {noChangeUpdateRows.length}
                        </span>
                      )}
                    </div>
                    {unmatchedUpdateRows.length + ambiguousUpdateRows.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          exportUnmatchedUpdateRowsExcel([
                            ...unmatchedUpdateRows,
                            ...ambiguousUpdateRows,
                          ])
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        تصدير غير المطابقين (Excel)
                      </button>
                    )}
                  </div>

                  {/* Update Preview Table */}
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto max-h-72">
                      <table className="w-full text-xs border-collapse">
                        <thead className="bg-[#0E2439] text-white sticky top-0">
                          <tr>
                            <th className="px-2.5 py-2 text-center font-semibold">م</th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              الاسم في الملف
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              الموظف المطابق بالبرنامج
                            </th>
                            <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                              التحديثات التي ستتم إضافتها
                            </th>
                            <th className="px-2.5 py-2 text-center font-semibold whitespace-nowrap">
                              الحالة
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(updatePreviewFilter === 'unmatched'
                            ? visibleUpdateRows
                            : visibleUpdateRows.slice(0, 400)
                          ).map((r, i) => (
                            <tr
                              key={`${r.rowNumber}-${i}`}
                              className={
                                r.matchStatus === 'unmatched'
                                  ? 'bg-amber-50/70'
                                  : r.matchStatus === 'ambiguous'
                                    ? 'bg-red-50/70'
                                    : r.matchStatus === 'matched'
                                      ? i % 2 === 1
                                        ? 'bg-emerald-50/25'
                                        : 'bg-white'
                                      : 'bg-slate-50/50 text-slate-500'
                              }
                            >
                              <td className="px-2.5 py-1.5 text-center tabular-nums text-slate-500">
                                {i + 1}
                              </td>
                              <td className="px-2.5 py-1.5 font-medium text-[#0E2439] whitespace-nowrap">
                                {r.rawName || '—'}
                              </td>
                              <td className="px-2.5 py-1.5">
                                {r.matchedEmployee ? (
                                  <div className="flex items-center gap-2 whitespace-nowrap">
                                    <span className="font-semibold text-[#0E2439]">
                                      {r.matchedEmployee.fullName}
                                    </span>
                                    {r.matchSource === 'manual' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = { ...manualMatches };
                                          delete next[r.rowNumber];
                                          setManualMatches(next);
                                        }}
                                        className="text-[10px] font-semibold text-red-600 hover:underline"
                                      >
                                        إلغاء الربط
                                      </button>
                                    )}
                                  </div>
                                ) : r.suggestedEmployees && r.suggestedEmployees.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {r.suggestedEmployees.map((sug) => (
                                      <button
                                        key={sug.id}
                                        type="button"
                                        onClick={() =>
                                          setManualMatches((prev) => ({
                                            ...prev,
                                            [r.rowNumber]: sug.id,
                                          }))
                                        }
                                        title="اضغط لربط هذا الصف بهذا الموظف وتحديث بياناته"
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-amber-300 text-[10px] font-semibold text-[#0E2439] hover:bg-[#0E2439] hover:text-white transition-colors whitespace-nowrap"
                                      >
                                        <span>ربط: {sug.fullName}</span>
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5">
                                {r.changedFields.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {r.changedFields.map((f) => (
                                      <span
                                        key={f}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E8EEF5] text-[#0E2439] text-[11px] font-medium whitespace-nowrap"
                                      >
                                        <span className="text-slate-500">
                                          {IMPORT_FIELD_LABELS[f]}:
                                        </span>
                                        <span className="font-mono font-bold" dir="ltr">
                                          {formatPatchValue(f, r.patch[f])}
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                ) : r.matchStatus === 'unmatched' || r.matchStatus === 'ambiguous' ? (
                                  <div className="flex flex-wrap gap-1 text-[10px] text-slate-600">
                                    {r.input.fileNumber && (
                                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono">
                                        ملف: {r.input.fileNumber}
                                      </span>
                                    )}
                                    {r.input.hireDate && (
                                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono">
                                        تعيين: {r.input.hireDate}
                                      </span>
                                    )}
                                    {r.input.grade && (
                                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">
                                        الدرجة: {r.input.grade}
                                      </span>
                                    )}
                                    {r.input.nationality && (
                                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">
                                        الجنسية: {r.input.nationality}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 text-center whitespace-nowrap">
                                {r.matchStatus === 'matched' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                                    <CheckCircle2 className="w-3 h-3" />
                                    {r.matchSource === 'manual' ? 'مطابق (يدوي)' : 'مطابق'}
                                  </span>
                                ) : r.matchStatus === 'no_changes' ? (
                                  <span className="text-[10px] font-medium text-slate-500">
                                    مطابق (نفس البيانات)
                                  </span>
                                ) : r.matchStatus === 'ambiguous' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700">
                                    <AlertTriangle className="w-3 h-3" />
                                    اسم مكرر بالبرنامج
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800">
                                    <AlertTriangle className="w-3 h-3" />
                                    غير موجود بالبرنامج
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {updatePreviewFilter !== 'unmatched' && visibleUpdateRows.length > 400 && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 border-t border-slate-200 px-3 py-1.5 text-center">
                        يتم عرض أول 400 صف للمعاينة من أصل {visibleUpdateRows.length} صف — سيتم
                        تحديث جميع الصفوف المطابقة ({matchedToUpdate.length}).
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-3 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-[#F9FAFB]">
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={
              !parsed ||
              importing ||
              (mode === 'update' ? matchedToUpdate.length === 0 : rowsToImport.length === 0)
            }
            onClick={handleConfirm}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] disabled:opacity-50 whitespace-nowrap"
          >
            {importing
              ? mode === 'update'
                ? 'جارٍ تحديث البيانات...'
                : 'جارٍ استيراد البيانات...'
              : !parsed
                ? mode === 'update'
                  ? 'تحديث البيانات'
                  : 'استيراد البيانات'
                : mode === 'update'
                  ? `تحديث (${matchedToUpdate.length}) موظف`
                  : `استيراد (${rowsToImport.length}) موظف`}
          </button>
        </div>
      </div>
    </div>
  );
}
