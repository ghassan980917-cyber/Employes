import {
  Employee,
  EmployeeInput,
  FIELD_LIMITS,
  FIELD_PATTERNS,
  getLeaveTypeDisplay,
  isSeparationLeaveType,
  LEAVE_STATUS_LABELS,
  LeaveInput,
  LeaveRecord,
} from '../types/hr';

const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateInclusiveDays(startDate: string, endDate: string): number {
  if (!ISO_DATE_PATTERN.test(startDate) || !ISO_DATE_PATTERN.test(endDate)) {
    return 0;
  }
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return 0;
  return Math.round(diffMs / 86400000) + 1;
}

export function formatServiceDuration(hireDate: string): string {
  if (!hireDate || !ISO_DATE_PATTERN.test(hireDate)) return '—';
  const start = new Date(`${hireDate}T00:00:00`);
  const now = new Date();
  if (start > now) return 'لم يباشر بعد';

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years === 0 && months === 0) return 'أقل من شهر';
  if (years === 0) return `${months} ${months === 1 ? 'شهر' : months <= 10 ? 'أشهر' : 'شهراً'}`;
  if (months === 0) return `${years} ${years === 1 ? 'سنة' : years === 2 ? 'سنتان' : years <= 10 ? 'سنوات' : 'سنة'}`;
  return `${years} سنة و ${months} شهر`;
}

