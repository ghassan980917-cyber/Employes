import * as XLSX from 'xlsx';
import {
  Employee,
  EMPLOYMENT_STATUS_LABELS,
  EmploymentStatus,
  FIELD_LIMITS,
  getLeaveTypeDisplay,
  LEAVE_STATUS_LABELS,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
} from '../types/hr';
import { formatArabicDate } from './validation';

const VALID_LEAVE_TYPES = new Set<LeaveType>([
  'annual',
  'emergency',
  'sick',
  'hajj',
  'extension',
  'unpaid',
  'resignation',
  'retirement',
  'termination',
  'sports_release',
  'study_leave',
  'permission',
  'custom',
]);

const VALID_LEAVE_STATUSES = new Set<LeaveStatus>(['active', 'completed', 'cancelled']);
const ISO_DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const MAX_SNAPSHOTS = 5;

export interface BackupSettings {
  autoLocalBackup: boolean;
  autoDownloadFile: boolean;
}

export interface SerializedEmployee {
  id: string;
  fullName: string;
  workId: string;
  fileNumber?: string;
  civilId: string;
  jobTitle: string;
  nationality?: string;
  grade?: string;
  hireDate: string;
  phone: string;
  department: string;
  employmentStatus: EmploymentStatus;
  shiftAllowance: boolean;
  siteAllowance: boolean;
  notes?: string;
}

export interface SerializedLeave {
  id: string;
  employeeId: string;
  employeeName: string;
  workId: string;
  civilId: string;
  department: string;
  leaveType: LeaveType;
  customLeaveType?: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  permissionTime?: string;
  decisionNumber?: string;
  decisionDate?: string;
  reason?: string;
  status: LeaveStatus;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  owner: string;
  reason: string;
  employeesCount: number;
  leavesCount: number;
  employees: SerializedEmployee[];
  leaves: SerializedLeave[];
}

export interface LocalBackupSnapshot {
  id: string;
  createdAt: string;
  reason: string;
  employeesCount: number;
  leavesCount: number;
  payload: BackupPayload;
}

const DEFAULT_SETTINGS: BackupSettings = {
  autoLocalBackup: true,
  autoDownloadFile: false,
};

function settingsKey(uid: string): string {
  return `moi_hr_backup_settings_${uid}`;
}

function snapshotsKey(uid: string): string {
  return `moi_hr_backup_snapshots_${uid}`;
}

