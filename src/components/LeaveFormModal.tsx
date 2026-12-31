import React, { useEffect, useState } from 'react';
import { AlertTriangle, Archive, X } from 'lucide-react';
import {
  Employee,
  FIELD_LIMITS,
  isSeparationLeaveType,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LEAVE_TYPE_ORDER,
  LeaveInput,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
} from '../types/hr';
import {
  calculateInclusiveDays,
  checkDuplicateLeave,
  getTodayIso,
  validateLeaveInput,
} from '../lib/validation';
import { handleEnterMovesNextField } from '../lib/leaveAlerts';

export interface LeavePreset {
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason?: string;
}

interface LeaveFormModalProps {
  open: boolean;
  employees: Employee[];
  existingLeaves: LeaveRecord[];
  existingCustomTypes: string[];
  editingLeave: LeaveRecord | null;
  preselectedEmployeeId: string | null;
  initialPreset?: LeavePreset | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: LeaveInput, employee: Employee | undefined) => Promise<void>;
}

export function LeaveFormModal({
  open,
  employees,
  existingLeaves,
  existingCustomTypes,
  editingLeave,
  preselectedEmployeeId,
  initialPreset,
  saving,
  onClose,
  onSubmit,
}: LeaveFormModalProps) {
  const [employeeId, setEmployeeId] = useState('');
  const [leaveType, setLeaveType] = useState<LeaveType>('annual');
  const [customLeaveType, setCustomLeaveType] = useState('');
  const [startDate, setStartDate] = useState(getTodayIso());
  const [endDate, setEndDate] = useState(getTodayIso());
  const [permissionTime, setPermissionTime] = useState('');
  const [decisionNumber, setDecisionNumber] = useState('');
  const [decisionDate, setDecisionDate] = useState('');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<LeaveStatus>('active');
  const [syncEmployeeStatus, setSyncEmployeeStatus] = useState(true);
  const [empSearch, setEmpSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEmpSearch('');
    if (editingLeave) {
      setEmployeeId(editingLeave.employeeId);
      setLeaveType(editingLeave.leaveType);
      setCustomLeaveType(editingLeave.customLeaveType || '');
      setStartDate(editingLeave.startDate);
      setEndDate(editingLeave.endDate);
      setPermissionTime(editingLeave.permissionTime || '');
      setDecisionNumber(editingLeave.decisionNumber || '');
      setDecisionDate(editingLeave.decisionDate || '');
      setReason(editingLeave.reason || '');
      setStatus(editingLeave.status);
      setSyncEmployeeStatus(false);
    } else if (initialPreset) {
      setEmployeeId(initialPreset.employeeId);
      setLeaveType(initialPreset.leaveType);
      setCustomLeaveType('');
      setStartDate(initialPreset.startDate);
      setEndDate(initialPreset.endDate);
      setPermissionTime('09:00 - 11:00');
      setDecisionNumber('');
      setDecisionDate('');
      setReason(initialPreset.reason || '');
      setStatus('active');
      setSyncEmployeeStatus(true);
    } else {
      const today = getTodayIso();
      setEmployeeId(preselectedEmployeeId || employees[0]?.id || '');
      setLeaveType('annual');
      setCustomLeaveType('');
      setStartDate(today);
      setEndDate(today);
      setPermissionTime('09:00 - 11:00');
      setDecisionNumber('');
      setDecisionDate('');
      setReason('');
      setStatus('active');
      setSyncEmployeeStatus(true);
    }
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [open, editingLeave, preselectedEmployeeId, initialPreset, employees]);

  useEffect(() => {
    setError(null);
  }, [employeeId, leaveType, customLeaveType, startDate, endDate, permissionTime, status]);

  if (!open) return null;

  const filteredEmployeesForSelect = empSearch.trim()
    ? employees.filter((emp) => {
        const q = empSearch.trim().toLowerCase();
        return (
          emp.fullName.toLowerCase().includes(q) ||
          emp.workId.toLowerCase().includes(q) ||
          emp.civilId.toLowerCase().includes(q) ||
          emp.department.toLowerCase().includes(q) ||
          emp.id === employeeId
        );
      })
    : employees;

  const isPermission = leaveType === 'permission';
  const isCustom = leaveType === 'custom';
  const isSeparation = isSeparationLeaveType(leaveType);
  const isSingleDate = isPermission || isSeparation;
  const effectiveEndDate = isSingleDate ? startDate : endDate;
  const daysCount = isSingleDate ? 0 : calculateInclusiveDays(startDate, endDate);
  const selectedEmployee = employees.find((e) => e.id === employeeId);
  const startDateLabel = isPermission
    ? 'تاريخ الاستئذان'
    : leaveType === 'resignation'
      ? 'تاريخ الاستقالة'
      : leaveType === 'retirement'
        ? 'تاريخ التقاعد'
        : leaveType === 'termination'
          ? 'تاريخ إنهاء الخدمات'
          : 'تاريخ البداية';

  const duplicateCheck = checkDuplicateLeave(
    {
      employeeId,
      leaveType,
      customLeaveType,
      startDate,
      endDate: effectiveEndDate,
      permissionTime,
      status,
    },
    existingLeaves,
    editingLeave?.id,
  );

  const handleSaveClick = async () => {
    const input: LeaveInput = {
      employeeId,
      leaveType,
      customLeaveType,
      startDate,
      endDate: effectiveEndDate,
      daysCount,
      permissionTime,
      decisionNumber,
      decisionDate,
      reason,
      status,
      syncEmployeeStatus: isPermission || isSeparation ? false : syncEmployeeStatus,
    };
    const err = validateLeaveInput(input);
    if (err) {
      setError(err);
      bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (duplicateCheck.blockingMessage) {
      setError(duplicateCheck.blockingMessage);
      bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setError(null);
    await onSubmit(input, selectedEmployee);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 no-print"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-[#F9FAFB]">
          <div className="min-w-0">
            <h2 id="leave-modal-title" className="text-base sm:text-lg font-bold text-[#0E2439]">
              {editingLeave ? 'تعديل سجل الإجازة / الحالة' : 'تسجيل إجازة أو حالة إدارية جديدة'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="إغلاق"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={handleEnterMovesNextField}
          noValidate
          className="flex flex-col flex-1 min-h-0"
        >
          <div ref={bodyRef} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 sm:space-y-5">
            {error && (
              <div className="flex items-start gap-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {!error && duplicateCheck.blockingMessage && (
              <div className="flex items-start gap-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{duplicateCheck.blockingMessage}</span>
              </div>
            )}
            {!error && !duplicateCheck.blockingMessage && duplicateCheck.warningMessage && (
              <div className="flex items-start gap-2.5 text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{duplicateCheck.warningMessage}</span>
              </div>
            )}

            {/* Employee selector with fast inline search */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                الموظف
              </label>
              {!editingLeave && employees.length > 5 && (
                <input
                  type="text"
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="بحث سريع لاختيار الموظف (الاسم، هوية العمل، المدني)..."
                  className="w-full px-3 py-2 mb-2 text-xs border border-slate-200 rounded-lg bg-[#F9FAFB] focus:bg-white focus:outline-none focus:border-[#0E2439]"
                />
              )}
              <select
                disabled={Boolean(editingLeave)}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0E2439] disabled:bg-slate-100 disabled:text-slate-600"
              >
                <option value="">— بدون تحديد موظف —</option>
                {filteredEmployeesForSelect.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName || 'بدون اسم'}
                    {emp.workId ? ` — (${emp.workId})` : ''}
                    {emp.department ? ` · ${emp.department}` : ''}
                  </option>
                ))}
              </select>
            </div>

          {/* Leave type selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              نوع الإجازة / الحالة
            </label>
            <div className="flex flex-wrap gap-2">
              {LEAVE_TYPE_ORDER.map((type) => {
                const active = leaveType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setLeaveType(type)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0E2439] border-[#0E2439] text-white'
                        : type === 'custom'
                          ? 'bg-[#F5EFE4]/70 border-[#DECBA6] text-[#0E2439] hover:bg-[#F5EFE4]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {type === 'custom' ? '+ نوع آخر (مخصص)' : LEAVE_TYPE_LABELS[type]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom leave name input */}
          {isCustom && (
            <div className="bg-[#F5EFE4]/50 border border-[#DECBA6] rounded-lg p-3.5">
              <label className="block text-xs font-bold text-[#0E2439] mb-1.5">
                اكتب اسم نوع الإجازة / الحالة المخصصة
              </label>
              <input
                type="text"
                list="custom-leave-types-list"
                maxLength={FIELD_LIMITS.customLeaveType.max}
                value={customLeaveType}
                onChange={(e) => setCustomLeaveType(e.target.value)}
                placeholder="مثال: إجازة وضع، مرافقة مريض، ندب خارجي..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#C9B387] rounded-lg bg-white focus:outline-none focus:border-[#0E2439]"
              />
              <datalist id="custom-leave-types-list">
                {existingCustomTypes.map((ct) => (
                  <option key={ct} value={ct} />
                ))}
              </datalist>
            </div>
          )}

          {/* Dates */}
          <div className={`grid grid-cols-1 gap-4 ${isSeparation ? '' : 'sm:grid-cols-2'}`}>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {startDateLabel}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (isSingleDate || (val && endDate && val > endDate)) {
                    setEndDate(val);
                  }
                }}
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border rounded-lg focus:outline-none ${
                  duplicateCheck.hasExactDuplicate
                    ? 'border-red-400 bg-red-50/40 focus:border-red-600'
                    : duplicateCheck.hasDateConflict
                      ? 'border-amber-400 bg-amber-50/40 focus:border-amber-600'
                      : 'border-slate-200 focus:border-[#0E2439]'
                }`}
              />
            </div>

            {isPermission ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الفترة الزمنية للاستئذان
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={FIELD_LIMITS.permissionTime.max}
                  value={permissionTime}
                  onChange={(e) => setPermissionTime(e.target.value)}
                  placeholder="09:00 - 11:00"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
                />
              </div>
            ) : !isSeparation ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  تاريخ النهاية
                </label>
                <input
                  type="date"
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border rounded-lg focus:outline-none ${
                    duplicateCheck.hasExactDuplicate
                      ? 'border-red-400 bg-red-50/40 focus:border-red-600'
                      : duplicateCheck.hasDateConflict
                        ? 'border-amber-400 bg-amber-50/40 focus:border-amber-600'
                        : 'border-slate-200 focus:border-[#0E2439]'
                  }`}
                />
              </div>
            ) : null}
          </div>

          {duplicateCheck.hasDateConflict && (
            <p
              className={`text-xs font-semibold -mt-2 ${
                duplicateCheck.hasExactDuplicate ? 'text-red-700' : 'text-amber-700'
              }`}
            >
              {duplicateCheck.hasExactDuplicate
                ? 'التاريخ والإجراء مدخلان مسبقاً — يرجى تعديل التاريخ أو نوع الإجراء'
                : 'هذا التاريخ يتطابق أو يتداخل مع سجل مدخل مسبقاً لنفس الموظف'}
            </p>
          )}

          {!isSingleDate && (
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#F6F7F9] border border-slate-200 rounded-lg text-sm">
              <span className="text-slate-600">المدة المحسوبة تلقائياً (شاملة يومي البداية والنهاية)</span>
              <span className="font-bold text-[#0E2439] tabular-nums">{daysCount} يوم</span>
            </div>
          )}

          {/* Decision number, decision date & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                رقم القرار / الكتاب (اختياري)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.decisionNumber.max}
                value={decisionNumber}
                onChange={(e) => setDecisionNumber(e.target.value)}
                placeholder="مثال: 2026/418"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                تاريخ القرار (اختياري)
              </label>
              <input
                type="date"
                value={decisionDate}
                onChange={(e) => setDecisionDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                حالة الطلب
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LeaveStatus)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0E2439]"
              >
                {(['active', 'completed', 'cancelled'] as LeaveStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {LEAVE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              السبب / الملاحظات (اختياري)
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.reason.max}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="تفاصيل إضافية حول الإجازة أو القرار..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] resize-none"
            />
          </div>

          {selectedEmployee && isSeparation && status !== 'cancelled' && (
            <div className="flex items-start gap-3 px-4 py-3 bg-[#FFF7ED] border border-amber-300 rounded-lg text-xs text-amber-900 leading-relaxed">
              <Archive className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                عند الحفظ، سيتم <strong>ترحيل الموظف تلقائياً</strong> من «بيانات الموظفين» إلى
                قسم <strong>«أرشيف المنتهية خدماتهم»</strong> مع الاحتفاظ بكامل بياناته وسجلاته
                وإمكانية إعادته للخدمة لاحقاً.
              </span>
            </div>
          )}

          {selectedEmployee && !isPermission && !isSeparation && status === 'active' && (
            <label className="flex items-center gap-3 px-4 py-3 bg-[#F5EFE4]/60 border border-[#E6D5B3] rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={syncEmployeeStatus}
                onChange={(e) => setSyncEmployeeStatus(e.target.checked)}
                className="w-4 h-4 accent-[#0E2439]"
              />
              <span className="text-sm text-[#0E2439]">
                تحديث الحالة الوظيفية للموظف تلقائياً إلى <strong>«في إجازة»</strong>
              </span>
            </label>
          )}
          </div>

          <div className="shrink-0 flex items-center justify-end gap-3 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-[#F9FAFB]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="button"
              data-save-button="true"
              onClick={handleSaveClick}
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7B3B] disabled:opacity-60"
            >
              {saving ? 'جارٍ الحفظ...' : editingLeave ? 'حفظ التعديلات' : 'اعتماد وحفظ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
