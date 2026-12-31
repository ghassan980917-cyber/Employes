import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import {
  DEFAULT_DEPARTMENTS,
  Employee,
  EmployeeInput,
  EmploymentStatus,
  FIELD_LIMITS,
} from '../types/hr';
import {
  checkDuplicateEmployee,
  getTodayIso,
  validateEmployeeInput,
} from '../lib/validation';
import { handleEnterMovesNextField } from '../lib/leaveAlerts';

interface EmployeeFormModalProps {
  open: boolean;
  editingEmployee: Employee | null;
  existingEmployees: Employee[];
  departments: string[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: EmployeeInput) => Promise<void>;
}

const EMPTY_FORM: EmployeeInput = {
  fullName: '',
  workId: '',
  fileNumber: '',
  civilId: '',
  jobTitle: '',
  nationality: '',
  grade: '',
  hireDate: getTodayIso(),
  phone: '',
  department: '',
  employmentStatus: 'active',
  shiftAllowance: false,
  siteAllowance: false,
  notes: '',
};

export function EmployeeFormModal({
  open,
  editingEmployee,
  existingEmployees,
  departments,
  saving,
  onClose,
  onSubmit,
}: EmployeeFormModalProps) {
  const [form, setForm] = useState<EmployeeInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingEmployee) {
      setForm({
        fullName: editingEmployee.fullName,
        workId: editingEmployee.workId,
        fileNumber: editingEmployee.fileNumber || '',
        civilId: editingEmployee.civilId,
        jobTitle: editingEmployee.jobTitle,
        nationality: editingEmployee.nationality || '',
        grade: editingEmployee.grade || '',
        hireDate: editingEmployee.hireDate,
        phone: editingEmployee.phone,
        department: editingEmployee.department,
        employmentStatus: editingEmployee.employmentStatus,
        shiftAllowance: editingEmployee.shiftAllowance,
        siteAllowance: editingEmployee.siteAllowance,
        notes: editingEmployee.notes || '',
      });
    } else {
      setForm({ ...EMPTY_FORM, hireDate: getTodayIso() });
    }
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [open, editingEmployee]);

  const duplicateCheck = useMemo(
    () => checkDuplicateEmployee(form, existingEmployees, editingEmployee?.id),
    [form, existingEmployees, editingEmployee?.id],
  );

  if (!open) return null;

  const allDepartments = Array.from(
    new Set([...DEFAULT_DEPARTMENTS, ...departments].filter((d) => d && d.trim())),
  ).sort();

  const handleSaveClick = async () => {
    const validationErr = validateEmployeeInput(form);
    if (validationErr) {
      setError(validationErr);
      bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (duplicateCheck.blockingMessage) {
      setError(duplicateCheck.blockingMessage);
      bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setError(null);
    await onSubmit(form);
  };

  const update = <K extends keyof EmployeeInput>(key: K, value: EmployeeInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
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
      aria-labelledby="emp-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-[#F9FAFB]">
          <div className="min-w-0">
            <h2 id="emp-modal-title" className="text-base sm:text-lg font-bold text-[#0E2439]">
              {editingEmployee ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
              إدارة الخدمات العامة
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="إغلاق"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors shrink-0"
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
              <div
                role="alert"
                className="flex items-start gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!error && duplicateCheck.blockingMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{duplicateCheck.blockingMessage}</span>
              </div>
            )}

            {!duplicateCheck.blockingMessage && duplicateCheck.warningMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{duplicateCheck.warningMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  اسم الموظف
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.fullName.max}
                  value={form.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  placeholder="مثال: عبدالله محمد العتيبي"
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none bg-white ${
                    duplicateCheck.hasNameMatch
                      ? 'border-amber-400 focus:border-amber-600'
                      : 'border-slate-200 focus:border-[#0E2439]'
                  }`}
                />
              </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  رقم ملف الموظف
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={FIELD_LIMITS.fileNumber.max}
                  value={form.fileNumber}
                  onChange={(e) => update('fileNumber', e.target.value)}
                  placeholder="مثال: 4521"
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border rounded-lg focus:outline-none bg-white ${
                    duplicateCheck.hasFileNumberDuplicate
                      ? 'border-amber-400 bg-amber-50/40 focus:border-amber-600'
                      : 'border-slate-200 focus:border-[#0E2439]'
                  }`}
                />
                {duplicateCheck.hasFileNumberDuplicate && (
                  <p className="text-[11px] font-medium text-amber-700 mt-1">
                    رقم الملف مسجل لموظف آخر
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  هوية العمل
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={FIELD_LIMITS.workId.max}
                  value={form.workId}
                  onChange={(e) => update('workId', e.target.value)}
                  placeholder="MOI-1042"
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border rounded-lg focus:outline-none bg-white ${
                    duplicateCheck.hasWorkIdDuplicate
                      ? 'border-red-400 bg-red-50/40 focus:border-red-600'
                      : 'border-slate-200 focus:border-[#0E2439]'
                  }`}
                />
                {duplicateCheck.hasWorkIdDuplicate && (
                  <p className="text-[11px] font-medium text-red-600 mt-1">
                    رقم هوية العمل موجود مسبقاً
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  الرقم المدني
                </label>
                <input
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={FIELD_LIMITS.civilId.max}
                  value={form.civilId}
                  onChange={(e) => update('civilId', e.target.value.replace(/\D/g, ''))}
                  placeholder="286041201945"
                  className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border rounded-lg focus:outline-none bg-white ${
                    duplicateCheck.hasCivilIdDuplicate
                      ? 'border-red-400 bg-red-50/40 focus:border-red-600'
                      : 'border-slate-200 focus:border-[#0E2439]'
                  }`}
                />
                {duplicateCheck.hasCivilIdDuplicate && (
                  <p className="text-[11px] font-medium text-red-600 mt-1">
                    الرقم المدني مسجل مسبقاً
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                الوظيفة / المسمى الوظيفي
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.jobTitle.max}
                value={form.jobTitle}
                onChange={(e) => update('jobTitle', e.target.value)}
                placeholder="مثال: مشرف صيانة"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                قسم العمل
              </label>
              <input
                type="text"
                list="departments-list"
                maxLength={FIELD_LIMITS.department.max}
                value={form.department}
                onChange={(e) => update('department', e.target.value)}
                placeholder="اختر أو اكتب القسم"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white"
              />
              <datalist id="departments-list">
                {allDepartments.map((dept) => (
                  <option key={dept} value={dept} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                الجنسية
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.nationality.max}
                value={form.nationality}
                onChange={(e) => update('nationality', e.target.value)}
                placeholder="مثال: كويتي"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                الدرجة
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.grade.max}
                value={form.grade}
                onChange={(e) => update('grade', e.target.value)}
                placeholder="مثال: الرابعة / الخامسة"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                تاريخ التعيين
              </label>
              <input
                type="date"
                value={form.hireDate}
                onChange={(e) => update('hireDate', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                رقم الهاتف
              </label>
              <input
                type="tel"
                dir="ltr"
                maxLength={FIELD_LIMITS.phone.max}
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="99812430"
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white"
              />
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                الحالة الوظيفية
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { value: 'active', label: 'على رأس عمله', desc: 'مباشر للعمل حالياً' },
                    { value: 'on_leave', label: 'في إجازة', desc: 'خارج العمل بإجازة معتمدة' },
                  ] as { value: EmploymentStatus; label: string; desc: string }[]
                ).map((opt) => {
                  const selected = form.employmentStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => update('employmentStatus', opt.value)}
                      className={`text-right px-4 py-3 rounded-lg border transition-colors ${
                        selected
                          ? opt.value === 'active'
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-amber-700 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div className="text-xs opacity-75 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                البدلات المستحقة
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-center justify-between px-4 py-3 rounded-lg border cursor-pointer transition-colors ${
                    form.shiftAllowance
                      ? 'border-[#0E2439] bg-[#F5EFE4]/60 text-[#0E2439]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">بدل نوبة</div>
                    <div className="text-xs text-slate-500">يعمل بنظام النوبات</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.shiftAllowance}
                    onChange={(e) => update('shiftAllowance', e.target.checked)}
                    className="w-4 h-4 accent-[#0E2439]"
                  />
                </label>

                <label
                  className={`flex items-center justify-between px-4 py-3 rounded-lg border cursor-pointer transition-colors ${
                    form.siteAllowance
                      ? 'border-[#0E2439] bg-[#F5EFE4]/60 text-[#0E2439]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">بدل موقع</div>
                    <div className="text-xs text-slate-500">مستحق لبدل الموقع</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.siteAllowance}
                    onChange={(e) => update('siteAllowance', e.target.checked)}
                    className="w-4 h-4 accent-[#0E2439]"
                  />
                </label>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ملاحظات إدارية (اختياري)
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.notes.max}
                value={form.notes}
                onChange={(e) => update('notes', e.target.value)}
                placeholder="أي ملاحظات تخص ملف الموظف أو البدلات..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-white resize-none"
              />
              </div>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-3 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-[#F9FAFB]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              إلغاء
            </button>
            <button
              type="button"
              data-save-button="true"
              onClick={handleSaveClick}
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7B3B] transition-colors disabled:opacity-60"
            >
              {saving
                ? 'جارٍ الحفظ...'
                : editingEmployee
                  ? 'حفظ التعديلات'
                  : 'إضافة الموظف'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