export function formatArabicDate(isoDate?: string): string {
  if (!isoDate || !ISO_DATE_PATTERN.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export interface DuplicateEmployeeCheck {
  hasWorkIdDuplicate: boolean;
  hasCivilIdDuplicate: boolean;
  hasFileNumberDuplicate: boolean;
  hasNameMatch: boolean;
  blockingMessage: string | null;
  warningMessage: string | null;
}

function normalizeWhitespace(val: string): string {
  return val.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function checkDuplicateEmployee(
  input: Pick<EmployeeInput, 'fullName' | 'workId' | 'civilId' | 'fileNumber'>,
  existingEmployees: Employee[],
  editingEmployeeId?: string | null,
): DuplicateEmployeeCheck {
  const workId = input.workId.trim();
  const workIdLower = workId.toLowerCase();
  const fileNumber = (input.fileNumber || '').trim();
  const fileNumberLower = fileNumber.toLowerCase();
  const civilId = input.civilId.trim();
  const fullNameNorm = normalizeWhitespace(input.fullName);

  const others = editingEmployeeId
    ? existingEmployees.filter((e) => e.id !== editingEmployeeId)
    : existingEmployees;

  const byWork = workIdLower
    ? others.find((e) => e.workId.trim().toLowerCase() === workIdLower)
    : undefined;
  const byCivil = civilId
    ? others.find((e) => e.civilId.trim() === civilId)
    : undefined;
  const byFileNumber = fileNumberLower
    ? others.find((e) => (e.fileNumber || '').trim().toLowerCase() === fileNumberLower)
    : undefined;
  const byName = fullNameNorm
    ? others.find((e) => normalizeWhitespace(e.fullName) === fullNameNorm)
    : undefined;

  let blockingMessage: string | null = null;
  if (byWork && byCivil) {
    if (byWork.id === byCivil.id) {
      const name = byWork.fullName.trim() || 'بدون اسم';
      blockingMessage = `الملف موجود مسبقاً: رقم هوية العمل (${workId}) والرقم المدني (${civilId}) مسجلان للموظف «${name}».`;
    } else {
      const nameW = byWork.fullName.trim() || 'بدون اسم';
      const nameC = byCivil.fullName.trim() || 'بدون اسم';
      blockingMessage = `رقم هوية العمل (${workId}) مكرر ومسجل للموظف «${nameW}»، والرقم المدني (${civilId}) مكرر ومسجل للموظف «${nameC}».`;
    }
  } else if (byWork) {
    const name = byWork.fullName.trim() || 'بدون اسم';
    blockingMessage = `رقم هوية العمل (${workId}) مكرر ومسجل مسبقاً للموظف «${name}».`;
  } else if (byCivil) {
    const name = byCivil.fullName.trim() || 'بدون اسم';
    blockingMessage = `الرقم المدني (${civilId}) مكرر ومسجل مسبقاً للموظف «${name}».`;
  }

  let warningMessage: string | null = null;
  if (!blockingMessage && byFileNumber) {
    const name = byFileNumber.fullName.trim() || 'بدون اسم';
    warningMessage = `تنبيه: رقم ملف الموظف (${fileNumber}) مسجل مسبقاً للموظف «${name}».`;
  } else if (!blockingMessage && byName) {
    const details: string[] = [];
    if (byName.workId.trim()) details.push(`هوية العمل: ${byName.workId.trim()}`);
    if (byName.civilId.trim()) details.push(`المدني: ${byName.civilId.trim()}`);
    warningMessage = `تنبيه: يوجد ملف موظف موجود مسبقاً بنفس الاسم «${byName.fullName.trim()}»${
      details.length > 0 ? ` (${details.join(' · ')})` : ''
    }.`;
  }

  return {
    hasWorkIdDuplicate: Boolean(byWork),
    hasCivilIdDuplicate: Boolean(byCivil),
    hasFileNumberDuplicate: Boolean(byFileNumber),
    hasNameMatch: Boolean(byName),
    blockingMessage,
    warningMessage,
  };
}

export function validateEmployeeInput(input: EmployeeInput): string | null {
  const fullName = input.fullName.trim();
  const workId = input.workId.trim();
  const fileNumber = (input.fileNumber || '').trim();
  const civilId = input.civilId.trim();
  const jobTitle = input.jobTitle.trim();
  const nationality = (input.nationality || '').trim();
  const grade = (input.grade || '').trim();
  const hireDate = input.hireDate.trim();
  const phone = input.phone.trim();
  const department = input.department.trim();
  const notes = input.notes.trim();

  if (fullName.length > FIELD_LIMITS.fullName.max) {
    return 'اسم الموظف يجب ألا يتجاوز 120 حرفاً.';
  }
  if (workId.length > FIELD_LIMITS.workId.max) {
    return 'رقم هوية العمل يجب ألا يتجاوز 40 حرفاً.';
  }
  if (fileNumber.length > FIELD_LIMITS.fileNumber.max) {
    return 'رقم ملف الموظف يجب ألا يتجاوز 40 حرفاً.';
  }
  if (civilId && (civilId.length > FIELD_LIMITS.civilId.max || !FIELD_PATTERNS.civilId.test(civilId))) {
    return 'الرقم المدني يجب أن يتكون من أرقام فقط وبحد أقصى 20 رقماً.';
  }
  if (jobTitle.length > FIELD_LIMITS.jobTitle.max) {
    return 'المسمى الوظيفي يجب ألا يتجاوز 100 حرف.';
  }
  if (nationality.length > FIELD_LIMITS.nationality.max) {
    return 'الجنسية يجب ألا تتجاوز 60 حرفاً.';
  }
  if (grade.length > FIELD_LIMITS.grade.max) {
    return 'الدرجة يجب ألا تتجاوز 60 حرفاً.';
  }
  if (hireDate && !ISO_DATE_PATTERN.test(hireDate)) {
    return 'صيغة تاريخ التعيين غير صحيحة.';
  }
  if (phone.length > FIELD_LIMITS.phone.max) {
    return 'رقم الهاتف يجب ألا يتجاوز 24 حرفاً.';
  }
  if (department.length > FIELD_LIMITS.department.max) {
    return 'اسم القسم يجب ألا يتجاوز 100 حرف.';
  }
  if (notes.length > FIELD_LIMITS.notes.max) {
    return 'الملاحظات يجب ألا تتجاوز 500 حرف.';
  }
  return null;
}

export function sanitizeEmployeePayload(input: EmployeeInput) {
  const payload: Record<string, string | boolean> = {
    fullName: input.fullName.trim().slice(0, FIELD_LIMITS.fullName.max),
    workId: input.workId.trim().slice(0, FIELD_LIMITS.workId.max),
    civilId: input.civilId.trim().slice(0, FIELD_LIMITS.civilId.max),
    jobTitle: input.jobTitle.trim().slice(0, FIELD_LIMITS.jobTitle.max),
    hireDate: input.hireDate.trim(),
    phone: input.phone.trim().slice(0, FIELD_LIMITS.phone.max),
    department: input.department.trim().slice(0, FIELD_LIMITS.department.max),
    employmentStatus: input.employmentStatus,
    shiftAllowance: Boolean(input.shiftAllowance),
    siteAllowance: Boolean(input.siteAllowance),
  };
  const fileNumber = (input.fileNumber || '').trim().slice(0, FIELD_LIMITS.fileNumber.max);
  if (fileNumber) {
    payload.fileNumber = fileNumber;
  }
  const nationality = (input.nationality || '').trim().slice(0, FIELD_LIMITS.nationality.max);
  if (nationality) {
    payload.nationality = nationality;
  }
  const grade = (input.grade || '').trim().slice(0, FIELD_LIMITS.grade.max);
  if (grade) {
    payload.grade = grade;
  }
  const notes = input.notes.trim().slice(0, FIELD_LIMITS.notes.max);
  if (notes) {
    payload.notes = notes;
  }
  return payload;
}

export function validateLeaveInput(input: LeaveInput): string | null {
  if (
    input.leaveType === 'custom' &&
    input.customLeaveType.trim().length > FIELD_LIMITS.customLeaveType.max
  ) {
    return 'اسم نوع الإجازة المخصص يجب ألا يتجاوز 80 حرفاً.';
  }
  const startDate = input.startDate.trim();
  const effectiveEnd =
    input.leaveType === 'permission' || isSeparationLeaveType(input.leaveType)
      ? startDate
      : input.endDate.trim();

  if (startDate && !ISO_DATE_PATTERN.test(startDate)) {
    return 'صيغة تاريخ البداية غير صحيحة.';
  }
  if (effectiveEnd && !ISO_DATE_PATTERN.test(effectiveEnd)) {
    return 'صيغة تاريخ النهاية غير صحيحة.';
  }
  if (startDate && effectiveEnd && effectiveEnd < startDate) {
    return 'تاريخ النهاية لا يمكن أن يكون قبل تاريخ البداية.';
  }
  if (input.daysCount < 0 || input.daysCount > 366) {
    return 'عدد الأيام يجب أن يكون بين 0 و 366 يوماً.';
  }
  if (input.permissionTime.trim().length > FIELD_LIMITS.permissionTime.max) {
    return 'وقت الاستئذان طويل جداً.';
  }
  if (input.decisionNumber.trim().length > FIELD_LIMITS.decisionNumber.max) {
    return 'رقم القرار يجب ألا يتجاوز 60 حرفاً.';
  }
  const decisionDate = (input.decisionDate || '').trim();
  if (decisionDate && !ISO_DATE_PATTERN.test(decisionDate)) {
    return 'صيغة تاريخ القرار غير صحيحة.';
  }
  if (input.reason.trim().length > FIELD_LIMITS.reason.max) {
    return 'السبب / الملاحظات يجب ألا تتجاوز 500 حرف.';
  }
  return null;
}

export interface DuplicateLeaveCheck {
  hasExactDuplicate: boolean;
  hasDateConflict: boolean;
  matchedLeave: LeaveRecord | null;
  blockingMessage: string | null;
  warningMessage: string | null;
}

function formatLeaveDateRangeArabic(startDate: string, endDate: string, isPermission: boolean): string {
  const s = formatArabicDate(startDate);
  if (isPermission || !endDate || endDate === startDate) {
    return `بتاريخ ${s}`;
  }
  return `من ${s} إلى ${formatArabicDate(endDate)}`;
}

function isSameLeaveType(
  a: Pick<LeaveInput, 'leaveType' | 'customLeaveType'>,
  b: Pick<LeaveRecord, 'leaveType' | 'customLeaveType'>,
): boolean {
  if (a.leaveType !== b.leaveType) return false;
  if (a.leaveType === 'custom') {
    return normalizeWhitespace(a.customLeaveType || '') === normalizeWhitespace(b.customLeaveType || '');
  }
  return true;
}

export function checkDuplicateLeave(
  input: Pick<
    LeaveInput,
    | 'employeeId'
    | 'leaveType'
    | 'customLeaveType'
    | 'startDate'
    | 'endDate'
    | 'permissionTime'
    | 'status'
  >,
  existingLeaves: LeaveRecord[],
  editingLeaveId?: string | null,
): DuplicateLeaveCheck {
  const empty: DuplicateLeaveCheck = {
    hasExactDuplicate: false,
    hasDateConflict: false,
    matchedLeave: null,
    blockingMessage: null,
    warningMessage: null,
  };

  if (input.status === 'cancelled') return empty;

  const newStart = input.startDate.trim();
  if (!newStart || !ISO_DATE_PATTERN.test(newStart)) return empty;

  const isPerm = input.leaveType === 'permission';
  const newEnd = isPerm ? newStart : input.endDate.trim() || newStart;
  if (!ISO_DATE_PATTERN.test(newEnd) || newEnd < newStart) return empty;

  const empId = input.employeeId.trim();

  const candidates = existingLeaves.filter((lv) => {
    if (editingLeaveId && lv.id === editingLeaveId) return false;
    if (lv.status === 'cancelled') return false;
    const lvStart = (lv.startDate || '').trim();
    if (!lvStart || !ISO_DATE_PATTERN.test(lvStart)) return false;

    if (empId) {
      return lv.employeeId === empId;
    }
    return !lv.employeeId && isSameLeaveType(input, lv);
  });

  const describe = (lv: LeaveRecord) => {
    const lvIsPerm = lv.leaveType === 'permission';
    const lvStart = lv.startDate.trim();
    const lvEnd = lvIsPerm ? lvStart : (lv.endDate || '').trim() || lvStart;
    const typeLabel = getLeaveTypeDisplay(lv);
    const dateText = formatLeaveDateRangeArabic(lvStart, lvEnd, lvIsPerm);
    const statusLabel = LEAVE_STATUS_LABELS[lv.status] || lv.status;
    const namePart = empId && lv.employeeName.trim() ? ` للموظف «${lv.employeeName.trim()}»` : '';
    const decisionPart = lv.decisionNumber?.trim() ? ` (قرار: ${lv.decisionNumber.trim()})` : '';
    const permPart =
      lvIsPerm && lv.permissionTime?.trim() ? ` [${lv.permissionTime.trim()}]` : '';
    return `${namePart}: «${typeLabel}» ${dateText}${permPart}${decisionPart} — ${statusLabel}`;
  };

  // 1) Exact same employee + same type + exact same date range (and permission time for permissions)
  const exactMatch = candidates.find((lv) => {
    const lvIsPerm = lv.leaveType === 'permission';
    const lvStart = lv.startDate.trim();
    const lvEnd = lvIsPerm ? lvStart : (lv.endDate || '').trim() || lvStart;
    if (lvStart !== newStart || lvEnd !== newEnd) return false;
    if (!isSameLeaveType(input, lv)) return false;
    if (isPerm) {
      return (
        normalizeWhitespace(input.permissionTime || '') ===
        normalizeWhitespace(lv.permissionTime || '')
      );
    }
    return true;
  });

  if (exactMatch) {
    return {
      hasExactDuplicate: true,
      hasDateConflict: true,
      matchedLeave: exactMatch,
      blockingMessage: `هذه الإجازة أو الإجراء موجود مسبقاً بنفس التاريخ${describe(exactMatch)}.`,
      warningMessage: null,
    };
  }

  // 2) Same exact date range (different action type or permission time)
  const sameDateMatch = candidates.find((lv) => {
    const lvIsPerm = lv.leaveType === 'permission';
    const lvStart = lv.startDate.trim();
    const lvEnd = lvIsPerm ? lvStart : (lv.endDate || '').trim() || lvStart;
    return lvStart === newStart && lvEnd === newEnd;
  });

  if (sameDateMatch) {
    return {
      hasExactDuplicate: false,
      hasDateConflict: true,
      matchedLeave: sameDateMatch,
      blockingMessage: null,
      warningMessage: `تنبيه: هذا التاريخ موجود مسبقاً في سجل آخر${describe(sameDateMatch)}.`,
    };
  }

  // 3) Overlapping date range
  const overlapMatch = candidates.find((lv) => {
    const lvIsPerm = lv.leaveType === 'permission';
    const lvStart = lv.startDate.trim();
    const lvEnd = lvIsPerm ? lvStart : (lv.endDate || '').trim() || lvStart;
    return newStart <= lvEnd && newEnd >= lvStart;
  });

  if (overlapMatch) {
    return {
      hasExactDuplicate: false,
      hasDateConflict: true,
      matchedLeave: overlapMatch,
      blockingMessage: null,
      warningMessage: `تنبيه: يوجد سجل موجود مسبقاً يتعارض مع نفس الفترة${describe(overlapMatch)}.`,
    };
  }

  return empty;
}

export function sanitizeLeavePayload(input: LeaveInput, employee?: Employee) {
  const startDate = input.startDate.trim();
  const isSingleDate =
    input.leaveType === 'permission' || isSeparationLeaveType(input.leaveType);
  const endDate = isSingleDate ? startDate : input.endDate.trim();
  const computedDays =
    isSingleDate || !startDate || !endDate
      ? 0
      : Math.min(366, Math.max(0, calculateInclusiveDays(startDate, endDate)));

  const payload: Record<string, string | number> = {
    employeeId: employee ? employee.id : '',
    employeeName: employee ? employee.fullName.trim().slice(0, FIELD_LIMITS.fullName.max) : '',
    workId: employee ? employee.workId.trim().slice(0, FIELD_LIMITS.workId.max) : '',
    civilId: employee ? employee.civilId.trim().slice(0, FIELD_LIMITS.civilId.max) : '',
    department: employee ? employee.department.trim().slice(0, FIELD_LIMITS.department.max) : '',
    leaveType: input.leaveType,
    startDate,
    endDate,
    daysCount: computedDays,
    status: input.status,
  };

  if (input.leaveType === 'custom') {
    payload.customLeaveType = input.customLeaveType
      .trim()
      .slice(0, FIELD_LIMITS.customLeaveType.max);
  }

  const permissionTime = input.permissionTime.trim().slice(0, FIELD_LIMITS.permissionTime.max);
  if (input.leaveType === 'permission' && permissionTime) {
    payload.permissionTime = permissionTime;
  }

  const decisionNumber = input.decisionNumber.trim().slice(0, FIELD_LIMITS.decisionNumber.max);
  if (decisionNumber) {
    payload.decisionNumber = decisionNumber;
  }

  const decisionDate = (input.decisionDate || '').trim();
  if (decisionDate && ISO_DATE_PATTERN.test(decisionDate)) {
    payload.decisionDate = decisionDate;
  }

  const reason = input.reason.trim().slice(0, FIELD_LIMITS.reason.max);
  if (reason) {
    payload.reason = reason;
  }

  return payload;
}

export function exportEmployeesCsv(employees: Employee[]): void {
  const headers = [
    'م',
    'اسم الموظف',
    'رقم ملف الموظف',
    'هوية العمل',
    'الرقم المدني',
    'الوظيفة',
    'الدرجة',
    'الجنسية',
    'قسم العمل',
    'تاريخ التعيين',
    'رقم الهاتف',
    'الحالة الوظيفية',
    'بدل نوبة',
    'بدل موقع',
    'ملاحظات',
  ];
  const rows = employees.map((e, idx) => [
    String(idx + 1),
    e.fullName,
    e.fileNumber || '',
    e.workId,
    e.civilId,
    e.jobTitle,
    e.grade || '',
    e.nationality || '',
    e.department,
    e.hireDate,
    e.phone,
    e.employmentStatus === 'active' ? 'على رأس عمله' : 'في إجازة',
    e.shiftAllowance ? 'نعم' : 'لا',
    e.siteAllowance ? 'نعم' : 'لا',
    e.notes || '',
  ]);
  downloadCsv('تقرير_الموظفين_الخدمات_العامة.csv', headers, rows);
}

function downloadCsv(filename: string, headers: string[], rows: string[][]): void {
  const escape = (cell: string) => `"${String(cell).replace(/"/g, '""')}"`;
  const csvContent =
    '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
