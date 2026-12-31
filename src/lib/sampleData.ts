import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { EmploymentStatus, LeaveStatus, LeaveType } from '../types/hr';

interface SeedEmployee {
  key: string;
  fullName: string;
  workId: string;
  fileNumber?: string;
  civilId: string;
  jobTitle: string;
  hireDate: string;
  phone: string;
  department: string;
  employmentStatus: EmploymentStatus;
  shiftAllowance: boolean;
  siteAllowance: boolean;
  notes?: string;
}

const SAMPLE_EMPLOYEES: SeedEmployee[] = [
  {
    key: 'emp_seed_1',
    fullName: 'عبدالله محمد العتيبي',
    workId: 'MOI-1042',
    fileNumber: 'F-1042',
    civilId: '286041201945',
    jobTitle: 'رئيس قسم الصيانة',
    hireDate: '2014-03-15',
    phone: '99812430',
    department: 'الصيانة والتشغيل',
    employmentStatus: 'active',
    shiftAllowance: true,
    siteAllowance: true,
    notes: 'مسؤول المناوبات الفنية في المبنى الرئيسي.',
  },
  {
    key: 'emp_seed_2',
    fullName: 'فهد سالم الدوسري',
    workId: 'MOI-1089',
    fileNumber: 'F-1089',
    civilId: '289091802311',
    jobTitle: 'مشرف نقليات',
    hireDate: '2017-09-01',
    phone: '97540211',
    department: 'النقليات والمركبات',
    employmentStatus: 'on_leave',
    shiftAllowance: false,
    siteAllowance: true,
  },
  {
    key: 'emp_seed_3',
    fullName: 'نورة خالد الشمري',
    workId: 'MOI-1124',
    fileNumber: 'F-1124',
    civilId: '292062501187',
    jobTitle: 'منسقة شؤون إدارية',
    hireDate: '2019-01-20',
    phone: '66320984',
    department: 'الشؤون الإدارية',
    employmentStatus: 'active',
    shiftAllowance: false,
    siteAllowance: false,
  },
  {
    key: 'emp_seed_4',
    fullName: 'سعد عبدالعزيز المطيري',
    workId: 'MOI-1156',
    fileNumber: 'F-1156',
    civilId: '284110300874',
    jobTitle: 'ضابط أمن وسلامة',
    hireDate: '2012-06-10',
    phone: '55109244',
    department: 'الأمن والسلامة',
    employmentStatus: 'on_leave',
    shiftAllowance: true,
    siteAllowance: true,
  },
  {
    key: 'emp_seed_5',
    fullName: 'مريم يوسف الأنصاري',
    workId: 'MOI-1203',
    fileNumber: 'F-1203',
    civilId: '294021401622',
    jobTitle: 'أخصائية مشتريات',
    hireDate: '2021-04-04',
    phone: '94012877',
    department: 'المشتريات والمخازن',
    employmentStatus: 'active',
    shiftAllowance: false,
    siteAllowance: false,
  },
  {
    key: 'emp_seed_6',
    fullName: 'خالد إبراهيم الرشيدي',
    workId: 'MOI-1248',
    fileNumber: 'F-1248',
    civilId: '288071900519',
    jobTitle: 'فني كهرباء وتكييف',
    hireDate: '2016-11-12',
    phone: '60981234',
    department: 'الصيانة والتشغيل',
    employmentStatus: 'active',
    shiftAllowance: true,
    siteAllowance: true,
  },
  {
    key: 'emp_seed_7',
    fullName: 'حصة ناصر الهاجري',
    workId: 'MOI-1291',
    fileNumber: 'F-1291',
    civilId: '295083001433',
    jobTitle: 'مسؤولة الأرشيف والمراسلات',
    hireDate: '2022-02-07',
    phone: '51234098',
    department: 'الأرشيف والمراسلات',
    employmentStatus: 'active',
    shiftAllowance: false,
    siteAllowance: false,
  },
  {
    key: 'emp_seed_8',
    fullName: 'طلال فيصل العنزي',
    workId: 'MOI-1315',
    fileNumber: 'F-1315',
    civilId: '290052202780',
    jobTitle: 'مشرف ضيافة وخدمات',
    hireDate: '2018-08-19',
    phone: '98871230',
    department: 'الضيافة والنظافة',
    employmentStatus: 'on_leave',
    shiftAllowance: true,
    siteAllowance: false,
  },
];

