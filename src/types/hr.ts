import { Timestamp } from 'firebase/firestore';

export type EmploymentStatus = 'active' | 'on_leave';

export type LeaveType =
  | 'annual'
  | 'emergency'
  | 'sick'
  | 'hajj'
  | 'extension'
  | 'unpaid'
  | 'resignation'
  | 'retirement'
  | 'termination'
  | 'sports_release'
  | 'study_leave'
  | 'permission'
  | 'custom';

export type LeaveStatus = 'active' | 'completed' | 'cancelled';

export type ActiveTab = 'overview' | 'employees' | 'leaves' | 'archive' | 'backup' | 'team';

export type UserRole = 'admin' | 'editor' | 'viewer';

export interface UserRoleRecord {
  id: string;
  email: string;
  displayName?: string;
  role: UserRole;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'bulk_delete'
  | 'import'
  | 'bulk_update'
  | 'restore'
  | 'archive'
  | 'role_change';

export type AuditEntityType = 'employee' | 'leave' | 'archive' | 'backup' | 'user_role';

export interface AuditLogRecord {
  id: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  entityName: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  actorName?: string;
  createdAt?: Timestamp | null;
}

export type EmployeePrintColumnKey =
  | 'fileNumber'
  | 'workId'
  | 'civilId'
  | 'jobTitle'
  | 'grade'
  | 'nationality'
  | 'department'
  | 'hireDate'
  | 'serviceDuration'
  | 'phone'
  | 'shiftAllowance'
  | 'siteAllowance'
  | 'employmentStatus'
  | 'notes';

export type SeparationLeaveType = 'resignation' | 'retirement' | 'termination';

export const SEPARATION_LEAVE_TYPES: SeparationLeaveType[] = [
  'resignation',
  'retirement',
  'termination',
];

export function isSeparationLeaveType(type: LeaveType): type is SeparationLeaveType {
  return type === 'resignation' || type === 'retirement' || type === 'termination';
}

export const MINISTRY_LOGO_URL = '/assets/aistudio/Moinfomation_5e1144db.png';
export const APP_ICON_URL = '/app-icon-192-v2.png';

export interface Employee {
  id: string;
  fullName: string;
  workId: string;
  fileNumber?: string;
  civilId: string;
  jobTitle: string;
  nationality?: string;
  grade?: string;
  hireDate: string; // YYYY-MM-DD
  phone: string;
  department: string;
  employmentStatus: EmploymentStatus;
  shiftAllowance: boolean;
  siteAllowance: boolean;
  notes?: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EmployeeInput {
  fullName: string;
  workId: string;
  fileNumber: string;
  civilId: string;
  jobTitle: string;
  nationality: string;
  grade: string;
  hireDate: string;
  phone: string;
  department: string;
  employmentStatus: EmploymentStatus;
  shiftAllowance: boolean;
  siteAllowance: boolean;
  notes: string;
}

export interface LeaveRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  workId: string;
  civilId: string;
  department: string;
  leaveType: LeaveType;
  customLeaveType?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  daysCount: number;
  permissionTime?: string;
  decisionNumber?: string;
  decisionDate?: string; // YYYY-MM-DD
  reason?: string;
  status: LeaveStatus;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LeaveInput {
  employeeId: string;
  leaveType: LeaveType;
  customLeaveType: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  permissionTime: string;
  decisionNumber: string;
  decisionDate: string;
  reason: string;
  status: LeaveStatus;
  syncEmployeeStatus: boolean;
}

export interface ArchivedEmployeeRecord {
  employee: Employee;
  separationLeave: LeaveRecord;
  separationType: SeparationLeaveType;
  separationDate: string;
}

export type PrintReportMode =
  | {
      type: 'employees';
      filterSummary: string;
      autoPdf?: boolean;
      titleOverride?: string;
      employeesOverride?: Employee[];
    }
  | { type: 'leaves'; filterSummary: string; autoPdf?: boolean }
  | { type: 'archive'; filterSummary: string; autoPdf?: boolean }
  | { type: 'employee_card'; employee: Employee; autoPdf?: boolean };

export const EMPLOYMENT_STATUS_LABELS: Record<EmploymentStatus, string> = {
  active: 'على رأس عمله',
  on_leave: 'في إجازة',
};

export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  annual: 'دورية',
  emergency: 'طارئة',
  sick: 'مرضية',
  hajj: 'حج',
  extension: 'تمديد',
  unpaid: 'خاصة بدون راتب',
  resignation: 'استقالة',
  retirement: 'تقاعد',
  termination: 'إنهاء خدمات',
  sports_release: 'تفرغ رياضي',
  study_leave: 'تفرغ دراسي',
  permission: 'استئذان',
  custom: 'نوع آخر (مخصص)',
};

export const LEAVE_TYPE_ORDER: LeaveType[] = [
  'annual',
  'emergency',
  'sick',
  'hajj',
  'extension',
  'unpaid',
  'sports_release',
  'study_leave',
  'resignation',
  'retirement',
  'termination',
  'permission',
  'custom',
];

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  active: 'سارية',
  completed: 'منتهية',
  cancelled: 'ملغاة',
};

export function getLeaveTypeDisplay(leave: {
  leaveType: LeaveType;
  customLeaveType?: string;
}): string {
  if (leave.leaveType === 'custom' && leave.customLeaveType?.trim()) {
    return leave.customLeaveType.trim();
  }
  return LEAVE_TYPE_LABELS[leave.leaveType] || 'غير محدد';
}

export const DEFAULT_DEPARTMENTS: string[] = [
  'الصيانة والتشغيل',
  'النقليات والمركبات',
  'الأمن والسلامة',
  'الشؤون الإدارية',
  'المشتريات والمخازن',
  'الضيافة والنظافة',
  'الأرشيف والمراسلات',
  'الإشراف الهندسي',
  'العلاقات والمتابعة',
  'الاتصالات والبدالة',
];

// Blueprint validation constants (synced verbatim with /firebase-blueprint.json)
export const FIELD_LIMITS = {
  fullName: { min: 0, max: 120 },
  workId: { min: 0, max: 40 },
  fileNumber: { min: 0, max: 40 },
  civilId: { min: 0, max: 20 },
  jobTitle: { min: 0, max: 100 },
  nationality: { min: 0, max: 60 },
  grade: { min: 0, max: 60 },
  phone: { min: 0, max: 24 },
  department: { min: 0, max: 100 },
  notes: { max: 500 },
  customLeaveType: { min: 0, max: 80 },
  permissionTime: { max: 60 },
  decisionNumber: { max: 60 },
  reason: { max: 500 },
} as const;

export const FIELD_PATTERNS = {
  civilId: /^[0-9]*$/,
  hireDate: /^$|^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  docId: /^[a-zA-Z0-9_\-]+$/,
} as const;
