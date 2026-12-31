import React, { useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  CalendarPlus,
  Check,
  Copy,
  MessageCircle,
  Pencil,
  PhoneCall,
  Printer,
  RotateCcw,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react';
import {
  Employee,
  EMPLOYMENT_STATUS_LABELS,
  getLeaveTypeDisplay,
  isSeparationLeaveType,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LeaveRecord,
} from '../types/hr';
import { formatArabicDate, formatServiceDuration } from '../lib/validation';
import { getAlertForLeave } from '../lib/leaveAlerts';
import { getServiceBreakdown } from '../lib/serviceMilestones';

interface EmployeeDetailDrawerProps {
  employee: Employee | null;
  leaves: LeaveRecord[];
  separationRecord?: LeaveRecord | null;
  onClose: () => void;
  onEdit: (employee: Employee) => void;
  onToggleStatus: (employee: Employee) => void;
  onDelete: (employee: Employee) => void;
  onAddLeave: (employeeId: string) => void;
  onArchiveEmployee?: (employeeId: string) => void;
  onEditSeparation?: (separationLeave: LeaveRecord) => void;
  onReinstateEmployee?: (separationLeave: LeaveRecord) => void;
  onPrintCard: (employee: Employee) => void;
  onNotify?: (msg: string) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

function formatWhatsAppUrl(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  const intl = digits.length === 8 ? `965${digits}` : digits;
  return `https://wa.me/${intl}`;
}

export function EmployeeDetailDrawer({
  employee,
  leaves,
  separationRecord,
  onClose,
  onEdit,
  onToggleStatus,
  onDelete,
  onAddLeave,
  onArchiveEmployee,
  onEditSeparation,
  onReinstateEmployee,
  onPrintCard,
  onNotify,
  canEdit = true,
  canDelete = true,
}: EmployeeDetailDrawerProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!employee) return null;

  const employeeLeaves = leaves
    .filter((l) => l.employeeId === employee.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  const totalLeaveDays = employeeLeaves
    .filter((l) => l.status !== 'cancelled' && l.leaveType !== 'permission')
    .reduce((acc, l) => acc + l.daysCount, 0);

  const handleCopy = async (val: string, label: string, field: string) => {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      onNotify?.(`تم نسخ ${label}: ${val}`);
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
    } catch {
      onNotify?.('تعذر النسخ التلقائي.');
    }
  };

  const whatsappUrl = formatWhatsAppUrl(employee.phone || '');
  const telDigits = (employee.phone || '').replace(/[^\d+]/g, '');
  const serviceInfo = getServiceBreakdown(employee.hireDate);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-xl bg-white h-full border-r border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 bg-[#F9FAFB]">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 mb-1">
              {employee.department || '—'}
              {employee.fileNumber ? (
                <>
                  {' '}
                  · رقم الملف{' '}
                  <span className="font-mono tabular-nums text-[#0E5690] font-semibold">
                    {employee.fileNumber}
                  </span>
                </>
              ) : null}{' '}
              · هوية العمل{' '}
              <span className="font-mono tabular-nums text-slate-700">
                {employee.workId || '—'}
              </span>
            </p>
            <h2 className="text-xl font-bold text-[#0E2439] truncate">
              {employee.fullName || 'بدون اسم'}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">{employee.jobTitle || '—'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Actions toolbar */}
        <div className="px-6 py-3 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white">
          {separationRecord ? (
            canEdit && onReinstateEmployee && (
              <button
                type="button"
                onClick={() => onReinstateEmployee(separationRecord)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة للخدمة
              </button>
            )
          ) : canEdit ? (
            <>
              <button
                type="button"
                onClick={() => onAddLeave(employee.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                تسجيل إجازة
              </button>
              <button
                type="button"
                onClick={() => onToggleStatus(employee)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                  employee.employmentStatus === 'active'
                    ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {employee.employmentStatus === 'active' ? 'تحويل لإجازة' : 'مباشرة العمل'}
              </button>
              {onArchiveEmployee && (
                <button
                  type="button"
                  onClick={() => onArchiveEmployee(employee.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 whitespace-nowrap"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  إنهاء خدمة / أرشيف
                </button>
              )}
            </>
          ) : null}
          <button
            type="button"
            onClick={() => onPrintCard(employee)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            طباعة البطاقة
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => onEdit(employee)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              تعديل
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(employee)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg mr-auto whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              حذف
            </button>
          )}
        </div>

        {separationRecord && (
          <div className="mx-6 mt-4 flex items-start justify-between gap-3 bg-amber-50 border border-amber-300 rounded-lg px-4 py-3 text-xs text-amber-900">
            <div className="flex items-start gap-2.5 min-w-0">
              <Archive className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  مؤرشف — {LEAVE_TYPE_LABELS[separationRecord.leaveType]}
                  {separationRecord.startDate ? ` بتاريخ ${formatArabicDate(separationRecord.startDate)}` : ''}
                </p>
                {(separationRecord.decisionNumber || separationRecord.decisionDate) && (
                  <p>
                    القرار الإداري: {separationRecord.decisionNumber || '—'}
                    {separationRecord.decisionDate
                      ? ` بتاريخ ${formatArabicDate(separationRecord.decisionDate)}`
                      : ''}
                  </p>
                )}
                {separationRecord.reason && <p>{separationRecord.reason}</p>}
              </div>
            </div>
            {canEdit && onEditSeparation && (
              <button
                type="button"
                onClick={() => onEditSeparation(separationRecord)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap"
              >
                <Pencil className="w-3 h-3" />
                تعديل الحالة
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Core details grid */}
          <section>
            <h3 className="text-xs font-bold text-slate-500 mb-3">البيانات الأساسية والوظيفية</h3>
            <dl className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
              <DetailRow label="الحالة الوظيفية">
                <span
                  className={`font-semibold ${
                    employee.employmentStatus === 'active'
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {EMPLOYMENT_STATUS_LABELS[employee.employmentStatus]}
                </span>
              </DetailRow>
              <DetailRow label="الدرجة">
                <span>{employee.grade || '—'}</span>
              </DetailRow>
              <DetailRow label="الجنسية">
                <span>{employee.nationality || '—'}</span>
              </DetailRow>
              <DetailRow label="رقم ملف الموظف" mono>
                <div className="inline-flex items-center gap-2">
                  <span className="font-semibold text-[#0E5690]">{employee.fileNumber || '—'}</span>
                  {employee.fileNumber && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(employee.fileNumber || '', 'رقم ملف الموظف', 'fileNumber')
                      }
                      aria-label="نسخ رقم ملف الموظف"
                      className="text-slate-400 hover:text-[#0E2439]"
                    >
                      {copiedField === 'fileNumber' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </DetailRow>
              <DetailRow label="هوية العمل" mono>
                <div className="inline-flex items-center gap-2">
                  <span>{employee.workId || '—'}</span>
                  {employee.workId && (
                    <button
                      type="button"
                      onClick={() => handleCopy(employee.workId, 'هوية العمل', 'workId')}
                      aria-label="نسخ هوية العمل"
                      className="text-slate-400 hover:text-[#0E2439]"
                    >
                      {copiedField === 'workId' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </DetailRow>
              <DetailRow label="الرقم المدني" mono>
                <div className="inline-flex items-center gap-2">
                  <span>{employee.civilId || '—'}</span>
                  {employee.civilId && (
                    <button
                      type="button"
                      onClick={() => handleCopy(employee.civilId, 'الرقم المدني', 'civilId')}
                      aria-label="نسخ الرقم المدني"
                      className="text-slate-400 hover:text-[#0E2439]"
                    >
                      {copiedField === 'civilId' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </DetailRow>
              <DetailRow label="رقم الهاتف" mono>
                <div className="inline-flex items-center gap-2 flex-wrap justify-end">
                  <span>{employee.phone || '—'}</span>
                  {employee.phone && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopy(employee.phone, 'رقم الهاتف', 'phone')}
                        aria-label="نسخ الهاتف"
                        className="text-slate-400 hover:text-[#0E2439]"
                      >
                        {copiedField === 'phone' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {telDigits && (
                        <a
                          href={`tel:${telDigits}`}
                          title="اتصال هاتفي"
                          aria-label="اتصال هاتفي"
                          className="p-1 text-[#0E5690] bg-sky-50 hover:bg-sky-100 rounded"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="مراسلة واتساب"
                          aria-label="مراسلة واتساب"
                          className="p-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </>
                  )}
                </div>
              </DetailRow>
              <DetailRow label="تاريخ التعيين" mono>
                {formatArabicDate(employee.hireDate)}
              </DetailRow>
              <DetailRow label="مدة الخدمة">
                <div className="space-y-1">
                  <span className="font-semibold text-[#0E2439]">
                    {formatServiceDuration(employee.hireDate)}
                  </span>
                  {serviceInfo && (
                    <p className="text-[11px] text-slate-500">
                      {serviceInfo.isApproachingRetirement
                        ? 'ملاحظة: تجاوز 29 سنة خدمة — قرب سن التقاعد'
                        : serviceInfo.isLongService
                          ? 'ملاحظة: خدمة طويلة (25 سنة فأكثر)'
                          : `إتمام السنة ${serviceInfo.nextServiceYear} بتاريخ ${formatArabicDate(serviceInfo.nextAnniversaryDate)} (بعد ${serviceInfo.daysUntilAnniversary} يوماً)`}
                    </p>
                  )}
                </div>
              </DetailRow>
              <DetailRow label="بدل نوبة">
                <span className={employee.shiftAllowance ? 'text-[#0E2439] font-semibold' : 'text-slate-400'}>
                  {employee.shiftAllowance ? 'نعم — مستحق' : 'لا'}
                </span>
              </DetailRow>
              <DetailRow label="بدل موقع">
                <span className={employee.siteAllowance ? 'text-[#0E2439] font-semibold' : 'text-slate-400'}>
                  {employee.siteAllowance ? 'نعم — مستحق' : 'لا'}
                </span>
              </DetailRow>
              {employee.notes && (
                <DetailRow label="ملاحظات">
                  <span className="text-slate-700 leading-relaxed">{employee.notes}</span>
                </DetailRow>
              )}
            </dl>
          </section>

          {/* Leave history */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-500">
                سجل الإجازات والاستئذانات ({employeeLeaves.length})
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                إجمالي الأيام: <strong className="text-[#0E2439]">{totalLeaveDays}</strong>
              </span>
            </div>

            {employeeLeaves.length === 0 ? (
              <div className="border border-dashed border-slate-200 rounded-lg p-6 text-center">
                <p className="text-sm text-slate-500">لا توجد إجازات أو استئذانات مسجلة لهذا الموظف.</p>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {employeeLeaves.map((lv, idx) => {
                  const alert = getAlertForLeave(lv);
                  return (
                    <div key={lv.id} className="p-4 flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="text-xs font-mono tabular-nums text-slate-400">
                            {idx + 1}.
                          </span>
                          <span className="font-bold text-[#0E2439]">
                            {getLeaveTypeDisplay(lv)}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              lv.status === 'active'
                                ? 'text-amber-700'
                                : lv.status === 'completed'
                                  ? 'text-slate-600'
                                  : 'text-red-700'
                            }`}
                          >
                            {LEAVE_STATUS_LABELS[lv.status]}
                          </span>
                          {alert && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span
                                className={`text-xs font-bold ${
                                  alert.severity === 'overdue' ? 'text-red-700' : 'text-amber-700'
                                }`}
                              >
                                {alert.label}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums" dir="ltr">
                          {lv.leaveType === 'permission'
                            ? `${formatArabicDate(lv.startDate)}${lv.permissionTime ? `  (${lv.permissionTime})` : ''}`
                            : isSeparationLeaveType(lv.leaveType)
                              ? formatArabicDate(lv.startDate)
                              : `${formatArabicDate(lv.startDate)} → ${formatArabicDate(lv.endDate)}`}
                        </p>
                        {(lv.decisionNumber || lv.decisionDate || lv.reason) && (
                          <p className="text-xs text-slate-500 mt-1">
                            {lv.decisionNumber && `قرار: ${lv.decisionNumber}`}
                            {lv.decisionDate && ` (${formatArabicDate(lv.decisionDate)})`}
                            {(lv.decisionNumber || lv.decisionDate) && lv.reason && ' · '}
                            {lv.reason}
                          </p>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                        {lv.leaveType === 'permission'
                          ? 'استئذان'
                          : isSeparationLeaveType(lv.leaveType)
                            ? '—'
                            : `${lv.daysCount} يوم`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  mono,
  children,
}: {
  label: string;
  mono?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
      <dt className="text-slate-500 font-medium">{label}</dt>
      <dd
        className={`col-span-2 text-[#102030] ${mono ? 'font-mono tabular-nums text-left' : ''}`}
        dir={mono ? 'ltr' : 'rtl'}
      >
        {children}
      </dd>
    </div>
  );
}
