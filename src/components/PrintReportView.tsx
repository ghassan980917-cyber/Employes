import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, Printer, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  ArchivedEmployeeRecord,
  Employee,
  EmployeePrintColumnKey,
  EMPLOYMENT_STATUS_LABELS,
  getLeaveTypeDisplay,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
  MINISTRY_LOGO_URL,
  PrintReportMode,
} from '../types/hr';
import { formatArabicDate, formatServiceDuration } from '../lib/validation';
import { exportReportNodeToPdf } from '../lib/exportUtils';

const PRINT_COLS_STORAGE_KEY = 'moi_hr_print_emp_cols';

const EMPLOYEE_PRINT_COLUMNS: {
  key: EmployeePrintColumnKey;
  label: string;
  defaultVisible: boolean;
}[] = [
  { key: 'fileNumber', label: 'رقم الملف', defaultVisible: true },
  { key: 'workId', label: 'هوية العمل', defaultVisible: true },
  { key: 'civilId', label: 'الرقم المدني', defaultVisible: true },
  { key: 'jobTitle', label: 'الوظيفة', defaultVisible: true },
  { key: 'grade', label: 'الدرجة', defaultVisible: true },
  { key: 'nationality', label: 'الجنسية', defaultVisible: true },
  { key: 'department', label: 'قسم العمل', defaultVisible: true },
  { key: 'hireDate', label: 'تاريخ التعيين', defaultVisible: true },
  { key: 'serviceDuration', label: 'مدة الخدمة', defaultVisible: false },
  { key: 'phone', label: 'الهاتف', defaultVisible: true },
  { key: 'shiftAllowance', label: 'بدل نوبة', defaultVisible: true },
  { key: 'siteAllowance', label: 'بدل موقع', defaultVisible: true },
  { key: 'employmentStatus', label: 'الحالة الوظيفية', defaultVisible: true },
  { key: 'notes', label: 'ملاحظات', defaultVisible: true },
];

const DEFAULT_PRINT_COLUMNS: EmployeePrintColumnKey[] = EMPLOYEE_PRINT_COLUMNS.filter(
  (c) => c.defaultVisible,
).map((c) => c.key);

const COMPACT_PRINT_COLUMNS: EmployeePrintColumnKey[] = [
  'fileNumber',
  'workId',
  'jobTitle',
  'grade',
  'department',
  'phone',
  'shiftAllowance',
  'siteAllowance',
];

function loadSavedPrintColumns(): EmployeePrintColumnKey[] {
  try {
    const raw = window.localStorage.getItem(PRINT_COLS_STORAGE_KEY);
    if (!raw) return DEFAULT_PRINT_COLUMNS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_PRINT_COLUMNS;
    const validKeys = new Set(EMPLOYEE_PRINT_COLUMNS.map((c) => c.key));
    const filtered = parsed.filter(
      (k): k is EmployeePrintColumnKey => typeof k === 'string' && validKeys.has(k as EmployeePrintColumnKey),
    );
    return filtered.length > 0 ? filtered : DEFAULT_PRINT_COLUMNS;
  } catch {
    return DEFAULT_PRINT_COLUMNS;
  }
}