export function loadBackupSettings(uid: string): BackupSettings {
  try {
    const raw = window.localStorage.getItem(settingsKey(uid));
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BackupSettings>;
    return {
      autoLocalBackup:
        typeof parsed.autoLocalBackup === 'boolean' ? parsed.autoLocalBackup : true,
      autoDownloadFile:
        typeof parsed.autoDownloadFile === 'boolean' ? parsed.autoDownloadFile : false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveBackupSettings(uid: string, settings: BackupSettings): void {
  try {
    window.localStorage.setItem(settingsKey(uid), JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private browsing errors silently
  }
}

export function loadLocalSnapshots(uid: string): LocalBackupSnapshot[] {
  try {
    const raw = window.localStorage.getItem(snapshotsKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalBackupSnapshot =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as LocalBackupSnapshot).id === 'string' &&
        Boolean((item as LocalBackupSnapshot).payload),
    );
  } catch {
    return [];
  }
}

export function clearLocalSnapshots(uid: string): void {
  try {
    window.localStorage.removeItem(snapshotsKey(uid));
  } catch {
    // Ignore
  }
}

function serializeEmployee(e: Employee): SerializedEmployee {
  return {
    id: e.id,
    fullName: e.fullName || '',
    workId: e.workId || '',
    fileNumber: e.fileNumber || '',
    civilId: e.civilId || '',
    jobTitle: e.jobTitle || '',
    nationality: e.nationality || '',
    grade: e.grade || '',
    hireDate: e.hireDate || '',
    phone: e.phone || '',
    department: e.department || '',
    employmentStatus: e.employmentStatus === 'on_leave' ? 'on_leave' : 'active',
    shiftAllowance: Boolean(e.shiftAllowance),
    siteAllowance: Boolean(e.siteAllowance),
    notes: e.notes || '',
  };
}

function serializeLeave(lv: LeaveRecord): SerializedLeave {
  return {
    id: lv.id,
    employeeId: lv.employeeId || '',
    employeeName: lv.employeeName || '',
    workId: lv.workId || '',
    civilId: lv.civilId || '',
    department: lv.department || '',
    leaveType: VALID_LEAVE_TYPES.has(lv.leaveType) ? lv.leaveType : 'annual',
    customLeaveType: lv.customLeaveType || '',
    startDate: lv.startDate || '',
    endDate: lv.endDate || '',
    daysCount: typeof lv.daysCount === 'number' && Number.isFinite(lv.daysCount) ? lv.daysCount : 0,
    permissionTime: lv.permissionTime || '',
    decisionNumber: lv.decisionNumber || '',
    decisionDate: lv.decisionDate || '',
    reason: lv.reason || '',
    status: VALID_LEAVE_STATUSES.has(lv.status) ? lv.status : 'active',
  };
}

export function buildBackupPayload(
  employees: Employee[],
  leaves: LeaveRecord[],
  reason = 'نسخة احتياطية يدوية',
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    owner: '© GHASSAN ALESSA',
    reason,
    employeesCount: employees.length,
    leavesCount: leaves.length,
    employees: employees.map(serializeEmployee),
    leaves: leaves.map(serializeLeave),
  };
}

export function pushLocalSnapshot(
  uid: string,
  payload: BackupPayload,
): LocalBackupSnapshot[] {
  const existing = loadLocalSnapshots(uid);
  const snap: LocalBackupSnapshot = {
    id: `snap_${Date.now()}`,
    createdAt: payload.exportedAt,
    reason: payload.reason,
    employeesCount: payload.employeesCount,
    leavesCount: payload.leavesCount,
    payload,
  };
  let next = [snap, ...existing].slice(0, MAX_SNAPSHOTS);

  while (next.length > 0) {
    try {
      window.localStorage.setItem(snapshotsKey(uid), JSON.stringify(next));
      return next;
    } catch {
      // Storage full: drop oldest snapshot and retry
      next = next.slice(0, next.length - 1);
    }
  }
  return [];
}

function fileTimestamp(): string {
  const now = new Date();
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const t = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
  return `${d}_${t}`;
}

export function downloadBackupPayload(payload: BackupPayload, autoTag?: boolean): void {
  const prefix = autoTag ? 'نسخة_تلقائية_الخدمات_العامة' : 'نسخة_احتياطية_الخدمات_العامة';
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${prefix}_${fileTimestamp()}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportFullBackupExcel(employees: Employee[], leaves: LeaveRecord[]): void {
  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: 'نسخة احتياطية كاملة - برنامج شئون الموظفين',
    Author: 'GHASSAN ALESSA',
    LastAuthor: 'GHASSAN ALESSA',
    Company: 'GHASSAN ALESSA',
    Comments: '© GHASSAN ALESSA',
  };
  wb.Workbook = { Views: [{ RTL: true }] };

  const empHeaders = [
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
  const empRows = employees.map((e, idx) => [
    idx + 1,
    e.fullName,
    e.fileNumber || '',
    e.workId,
    e.civilId,
    e.jobTitle,
    e.grade || '',
    e.nationality || '',
    e.department,
    formatArabicDate(e.hireDate),
    e.phone,
    EMPLOYMENT_STATUS_LABELS[e.employmentStatus],
    e.shiftAllowance ? 'نعم' : 'لا',
    e.siteAllowance ? 'نعم' : 'لا',
    e.notes || '',
  ]);
  const empWs = XLSX.utils.aoa_to_sheet([empHeaders, ...empRows]);
  empWs['!cols'] = [5, 28, 15, 14, 18, 22, 12, 14, 22, 14, 15, 16, 11, 11, 28].map((wch) => ({ wch }));
  empWs['!views'] = [{ rightToLeft: true }];
  XLSX.utils.book_append_sheet(wb, empWs, 'الموظفين');

  const lvHeaders = [
    'م',
    'اسم الموظف',
    'هوية العمل',
    'الرقم المدني',
    'قسم العمل',
    'نوع الإجازة',
    'من تاريخ',
    'إلى تاريخ',
    'المدة (أيام)',
    'وقت الاستئذان',
    'رقم القرار',
    'تاريخ القرار',
    'الحالة',
    'السبب / الملاحظات',
  ];
  const lvRows = leaves.map((lv, idx) => [
    idx + 1,
    lv.employeeName,
    lv.workId,
    lv.civilId,
    lv.department,
    getLeaveTypeDisplay(lv),
    formatArabicDate(lv.startDate),
    lv.leaveType === 'permission' ? formatArabicDate(lv.startDate) : formatArabicDate(lv.endDate),
    lv.leaveType === 'permission' ? 'استئذان' : lv.daysCount,
    lv.leaveType === 'permission' ? lv.permissionTime || '' : '',
    lv.decisionNumber || '',
    formatArabicDate(lv.decisionDate),
    LEAVE_STATUS_LABELS[lv.status],
    lv.reason || '',
  ]);
  const lvWs = XLSX.utils.aoa_to_sheet([lvHeaders, ...lvRows]);
  lvWs['!cols'] = [5, 28, 14, 18, 22, 18, 14, 14, 12, 15, 15, 14, 12, 30].map((wch) => ({ wch }));
  lvWs['!views'] = [{ rightToLeft: true }];
  XLSX.utils.book_append_sheet(wb, lvWs, 'الإجازات');

  XLSX.writeFile(wb, `نسخة_احتياطية_شاملة_الخدمات_العامة_${new Date().toISOString().slice(0, 10)}.xlsx`, {
    bookType: 'xlsx',
    compression: true,
  });
}

export function downloadEmployeeImportTemplate(): void {
  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: 'نموذج استيراد الموظفين',
    Author: 'GHASSAN ALESSA',
    Comments: '© GHASSAN ALESSA',
  };
  wb.Workbook = { Views: [{ RTL: true }] };

  const headers = [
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
  const ws = XLSX.utils.aoa_to_sheet([headers]);
  ws['!cols'] = [28, 16, 15, 18, 22, 12, 14, 24, 16, 15, 16, 11, 11, 28].map((wch) => ({ wch }));
  ws['!views'] = [{ rightToLeft: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'الموظفين');

  const guideRows = [
    ['اسم العمود', 'طريقة التعبئة'],
    ['اسم الموظف', 'الاسم الكامل للموظف (يمكن ترك أي حقل فارغاً)'],
    ['رقم ملف الموظف', 'مثال: 4521 أو F-1042'],
    ['هوية العمل', 'مثال: 605 أو MOI-1042'],
    ['الرقم المدني', 'أرقام فقط بدون مسافات'],
    ['الوظيفة', 'المسمى الوظيفي'],
    ['الدرجة', 'مثال: الرابعة أو الخامسة'],
    ['الجنسية', 'مثال: كويتي'],
    ['قسم العمل', 'مثال: النقليات والمركبات'],
    ['تاريخ التعيين', 'مثال: 2012-04-01 أو 01/04/2012'],
    ['رقم الهاتف', 'مثال: 99887766'],
    ['الحالة الوظيفية', 'على رأس عمله / في إجازة'],
    ['بدل نوبة', 'نعم / لا'],
    ['بدل موقع', 'نعم / لا'],
    ['ملاحظات', 'أي ملاحظات إضافية'],
  ];
  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  guideWs['!cols'] = [{ wch: 20 }, { wch: 46 }];
  guideWs['!views'] = [{ rightToLeft: true }];
  XLSX.utils.book_append_sheet(wb, guideWs, 'إرشادات_التعبئة');

  XLSX.writeFile(wb, 'نموذج_استيراد_الموظفين_وزارة_الإعلام.xlsx', {
    bookType: 'xlsx',
    compression: true,
  });
}

function cleanStr(val: unknown, max: number): string {
  if (val === null || val === undefined) return '';
  return String(val).trim().slice(0, max);
}

function cleanDigits(val: unknown, max: number): string {
  return cleanStr(val, max * 2)
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^0-9]/g, '')
    .slice(0, max);
}

export function sanitizeBackupPayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ملف النسخة الاحتياطية غير صالح.');
  }
  const obj = raw as Record<string, unknown>;
  const rawEmps = Array.isArray(obj.employees) ? obj.employees : null;
  const rawLeaves = Array.isArray(obj.leaves) ? obj.leaves : [];

  if (!rawEmps) {
    throw new Error('الملف لا يحتوي على قائمة موظفين صالحة.');
  }

  const employees: SerializedEmployee[] = rawEmps
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((e, i) => {
      const hireRaw = cleanStr(e.hireDate, 20);
      return {
        id: cleanStr(e.id, 80) || `emp_${i}`,
        fullName: cleanStr(e.fullName, FIELD_LIMITS.fullName.max),
        workId: cleanStr(e.workId, FIELD_LIMITS.workId.max),
        fileNumber: cleanStr(e.fileNumber, FIELD_LIMITS.fileNumber.max),
        civilId: cleanDigits(e.civilId, FIELD_LIMITS.civilId.max),
        jobTitle: cleanStr(e.jobTitle, FIELD_LIMITS.jobTitle.max),
        nationality: cleanStr(e.nationality, FIELD_LIMITS.nationality.max),
        grade: cleanStr(e.grade, FIELD_LIMITS.grade.max),
        hireDate: ISO_DATE_RE.test(hireRaw) ? hireRaw : '',
        phone: cleanStr(e.phone, FIELD_LIMITS.phone.max),
        department: cleanStr(e.department, FIELD_LIMITS.department.max),
        employmentStatus: e.employmentStatus === 'on_leave' ? 'on_leave' : 'active',
        shiftAllowance: Boolean(e.shiftAllowance),
        siteAllowance: Boolean(e.siteAllowance),
        notes: cleanStr(e.notes, FIELD_LIMITS.notes.max),
      };
    });

  const leaves: SerializedLeave[] = rawLeaves
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((lv, i) => {
      const typeRaw = String(lv.leaveType || 'annual') as LeaveType;
      const statusRaw = String(lv.status || 'active') as LeaveStatus;
      const startRaw = cleanStr(lv.startDate, 20);
      const endRaw = cleanStr(lv.endDate, 20);
      const daysNum = Number(lv.daysCount);
      return {
        id: cleanStr(lv.id, 80) || `lv_${i}`,
        employeeId: cleanStr(lv.employeeId, 80),
        employeeName: cleanStr(lv.employeeName, FIELD_LIMITS.fullName.max),
        workId: cleanStr(lv.workId, FIELD_LIMITS.workId.max),
        civilId: cleanDigits(lv.civilId, FIELD_LIMITS.civilId.max),
        department: cleanStr(lv.department, FIELD_LIMITS.department.max),
        leaveType: VALID_LEAVE_TYPES.has(typeRaw) ? typeRaw : 'annual',
        customLeaveType: cleanStr(lv.customLeaveType, FIELD_LIMITS.customLeaveType.max),
        startDate: ISO_DATE_RE.test(startRaw) ? startRaw : '',
        endDate: ISO_DATE_RE.test(endRaw) ? endRaw : '',
        daysCount: Number.isFinite(daysNum) ? Math.min(366, Math.max(0, Math.round(daysNum))) : 0,
        permissionTime: cleanStr(lv.permissionTime, FIELD_LIMITS.permissionTime.max),
        decisionNumber: cleanStr(lv.decisionNumber, FIELD_LIMITS.decisionNumber.max),
        decisionDate: ISO_DATE_RE.test(cleanStr(lv.decisionDate, 20)) ? cleanStr(lv.decisionDate, 20) : '',
        reason: cleanStr(lv.reason, FIELD_LIMITS.reason.max),
        status: VALID_LEAVE_STATUSES.has(statusRaw) ? statusRaw : 'active',
      };
    });

  return {
    version: Number(obj.version) || 1,
    exportedAt: cleanStr(obj.exportedAt, 40) || new Date().toISOString(),
    owner: '© GHASSAN ALESSA',
    reason: cleanStr(obj.reason, 120) || 'ملف نسخة احتياطية',
    employeesCount: employees.length,
    leavesCount: leaves.length,
    employees,
    leaves,
  };
}

export async function parseBackupJsonFile(file: File): Promise<BackupPayload> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('تعذر قراءة ملف JSON. تأكد من أنه ملف نسخة احتياطية صحيح.');
  }
  return sanitizeBackupPayload(parsed);
}

export function formatSnapshotTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleString('ar-KW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}