interface SeedLeave {
  empKey: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  daysCount: number;
  permissionTime?: string;
  decisionNumber?: string;
  reason?: string;
  status: LeaveStatus;
}

const SAMPLE_LEAVES: SeedLeave[] = [
  {
    empKey: 'emp_seed_2',
    leaveType: 'annual',
    startDate: '2026-12-20',
    endDate: '2027-01-03',
    daysCount: 15,
    decisionNumber: '2026/418',
    reason: 'إجازة دورية سنوية مستحقة',
    status: 'active',
  },
  {
    empKey: 'emp_seed_4',
    leaveType: 'sick',
    startDate: '2026-12-25',
    endDate: '2026-12-30',
    daysCount: 6,
    decisionNumber: '2026/432',
    reason: 'تقرير طبي معتمد من المجلس الطبي',
    status: 'active',
  },
  {
    empKey: 'emp_seed_8',
    leaveType: 'extension',
    startDate: '2026-12-26',
    endDate: '2027-01-02',
    daysCount: 8,
    decisionNumber: '2026/439',
    reason: 'تمديد إجازة دورية بموافقة مدير الإدارة',
    status: 'active',
  },
  {
    empKey: 'emp_seed_1',
    leaveType: 'hajj',
    startDate: '2026-05-24',
    endDate: '2026-06-12',
    daysCount: 20,
    decisionNumber: '2026/192',
    reason: 'أداء فريضة الحج',
    status: 'completed',
  },
  {
    empKey: 'emp_seed_3',
    leaveType: 'emergency',
    startDate: '2026-11-10',
    endDate: '2026-11-11',
    daysCount: 2,
    decisionNumber: '2026/375',
    reason: 'ظرف عائلي طارئ',
    status: 'completed',
  },
  {
    empKey: 'emp_seed_6',
    leaveType: 'permission',
    startDate: '2026-12-28',
    endDate: '2026-12-28',
    daysCount: 0,
    permissionTime: '09:30 - 11:30',
    decisionNumber: 'استئذان-84',
    reason: 'مراجعة رسمية',
    status: 'active',
  },
];

export async function seedSampleHrData(ownerId: string): Promise<void> {
  // Commit employees first so exists() relational check passes for leave creation.
  const idMap = new Map<string, SeedEmployee & { docId: string }>();
  const empBatch = writeBatch(db);

  for (const emp of SAMPLE_EMPLOYEES) {
    const ref = doc(collection(db, 'employees'));
    const data: Record<string, unknown> = {
      fullName: emp.fullName,
      workId: emp.workId,
      civilId: emp.civilId,
      jobTitle: emp.jobTitle,
      hireDate: emp.hireDate,
      phone: emp.phone,
      department: emp.department,
      employmentStatus: emp.employmentStatus,
      shiftAllowance: emp.shiftAllowance,
      siteAllowance: emp.siteAllowance,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (emp.fileNumber) {
      data.fileNumber = emp.fileNumber;
    }
    if (emp.notes) {
      data.notes = emp.notes;
    }
    empBatch.set(ref, data);
    idMap.set(emp.key, { ...emp, docId: ref.id });
  }

  try {
    await empBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'employees');
  }

  const leaveBatch = writeBatch(db);
  for (const lv of SAMPLE_LEAVES) {
    const target = idMap.get(lv.empKey);
    if (!target) continue;
    const ref = doc(collection(db, 'leaves'));
    const data: Record<string, unknown> = {
      employeeId: target.docId,
      employeeName: target.fullName,
      workId: target.workId,
      civilId: target.civilId,
      department: target.department,
      leaveType: lv.leaveType,
      startDate: lv.startDate,
      endDate: lv.endDate,
      daysCount: lv.daysCount,
      status: lv.status,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (lv.permissionTime) data.permissionTime = lv.permissionTime;
    if (lv.decisionNumber) data.decisionNumber = lv.decisionNumber;
    if (lv.reason) data.reason = lv.reason;
    leaveBatch.set(ref, data);
  }

  try {
    await leaveBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'leaves');
  }
}