interface PrintReportViewProps {
  mode: PrintReportMode | null;
  employees: Employee[];
  leaves: LeaveRecord[];
  archivedRecords?: ArchivedEmployeeRecord[];
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

function getLeaveTypeCellClass(type: LeaveType): string {
  switch (type) {
    case 'unpaid':
      return 'bg-[#F3EEFB] text-[#5B21B6]';
    case 'sick':
      return 'bg-[#FDECEF] text-[#9F1239]';
    case 'hajj':
      return 'bg-[#FBF5E6] text-[#855B14]';
    case 'emergency':
      return 'bg-[#FFF1E6] text-[#9A3412]';
    case 'permission':
      return 'bg-[#E6F7F7] text-[#115E59]';
    case 'resignation':
    case 'retirement':
    case 'termination':
      return 'bg-[#EEF2F6] text-[#334155]';
    default:
      return 'bg-[#EAF3FC] text-[#0E5690]';
  }
}

function getLeaveStatusCellClass(status: LeaveStatus): string {
  if (status === 'active') return 'bg-[#E7F8F0] text-[#065F46]';
  if (status === 'completed') return 'bg-[#EFF6FF] text-[#1E40AF]';
  return 'bg-[#FEF2F2] text-[#991B1B]';
}

export function PrintReportView({
  mode,
  employees,
  leaves,
  archivedRecords = [],
  onClose,
  onNotify,
}: PrintReportViewProps) {
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [visibleCols, setVisibleCols] = useState<EmployeePrintColumnKey[]>(() =>
    loadSavedPrintColumns(),
  );
  const [colPickerOpen, setColPickerOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const autoTriggeredRef = useRef(false);

  const visibleColSet = useMemo(() => new Set(visibleCols), [visibleCols]);

  const updateVisibleCols = (next: EmployeePrintColumnKey[]) => {
    const safeNext = next.length > 0 ? next : DEFAULT_PRINT_COLUMNS;
    setVisibleCols(safeNext);
    try {
      window.localStorage.setItem(PRINT_COLS_STORAGE_KEY, JSON.stringify(safeNext));
    } catch {
      // Ignore storage quota errors
    }
  };

  const togglePrintCol = (key: EmployeePrintColumnKey) => {
    if (visibleColSet.has(key)) {
      if (visibleCols.length <= 1) return; // Keep at least one data column
      updateVisibleCols(visibleCols.filter((k) => k !== key));
    } else {
      const ordered = EMPLOYEE_PRINT_COLUMNS.map((c) => c.key).filter(
        (k) => k === key || visibleColSet.has(k),
      );
      updateVisibleCols(ordered);
    }
  };

  const handleExportPdf = async () => {
    if (!sheetRef.current || !mode || exportingPdf) return;
    setExportingPdf(true);
    setPdfError(null);
    const stamp = new Date().toISOString().slice(0, 10);
    const orientation = mode.type === 'employee_card' ? 'portrait' : 'landscape';
    const filename =
      mode.type === 'employees'
        ? mode.titleOverride
          ? `${mode.titleOverride.replace(/\s+/g, '_')}_${stamp}.pdf`
          : `تقرير_الموظفين_الخدمات_العامة_${stamp}.pdf`
        : mode.type === 'leaves'
          ? `كشف_الإجازات_الخدمات_العامة_${stamp}.pdf`
          : mode.type === 'archive'
            ? `أرشيف_المنتهية_خدماتهم_${stamp}.pdf`
            : `بطاقة_موظف_${mode.employee.workId || 'emp'}_${stamp}.pdf`;

    try {
      await exportReportNodeToPdf(sheetRef.current, filename, orientation);
      onNotify?.('تم تصدير ملف PDF بنجاح بتنسيق A4 كامل ومنسق.');
    } catch (err) {
      console.error('PDF export error:', err);
      setPdfError('تعذر إنشاء ملف PDF تلقائياً. يمكنك استخدام زر «طباعة الآن» ثم اختيار حفظ كـ PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  useEffect(() => {
    if (!mode) {
      autoTriggeredRef.current = false;
      setPdfError(null);
      return;
    }
    if (mode.autoPdf && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      const timer = window.setTimeout(() => {
        void handleExportPdf();
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [mode]);

  if (!mode) return null;

  const printDate = new Date().toLocaleDateString('ar-KW', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handlePrintNow = () => {
    window.print();
  };

  const renderContent = () => {
    if (mode.type === 'employees') {
      const reportEmployees = mode.employeesOverride ?? employees;
      const reportTitle = mode.titleOverride || 'تقرير بيانات الموظفين';
      const activeCount = reportEmployees.filter((e) => e.employmentStatus === 'active').length;
      const leaveCount = reportEmployees.filter((e) => e.employmentStatus === 'on_leave').length;
      const shiftCount = reportEmployees.filter((e) => e.shiftAllowance).length;
      const siteCount = reportEmployees.filter((e) => e.siteAllowance).length;
      const showCol = (key: EmployeePrintColumnKey) => visibleColSet.has(key);

      return (
        <div>
          <ReportHeader
            title={reportTitle}
            subtitle={mode.filterSummary}
            printDate={printDate}
            emblemFailed={emblemFailed}
            onEmblemError={() => setEmblemFailed(true)}
          />

          {/* Color-coded Summary KPI Strip */}
          <div className="grid grid-cols-5 gap-2.5 mb-3.5 text-center">
            <SummaryCell label="إجمالي الموظفين" value={reportEmployees.length} tone="navy" />
            <SummaryCell label="على رأس عملهم" value={activeCount} tone="emerald" />
            <SummaryCell label="في إجازة" value={leaveCount} tone="amber" />
            <SummaryCell label="بدل نوبة" value={shiftCount} tone="blue" />
            <SummaryCell label="بدل موقع" value={siteCount} tone="gold" />
          </div>

          <table className="w-full border-collapse text-[10.5px] leading-snug print-table">
            <thead>
              <tr className="bg-[#0E2439] text-white border-b-2 border-[#C29A45]">
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center w-[30px]">م</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[130px]">اسم الموظف</th>
                {showCol('fileNumber') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">رقم الملف</th>
                )}
                {showCol('workId') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">هوية العمل</th>
                )}
                {showCol('civilId') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الرقم المدني</th>
                )}
                {showCol('jobTitle') && (
                  <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[90px]">الوظيفة</th>
                )}
                {showCol('grade') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الدرجة</th>
                )}
                {showCol('nationality') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الجنسية</th>
                )}
                {showCol('department') && (
                  <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[115px]">قسم العمل</th>
                )}
                {showCol('hireDate') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">تاريخ التعيين</th>
                )}
                {showCol('serviceDuration') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">مدة الخدمة</th>
                )}
                {showCol('phone') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الهاتف</th>
                )}
                {showCol('shiftAllowance') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">بدل نوبة</th>
                )}
                {showCol('siteAllowance') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">بدل موقع</th>
                )}
                {showCol('employmentStatus') && (
                  <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الحالة الوظيفية</th>
                )}
                {showCol('notes') && (
                  <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[100px]">ملاحظات</th>
                )}
              </tr>
            </thead>
            <tbody>
              {reportEmployees.map((emp, idx) => (
                <tr key={emp.id} className={idx % 2 === 1 ? 'bg-[#F4F7FB]' : 'bg-white'}>
                  <td className="border border-slate-300 bg-[#E8EEF5] px-1.5 py-1.5 text-center font-bold text-[#0E2439] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#0E2439]">
                    {emp.fullName || 'بدون اسم'}
                  </td>
                  {showCol('fileNumber') && (
                    <td
                      className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-[#0E2439] font-semibold whitespace-nowrap"
                      dir="ltr"
                    >
                      {emp.fileNumber || '—'}
                    </td>
                  )}
                  {showCol('workId') && (
                    <td
                      className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-[#0E5690] font-semibold whitespace-nowrap"
                      dir="ltr"
                    >
                      {emp.workId || '—'}
                    </td>
                  )}
                  {showCol('civilId') && (
                    <td
                      className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-800 whitespace-nowrap"
                      dir="ltr"
                    >
                      {emp.civilId || '—'}
                    </td>
                  )}
                  {showCol('jobTitle') && (
                    <td className="border border-slate-300 px-2 py-1.5 text-slate-800">
                      {emp.jobTitle || '—'}
                    </td>
                  )}
                  {showCol('grade') && (
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-700 whitespace-nowrap">
                      {emp.grade || '—'}
                    </td>
                  )}
                  {showCol('nationality') && (
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-700 whitespace-nowrap">
                      {emp.nationality || '—'}
                    </td>
                  )}
                  {showCol('department') && (
                    <td className="border border-slate-300 px-2 py-1.5 text-slate-700">
                      {emp.department || '—'}
                    </td>
                  )}
                  {showCol('hireDate') && (
                    <td
                      className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                      dir="ltr"
                    >
                      {formatArabicDate(emp.hireDate)}
                    </td>
                  )}
                  {showCol('serviceDuration') && (
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-700 whitespace-nowrap">
                      {emp.hireDate ? formatServiceDuration(emp.hireDate) : '—'}
                    </td>
                  )}
                  {showCol('phone') && (
                    <td
                      className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                      dir="ltr"
                    >
                      {emp.phone || '—'}
                    </td>
                  )}
                  {showCol('shiftAllowance') && (
                    <td
                      className={`border border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap ${
                        emp.shiftAllowance
                          ? 'bg-[#E6F2FC] text-[#0B4F8A] font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      {emp.shiftAllowance ? 'نعم' : 'لا'}
                    </td>
                  )}
                  {showCol('siteAllowance') && (
                    <td
                      className={`border border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap ${
                        emp.siteAllowance
                          ? 'bg-[#FBF5E6] text-[#855B14] font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      {emp.siteAllowance ? 'نعم' : 'لا'}
                    </td>
                  )}
                  {showCol('employmentStatus') && (
                    <td
                      className={`border border-slate-300 px-1.5 py-1.5 text-center font-bold whitespace-nowrap ${
                        emp.employmentStatus === 'active'
                          ? 'bg-[#E7F8F0] text-[#065F46]'
                          : 'bg-[#FEF5E2] text-[#92400E]'
                      }`}
                    >
                      {EMPLOYMENT_STATUS_LABELS[emp.employmentStatus]}
                    </td>
                  )}
                  {showCol('notes') && (
                    <td className="border border-slate-300 px-2 py-1.5 text-slate-600 text-[9.5px]">
                      {emp.notes || '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          <ReportSignatures />
        </div>
      );
    }

    if (mode.type === 'leaves') {
      const totalDays = leaves
        .filter((l) => l.status !== 'cancelled' && l.leaveType !== 'permission')
        .reduce((acc, l) => acc + l.daysCount, 0);
      const activeCnt = leaves.filter((l) => l.status === 'active').length;
      const unpaidCnt = leaves.filter(
        (l) => l.leaveType === 'unpaid' && l.status !== 'cancelled',
      ).length;

      return (
        <div>
          <ReportHeader
            title="كشف سجل الإجازات والاستئذانات"
            subtitle={mode.filterSummary}
            printDate={printDate}
            emblemFailed={emblemFailed}
            onEmblemError={() => setEmblemFailed(true)}
          />

          <div className="grid grid-cols-4 gap-2.5 mb-3.5 text-center">
            <SummaryCell label="إجمالي السجلات" value={leaves.length} tone="navy" />
            <SummaryCell label="السارية حالياً" value={activeCnt} tone="emerald" />
            <SummaryCell label="خاصة بدون راتب" value={unpaidCnt} tone="purple" />
            <SummaryCell label="إجمالي أيام الإجازات" value={totalDays} tone="gold" />
          </div>

          <table className="w-full border-collapse text-[10.5px] leading-snug print-table">
            <thead>
              <tr className="bg-[#0E2439] text-white border-b-2 border-[#C29A45]">
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center w-[30px]">م</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[135px]">اسم الموظف</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">هوية العمل</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الرقم المدني</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[115px]">القسم</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">نوع الإجازة</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">من تاريخ</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">إلى / الوقت</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">المدة</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">رقم / تاريخ القرار</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الحالة</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[110px]">السبب / الملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((lv, idx) => (
                <tr key={lv.id} className={idx % 2 === 1 ? 'bg-[#F4F7FB]' : 'bg-white'}>
                  <td className="border border-slate-300 bg-[#E8EEF5] px-1.5 py-1.5 text-center font-bold text-[#0E2439] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#0E2439]">
                    {lv.employeeName || 'غير محدد'}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-[#0E5690] font-semibold whitespace-nowrap"
                    dir="ltr"
                  >
                    {lv.workId || '—'}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-800 whitespace-nowrap"
                    dir="ltr"
                  >
                    {lv.civilId || '—'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-700">
                    {lv.department || '—'}
                  </td>
                  <td
                    className={`border border-slate-300 px-1.5 py-1.5 text-center font-bold whitespace-nowrap ${getLeaveTypeCellClass(lv.leaveType)}`}
                  >
                    {getLeaveTypeDisplay(lv)}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                    dir="ltr"
                  >
                    {formatArabicDate(lv.startDate)}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                    dir="ltr"
                  >
                    {lv.leaveType === 'permission'
                      ? lv.permissionTime || '—'
                      : formatArabicDate(lv.endDate)}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1.5 text-center font-semibold text-[#0E2439] tabular-nums whitespace-nowrap">
                    {lv.leaveType === 'permission' ? 'استئذان' : `${lv.daysCount} يوم`}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                    dir="ltr"
                  >
                    <div>{lv.decisionNumber || '—'}</div>
                    {lv.decisionDate && (
                      <div className="text-[9px] text-slate-500 mt-0.5">
                        {formatArabicDate(lv.decisionDate)}
                      </div>
                    )}
                  </td>
                  <td
                    className={`border border-slate-300 px-1.5 py-1.5 text-center font-bold whitespace-nowrap ${getLeaveStatusCellClass(lv.status)}`}
                  >
                    {LEAVE_STATUS_LABELS[lv.status]}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-600 text-[9.5px]">
                    {lv.reason || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportSignatures />
        </div>
      );
    }

    if (mode.type === 'archive') {
      const resignCnt = archivedRecords.filter((r) => r.separationType === 'resignation').length;
      const retireCnt = archivedRecords.filter((r) => r.separationType === 'retirement').length;
      const termCnt = archivedRecords.filter((r) => r.separationType === 'termination').length;

      return (
        <div>
          <ReportHeader
            title="كشف أرشيف المنتهية خدماتهم"
            subtitle={mode.filterSummary}
            printDate={printDate}
            emblemFailed={emblemFailed}
            onEmblemError={() => setEmblemFailed(true)}
          />

          <div className="grid grid-cols-4 gap-2.5 mb-3.5 text-center">
            <SummaryCell label="إجمالي المؤرشفين" value={archivedRecords.length} tone="navy" />
            <SummaryCell label="استقالة" value={resignCnt} tone="amber" />
            <SummaryCell label="تقاعد" value={retireCnt} tone="purple" />
            <SummaryCell label="إنهاء خدمات" value={termCnt} tone="rose" />
          </div>

          <table className="w-full border-collapse text-[10.5px] leading-snug print-table">
            <thead>
              <tr className="bg-[#0E2439] text-white border-b-2 border-[#C29A45]">
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center w-[30px]">م</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[130px]">اسم الموظف</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">رقم الملف</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">هوية العمل</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الرقم المدني</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[95px]">الوظيفة</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الدرجة</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">الجنسية</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[110px]">قسم العمل</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">نوع الترحيل</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">تاريخ الترحيل</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center whitespace-nowrap">رقم / تاريخ القرار</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right min-w-[110px]">السبب / الملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {archivedRecords.map((rec, idx) => (
                <tr key={rec.employee.id} className={idx % 2 === 1 ? 'bg-[#F4F7FB]' : 'bg-white'}>
                  <td className="border border-slate-300 bg-[#E8EEF5] px-1.5 py-1.5 text-center font-bold text-[#0E2439] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#0E2439]">
                    {rec.employee.fullName || 'بدون اسم'}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-[#0E2439] font-semibold whitespace-nowrap"
                    dir="ltr"
                  >
                    {rec.employee.fileNumber || '—'}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-[#0E5690] font-semibold whitespace-nowrap"
                    dir="ltr"
                  >
                    {rec.employee.workId || '—'}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-800 whitespace-nowrap"
                    dir="ltr"
                  >
                    {rec.employee.civilId || '—'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-700">
                    {rec.employee.jobTitle || '—'}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-700 whitespace-nowrap">
                    {rec.employee.grade || '—'}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1.5 text-center text-slate-700 whitespace-nowrap">
                    {rec.employee.nationality || '—'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-700">
                    {rec.employee.department || '—'}
                  </td>
                  <td
                    className={`border border-slate-300 px-1.5 py-1.5 text-center font-bold whitespace-nowrap ${
                      rec.separationType === 'resignation'
                        ? 'bg-[#FFF7ED] text-[#9A3412]'
                        : rec.separationType === 'retirement'
                          ? 'bg-[#EEF2FF] text-[#3730A3]'
                          : 'bg-[#FFF1F2] text-[#9F1239]'
                    }`}
                  >
                    {LEAVE_TYPE_LABELS[rec.separationType]}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                    dir="ltr"
                  >
                    {formatArabicDate(rec.separationDate)}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-700 whitespace-nowrap"
                    dir="ltr"
                  >
                    <div>{rec.separationLeave.decisionNumber || '—'}</div>
                    {rec.separationLeave.decisionDate && (
                      <div className="text-[9px] text-slate-500 mt-0.5">
                        {formatArabicDate(rec.separationLeave.decisionDate)}
                      </div>
                    )}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-600 text-[9.5px]">
                    {rec.separationLeave.reason || rec.employee.notes || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ReportSignatures />
        </div>
      );
    }

    // Individual Employee Card (A4 Portrait)
    const emp = mode.employee;
    const empLeaves = leaves
      .filter((l) => l.employeeId === emp.id)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));

    return (
      <div className="print-portrait">
        <ReportHeader
          title="بطاقة بيانات موظف رسمية"
          subtitle={`ملف الموظف: ${emp.fullName || 'بدون اسم'}${emp.fileNumber ? ` — رقم الملف: ${emp.fileNumber}` : ''}${emp.workId ? ` — هوية العمل: ${emp.workId}` : ''}`}
          printDate={printDate}
          emblemFailed={emblemFailed}
          onEmblemError={() => setEmblemFailed(true)}
        />

        <table className="w-full border-collapse text-xs mb-5 print-table">
          <tbody>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right w-1/4 text-[#0E2439] font-bold">
                اسم الموظف
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2 font-bold text-[#0E2439]">
                {emp.fullName || 'بدون اسم'}
              </td>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right w-1/4 text-[#0E2439] font-bold">
                الحالة الوظيفية
              </th>
              <td
                className={`border border-slate-300 px-3 py-2 font-bold ${
                  emp.employmentStatus === 'active'
                    ? 'bg-[#E7F8F0] text-[#065F46]'
                    : 'bg-[#FEF5E2] text-[#92400E]'
                }`}
              >
                {EMPLOYMENT_STATUS_LABELS[emp.employmentStatus]}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                رقم ملف الموظف
              </th>
              <td
                className="border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-[#0E2439] font-semibold"
                dir="ltr"
              >
                {emp.fileNumber || '—'}
              </td>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                هوية العمل
              </th>
              <td
                className="border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-[#0E5690] font-semibold"
                dir="ltr"
              >
                {emp.workId || '—'}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                الرقم المدني
              </th>
              <td
                className="border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums text-slate-800"
                dir="ltr"
                colSpan={3}
              >
                {emp.civilId || '—'}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                الوظيفة
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2">
                {emp.jobTitle || '—'}
              </td>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                قسم العمل
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2">
                {emp.department || '—'}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                الدرجة
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2">
                {emp.grade || '—'}
              </td>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                الجنسية
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2">
                {emp.nationality || '—'}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                تاريخ التعيين
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums" dir="ltr">
                {formatArabicDate(emp.hireDate)}
                {emp.hireDate ? ` (${formatServiceDuration(emp.hireDate)})` : ''}
              </td>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                رقم الهاتف
              </th>
              <td className="border border-slate-300 bg-white px-3 py-2 font-mono tabular-nums" dir="ltr">
                {emp.phone || '—'}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                بدل نوبة
              </th>
              <td
                className={`border border-slate-300 px-3 py-2 font-bold ${
                  emp.shiftAllowance ? 'bg-[#E6F2FC] text-[#0B4F8A]' : 'bg-white text-slate-400'
                }`}
              >
                {emp.shiftAllowance ? 'نعم — مستحق' : 'لا'}
              </td>
              <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                بدل موقع
              </th>
              <td
                className={`border border-slate-300 px-3 py-2 font-bold ${
                  emp.siteAllowance ? 'bg-[#FBF5E6] text-[#855B14]' : 'bg-white text-slate-400'
                }`}
              >
                {emp.siteAllowance ? 'نعم — مستحق' : 'لا'}
              </td>
            </tr>
            {emp.notes && (
              <tr>
                <th className="border border-slate-300 bg-[#E8EEF5] px-3 py-2 text-right text-[#0E2439] font-bold">
                  ملاحظات
                </th>
                <td className="border border-slate-300 bg-white px-3 py-2" colSpan={3}>
                  {emp.notes}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="flex items-center gap-2 mb-2">
          <span className="w-1.5 h-4 bg-[#C29A45] rounded-sm inline-block" />
          <h3 className="text-xs font-bold text-[#0E2439]">
            سجل الإجازات والاستئذانات ({empLeaves.length})
          </h3>
        </div>
        {empLeaves.length === 0 ? (
          <p className="text-xs text-slate-600 border border-slate-300 bg-[#F8FAFC] p-3 text-center rounded">
            لا توجد إجازات أو استئذانات مسجلة لهذا الموظف.
          </p>
        ) : (
          <table className="w-full border-collapse text-[10.5px] print-table">
            <thead>
              <tr className="bg-[#0E2439] text-white border-b-2 border-[#C29A45]">
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center w-[28px]">م</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right">النوع</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center">من تاريخ</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center">إلى / الوقت</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center">المدة</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center">رقم / تاريخ القرار</th>
                <th className="border border-[#1E3A56] px-1.5 py-2 text-center">الحالة</th>
                <th className="border border-[#1E3A56] px-2 py-2 text-right">السبب</th>
              </tr>
            </thead>
            <tbody>
              {empLeaves.map((lv, idx) => (
                <tr key={lv.id} className={idx % 2 === 1 ? 'bg-[#F4F7FB]' : 'bg-white'}>
                  <td className="border border-slate-300 bg-[#E8EEF5] px-1.5 py-1.5 text-center font-bold text-[#0E2439] tabular-nums">
                    {idx + 1}
                  </td>
                  <td
                    className={`border border-slate-300 px-2 py-1.5 font-bold whitespace-nowrap ${getLeaveTypeCellClass(lv.leaveType)}`}
                  >
                    {getLeaveTypeDisplay(lv)}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums whitespace-nowrap"
                    dir="ltr"
                  >
                    {formatArabicDate(lv.startDate)}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums whitespace-nowrap"
                    dir="ltr"
                  >
                    {lv.leaveType === 'permission'
                      ? lv.permissionTime || '—'
                      : formatArabicDate(lv.endDate)}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1.5 text-center font-semibold text-[#0E2439] tabular-nums whitespace-nowrap">
                    {lv.leaveType === 'permission' ? 'استئذان' : `${lv.daysCount} يوم`}
                  </td>
                  <td
                    className="border border-slate-300 px-1.5 py-1.5 text-center font-mono tabular-nums whitespace-nowrap"
                    dir="ltr"
                  >
                    <div>{lv.decisionNumber || '—'}</div>
                    {lv.decisionDate && (
                      <div className="text-[9px] text-slate-500 mt-0.5">
                        {formatArabicDate(lv.decisionDate)}
                      </div>
                    )}
                  </td>
                  <td
                    className={`border border-slate-300 px-1.5 py-1.5 text-center font-bold whitespace-nowrap ${getLeaveStatusCellClass(lv.status)}`}
                  >
                    {LEAVE_STATUS_LABELS[lv.status]}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-slate-600">
                    {lv.reason || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <ReportSignatures />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto p-3 sm:p-6 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Screen-only toolbar */}
      <div className="max-w-[1160px] mx-auto mb-3 bg-[#0E2439] text-white rounded-xl overflow-hidden no-print">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3">
          <div className="text-sm font-semibold">
            معاينة التقرير الرسمي (A4 {mode.type === 'employee_card' ? 'عمودي' : 'أفقي'})
            {mode.type === 'employees' && mode.titleOverride ? ` — ${mode.titleOverride}` : ''}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode.type === 'employees' && (
              <button
                type="button"
                onClick={() => setColPickerOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap border ${
                  colPickerOpen
                    ? 'bg-white text-[#0E2439] border-white'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                تخصيص الأعمدة ({visibleCols.length}/{EMPLOYEE_PRINT_COLUMNS.length})
              </button>
            )}
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <FileDown className="w-4 h-4" />
              {exportingPdf ? 'جارٍ إنشاء PDF...' : 'تحميل ملف PDF'}
            </button>
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#9E7B3B] hover:bg-[#8B6B32] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              طباعة الآن (A4)
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="p-2 text-slate-300 hover:text-white rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {mode.type === 'employees' && colPickerOpen && (
          <div className="px-4 sm:px-5 py-3 bg-[#16334F] border-t border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#E5CF97] font-semibold">
                اختر الأعمدة المطلوب إظهارها في التقرير والطباعة (يُحفظ اختيارك تلقائياً):
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateVisibleCols(EMPLOYEE_PRINT_COLUMNS.map((c) => c.key))}
                  className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold"
                >
                  تحديد الكل
                </button>
                <button
                  type="button"
                  onClick={() => updateVisibleCols(COMPACT_PRINT_COLUMNS)}
                  className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold"
                >
                  كشف مختصر
                </button>
                <button
                  type="button"
                  onClick={() => updateVisibleCols(DEFAULT_PRINT_COLUMNS)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-semibold"
                >
                  <RotateCcw className="w-3 h-3" />
                  الافتراضي
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {EMPLOYEE_PRINT_COLUMNS.map((col) => {
                const checked = visibleColSet.has(col.key);
                return (
                  <label
                    key={col.key}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                      checked
                        ? 'bg-[#E5CF97] text-[#0E2439] border-[#E5CF97]'
                        : 'bg-white/5 text-slate-200 border-white/20 hover:bg-white/10'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePrintCol(col.key)}
                      className="w-3.5 h-3.5 accent-[#0E2439]"
                    />
                    {col.label}
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <p className="sm:hidden text-[11px] text-white/90 text-center mb-2 no-print">
        اسحب يميناً أو يساراً لمعاينة الجدول كاملاً — يتم تصدير PDF وطباعة A4 بجميع الأعمدة كاملة
      </p>

      {pdfError && (
        <div className="max-w-[1160px] mx-auto mb-3 px-4 py-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg no-print">
          {pdfError}
        </div>
      )}

      {/* Horizontal scroll wrapper on narrow phones so the sheet keeps true A4 width */}
      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        <div
          ref={sheetRef}
          className={`mx-auto bg-white p-5 rounded-xl border border-slate-200 print-sheet ${
            mode.type === 'employee_card'
              ? 'w-[794px] min-w-[794px]'
              : 'w-[1122px] min-w-[1122px]'
          }`}
          dir="rtl"
        >
          {renderContent()}
        </div>
      </div>
    </div>
  );
}

function ReportHeader({
  title,
  subtitle,
  printDate,
  emblemFailed,
  onEmblemError,
}: {
  title: string;
  subtitle: string;
  printDate: string;
  emblemFailed: boolean;
  onEmblemError: () => void;
}) {
  return (
    <div className="mb-3.5 overflow-hidden rounded-lg border border-slate-300">
      <div className="h-2 bg-[#0E2439]" />
      <div className="h-0.5 bg-[#C29A45]" />
      <div className="flex items-center justify-between gap-4 bg-[#F4F7FB] px-4 py-3">
        <div className="flex items-center gap-3 shrink-0">
          {!emblemFailed ? (
            <img
              src={MINISTRY_LOGO_URL}
              alt="شعار وزارة الإعلام"
              referrerPolicy="no-referrer"
              onError={onEmblemError}
              className="w-14 h-14 rounded-full object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#0E2439] text-[#D4B97A] flex items-center justify-center font-bold text-lg">
              إ
            </div>
          )}
          <div className="leading-snug">
            <p className="text-sm font-bold text-[#0E2439] whitespace-nowrap">وزارة الإعلام</p>
            <p className="text-xs font-semibold text-[#0E5690] whitespace-nowrap">إدارة الخدمات العامة</p>
            <p className="text-[11px] font-medium text-slate-600 whitespace-nowrap">برنامج شئون الموظفين</p>
          </div>
        </div>

        <div className="text-center flex-1 px-4">
          <h2 className="text-lg font-bold text-[#0E2439] leading-tight whitespace-nowrap">
            {title}
          </h2>
          <p className="text-[11px] font-medium text-slate-600 mt-1 border-t border-[#C29A45]/50 pt-1 inline-block px-3">
            {subtitle}
          </p>
        </div>

        <div className="bg-white border border-slate-300 border-t-2 border-t-[#0E5690] rounded px-3 py-1.5 text-center shrink-0 leading-snug">
          <p className="text-[10px] text-slate-500 whitespace-nowrap">تاريخ الطباعة</p>
          <p className="text-xs font-bold text-[#0E2439] mt-0.5 whitespace-nowrap">{printDate}</p>
        </div>
      </div>
    </div>
  );
}

type SummaryTone = 'navy' | 'emerald' | 'amber' | 'blue' | 'gold' | 'purple' | 'rose';

const SUMMARY_TONE_CLASSES: Record<SummaryTone, { box: string; value: string }> = {
  navy: {
    box: 'bg-[#EEF3F8] border-slate-300 border-t-[3px] border-t-[#0E2439]',
    value: 'text-[#0E2439]',
  },
  emerald: {
    box: 'bg-[#EAF8F1] border-emerald-200 border-t-[3px] border-t-emerald-600',
    value: 'text-emerald-800',
  },
  amber: {
    box: 'bg-[#FEF6E6] border-amber-200 border-t-[3px] border-t-amber-500',
    value: 'text-amber-800',
  },
  blue: {
    box: 'bg-[#E9F3FC] border-sky-200 border-t-[3px] border-t-[#0E5690]',
    value: 'text-[#0E5690]',
  },
  gold: {
    box: 'bg-[#FBF6EA] border-[#DECBA6] border-t-[3px] border-t-[#B89242]',
    value: 'text-[#7C5A16]',
  },
  purple: {
    box: 'bg-[#F4EFFB] border-purple-200 border-t-[3px] border-t-purple-600',
    value: 'text-purple-800',
  },
  rose: {
    box: 'bg-[#FFF1F2] border-rose-200 border-t-[3px] border-t-rose-600',
    value: 'text-rose-800',
  },
};

function SummaryCell({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: SummaryTone;
}) {
  const styles = SUMMARY_TONE_CLASSES[tone];
  return (
    <div className={`border rounded-md px-2 py-2 ${styles.box}`}>
      <div className="text-[10.5px] font-semibold text-slate-600 whitespace-nowrap">{label}</div>
      <div className={`text-base font-bold tabular-nums leading-tight mt-0.5 ${styles.value}`}>
        {value}
      </div>
    </div>
  );
}

function ReportSignatures() {
  return (
    <div data-pdf-block="true" className="mt-5 pt-3">
      <div className="grid grid-cols-3 gap-8 text-center text-[11px] text-slate-700 bg-[#F8FAFC] border border-slate-300 rounded-lg px-6 py-4">
        <div>
          <p className="font-bold text-[#0E2439] mb-9">رئيس القسم</p>
          <div className="border-t border-slate-400 mx-4" />
        </div>
        <div>
          <p className="font-bold text-[#0E2439] mb-9">المراقب</p>
          <div className="border-t border-slate-400 mx-4" />
        </div>
        <div>
          <p className="font-bold text-[#0E2439] mb-9">مدير إدارة الخدمات العامة</p>
          <div className="border-t border-slate-400 mx-4" />
        </div>
      </div>

      <div className="mt-3 pt-2 border-t-2 border-[#0E2439] text-center text-[10px] text-[#0E2439] font-bold">
        <span dir="ltr">© GHASSAN ALESSA</span>
      </div>
    </div>
  );
}
