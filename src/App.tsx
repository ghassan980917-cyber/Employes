import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Archive,
  CalendarDays,
  CheckCircle2,
  DatabaseBackup,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  checkDuplicateEmployee,
  checkDuplicateLeave,
  exportEmployeesCsv,
  sanitizeEmployeePayload,
  sanitizeLeavePayload,
} from './lib/validation';
import {
  exportArchiveCsv,
  exportArchiveExcel,
  exportEmployeesExcel,
  exportLeavesCsv,
  exportLeavesExcel,
} from './lib/exportUtils';
import {
  BackupPayload,
  BackupSettings,
  buildBackupPayload,
  clearLocalSnapshots,
  downloadBackupPayload,
  exportFullBackupExcel,
  loadBackupSettings,
  loadLocalSnapshots,
  LocalBackupSnapshot,
  pushLocalSnapshot,
  saveBackupSettings,
} from './lib/backupService';
import { seedSampleHrData } from './lib/sampleData';
import {
  ActiveTab,
  APP_ICON_URL,
  ArchivedEmployeeRecord,
  AuditLogRecord,
  Employee,
  EmployeeInput,
  EMPLOYMENT_STATUS_LABELS,
  EmploymentStatus,
  getLeaveTypeDisplay,
  isSeparationLeaveType,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LeaveInput,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
  PrintReportMode,
  SeparationLeaveType,
  UserRole,
  UserRoleRecord,
} from './types/hr';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  emailToRoleDocId,
  recordAuditLog,
  ROLE_LABELS,
} from './lib/accessControl';
import { getAlertForLeave, getLeaveExpirationAlerts } from './lib/leaveAlerts';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewQuickFilter, OverviewView } from './components/OverviewView';
import { AllowanceFilter, EmployeeSortKey, EmployeesView } from './components/EmployeesView';
import { LeavesView } from './components/LeavesView';
import { EmployeeFormModal } from './components/EmployeeFormModal';
import { EmployeeDetailDrawer } from './components/EmployeeDetailDrawer';
import { LeaveFormModal, LeavePreset } from './components/LeaveFormModal';
import { PrintReportView } from './components/PrintReportView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LeaveAlertsPopover } from './components/LeaveAlertsPopover';
import { BackupView } from './components/BackupView';
import { ArchiveView } from './components/ArchiveView';
import { TeamAuditView } from './components/TeamAuditView';
import { ExcelImportModal } from './components/ExcelImportModal';
import { MatchedUpdateRow } from './lib/excelImport';
import { compareEmployeesByJobRank } from './lib/jobRank';

function HrWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole | 'unauthorized' | 'loading'>('loading');
  const [roleRecords, setRoleRecords] = useState<UserRoleRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [emblemFailed, setEmblemFailed] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Employee filters
  const [empSearch, setEmpSearch] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState<'all' | EmploymentStatus>('all');
  const [empDeptFilter, setEmpDeptFilter] = useState('all');
  const [empNationalityFilter, setEmpNationalityFilter] = useState('all');
  const [empGradeFilter, setEmpGradeFilter] = useState('all');
  const [empAllowanceFilter, setEmpAllowanceFilter] = useState<AllowanceFilter>('all');
  const [empSortKey, setEmpSortKey] = useState<EmployeeSortKey>('title_rank');

  // Leave filters
  const [leaveSearch, setLeaveSearch] = useState('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<'all' | LeaveType>('all');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<'all' | LeaveStatus>('all');
  const [leaveExpiringOnly, setLeaveExpiringOnly] = useState(false);

  // Archive filters
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveTypeFilter, setArchiveTypeFilter] = useState<'all' | SeparationLeaveType>('all');

  // Modals & Drawers
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);

  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [editingLeave, setEditingLeave] = useState<LeaveRecord | null>(null);
  const [preselectedEmpId, setPreselectedEmpId] = useState<string | null>(null);
  const [leavePreset, setLeavePreset] = useState<LeavePreset | null>(null);

  const [printMode, setPrintMode] = useState<PrintReportMode | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [excelImportOpen, setExcelImportOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [backupSettings, setBackupSettings] = useState<BackupSettings>({
    autoLocalBackup: true,
    autoDownloadFile: false,
  });
  const [localSnapshots, setLocalSnapshots] = useState<LocalBackupSnapshot[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setUserRole('loading');
        setEmployees([]);
        setLeaves([]);
        setRoleRecords([]);
        setAuditLogs([]);
        setLoadingData(false);
      } else {
        setUserRole('loading');
      }
    });
    return unsub;
  }, []);

  // Load backup settings & snapshots for current user
  const uid = user?.uid;
  const userEmail = user?.email?.trim().toLowerCase() || '';
  useEffect(() => {
    if (!uid) {
      setLocalSnapshots([]);
      return;
    }
    setBackupSettings(loadBackupSettings(uid));
    setLocalSnapshots(loadLocalSnapshots(uid));
  }, [uid]);

  // Resolve workspace RBAC role before querying any HR records
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!userEmail) {
      setUserRole('unauthorized');
      setLoadingData(false);
      return;
    }
    if (userEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      setUserRole('admin');
      return;
    }

    let cancelled = false;
    setUserRole('loading');
    const roleDocRef = doc(db, 'user_roles', emailToRoleDocId(userEmail));
    getDoc(roleDocRef)
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as { role?: UserRole };
          if (data.role === 'admin' || data.role === 'editor' || data.role === 'viewer') {
            setUserRole(data.role);
            return;
          }
        }
        setUserRole('unauthorized');
        setLoadingData(false);
      })
      .catch(() => {
        if (!cancelled) {
          setUserRole('unauthorized');
          setLoadingData(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, userEmail]);

  const isAuthorized = userRole === 'admin' || userRole === 'editor' || userRole === 'viewer';
  const isAdminUser = userRole === 'admin';
  const canEdit = userRole === 'admin' || userRole === 'editor';
  const canDelete = userRole === 'admin';

  // Ensure non-admins cannot stay on the Team/Audit tab
  useEffect(() => {
    if (activeTab === 'team' && !isAdminUser) {
      setActiveTab('overview');
    }
  }, [activeTab, isAdminUser]);

  const triggerAutoBackup = (
    nextEmployees: Employee[],
    nextLeaves: LeaveRecord[],
    reason: string,
  ) => {
    if (!uid) return;
    if (!backupSettings.autoLocalBackup && !backupSettings.autoDownloadFile) return;
    const payload = buildBackupPayload(nextEmployees, nextLeaves, reason);
    if (backupSettings.autoLocalBackup) {
      const updated = pushLocalSnapshot(uid, payload);
      setLocalSnapshots(updated);
    }
    if (backupSettings.autoDownloadFile) {
      downloadBackupPayload(payload, true);
    }
  };

  // Live Firestore subscriptions for authorized shared workspace members
  useEffect(() => {
    if (!authReady || !uid || !isAuthorized) return;

    setLoadingData(true);
    let empLoaded = false;
    let lvLoaded = false;

    const empQuery = query(collection(db, 'employees'), limit(5000));
    const leaveQuery = query(collection(db, 'leaves'), limit(5000));

    const unsubEmp = onSnapshot(
      empQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) }))
          .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
        setEmployees(list);
        empLoaded = true;
        if (lvLoaded) setLoadingData(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'employees');
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const unsubLeaves = onSnapshot(
      leaveQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRecord, 'id'>) }))
          .sort((a, b) => b.startDate.localeCompare(a.startDate));
        setLeaves(list);
        lvLoaded = true;
        if (empLoaded) setLoadingData(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'leaves');
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => {
      unsubEmp();
      unsubLeaves();
    };
  }, [authReady, uid, isAuthorized]);

  // Admin-only live subscriptions for user roles and immutable audit logs
  useEffect(() => {
    if (!authReady || !uid || !isAdminUser) {
      setRoleRecords([]);
      setAuditLogs([]);
      return;
    }

    const rolesQuery = query(collection(db, 'user_roles'), limit(200));
    const logsQuery = query(
      collection(db, 'audit_logs'),
      orderBy('createdAt', 'desc'),
      limit(250),
    );

    const unsubRoles = onSnapshot(
      rolesQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserRoleRecord, 'id'>),
        }));
        setRoleRecords(list);
      },
      (err) => {
        console.warn('user_roles listener warning:', err);
      },
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuditLogRecord, 'id'>),
        }));
        setAuditLogs(list);
      },
      (err) => {
        console.warn('audit_logs listener warning:', err);
      },
    );

    return () => {
      unsubRoles();
      unsubLogs();
    };
  }, [authReady, uid, isAdminUser]);

  // Derive archived employees directly from non-cancelled separation leaves
  // (resignation, retirement, termination) so zero Firestore rules changes are needed.
  const separationByEmpId = useMemo(() => {
    const map = new Map<string, LeaveRecord>();
    for (const lv of leaves) {
      if (!lv.employeeId) continue;
      if (lv.status === 'cancelled') continue;
      if (!isSeparationLeaveType(lv.leaveType)) continue;
      const existing = map.get(lv.employeeId);
      if (!existing || (lv.startDate || '') > (existing.startDate || '')) {
        map.set(lv.employeeId, lv);
      }
    }
    return map;
  }, [leaves]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => !separationByEmpId.has(e.id)),
    [employees, separationByEmpId],
  );

  const archivedRecords = useMemo<ArchivedEmployeeRecord[]>(() => {
    const list: ArchivedEmployeeRecord[] = [];
    for (const emp of employees) {
      const sep = separationByEmpId.get(emp.id);
      if (!sep || !isSeparationLeaveType(sep.leaveType)) continue;
      list.push({
        employee: emp,
        separationLeave: sep,
        separationType: sep.leaveType,
        separationDate: sep.startDate || sep.endDate || '',
      });
    }
    list.sort((a, b) => {
      const cmp = (b.separationDate || '').localeCompare(a.separationDate || '');
      if (cmp !== 0) return cmp;
      return a.employee.fullName.localeCompare(b.employee.fullName, 'ar');
    });
    return list;
  }, [employees, separationByEmpId]);

  const filteredArchivedRecords = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    return archivedRecords.filter((rec) => {
      if (archiveTypeFilter !== 'all' && rec.separationType !== archiveTypeFilter) return false;
      if (!q) return true;
      return (
        rec.employee.fullName.toLowerCase().includes(q) ||
        (rec.employee.fileNumber || '').toLowerCase().includes(q) ||
        rec.employee.workId.toLowerCase().includes(q) ||
        rec.employee.civilId.toLowerCase().includes(q) ||
        rec.employee.department.toLowerCase().includes(q) ||
        rec.employee.jobTitle.toLowerCase().includes(q) ||
        (rec.employee.nationality || '').toLowerCase().includes(q) ||
        (rec.employee.grade || '').toLowerCase().includes(q) ||
        (rec.separationLeave.decisionNumber || '').toLowerCase().includes(q) ||
        (rec.separationLeave.reason || '').toLowerCase().includes(q)
      );
    });
  }, [archivedRecords, archiveSearch, archiveTypeFilter]);

  const departments = useMemo(() => {
    return Array.from(
      new Set(activeEmployees.map((e) => e.department).filter((d) => d && d.trim())),
    ).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [activeEmployees]);

  const nationalities = useMemo(() => {
    return Array.from(
      new Set(activeEmployees.map((e) => (e.nationality || '').trim()).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [activeEmployees]);

  const grades = useMemo(() => {
    return Array.from(
      new Set(activeEmployees.map((e) => (e.grade || '').trim()).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }));
  }, [activeEmployees]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    const list = activeEmployees.filter((emp) => {
      if (empStatusFilter !== 'all' && emp.employmentStatus !== empStatusFilter) return false;
      if (empDeptFilter !== 'all' && emp.department !== empDeptFilter) return false;
      if (empNationalityFilter === '__empty__') {
        if ((emp.nationality || '').trim() !== '') return false;
      } else if (
        empNationalityFilter !== 'all' &&
        (emp.nationality || '').trim() !== empNationalityFilter
      ) {
        return false;
      }
      if (empGradeFilter === '__empty__') {
        if ((emp.grade || '').trim() !== '') return false;
      } else if (empGradeFilter !== 'all' && (emp.grade || '').trim() !== empGradeFilter) {
        return false;
      }
      if (empAllowanceFilter === 'shift' && !emp.shiftAllowance) return false;
      if (empAllowanceFilter === 'site' && !emp.siteAllowance) return false;
      if (empAllowanceFilter === 'both' && !(emp.shiftAllowance && emp.siteAllowance)) return false;
      if (empAllowanceFilter === 'none' && (emp.shiftAllowance || emp.siteAllowance)) return false;

      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        (emp.fileNumber || '').toLowerCase().includes(q) ||
        emp.workId.toLowerCase().includes(q) ||
        emp.civilId.toLowerCase().includes(q) ||
        emp.jobTitle.toLowerCase().includes(q) ||
        (emp.nationality || '').toLowerCase().includes(q) ||
        (emp.grade || '').toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.phone.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (empSortKey === 'title_rank') {
        return compareEmployeesByJobRank(a, b);
      }
      if (empSortKey === 'fileNumber_asc') {
        const fa = (a.fileNumber || '').trim();
        const fb = (b.fileNumber || '').trim();
        if (!fa && !fb) return a.fullName.localeCompare(b.fullName, 'ar');
        if (!fa) return 1;
        if (!fb) return -1;
        return fa.localeCompare(fb, 'en', { numeric: true });
      }
      if (empSortKey === 'workId_asc') {
        const wa = (a.workId || '').trim();
        const wb = (b.workId || '').trim();
        if (!wa && !wb) return a.fullName.localeCompare(b.fullName, 'ar');
        if (!wa) return 1;
        if (!wb) return -1;
        return wa.localeCompare(wb, 'en', { numeric: true });
      }
      if (empSortKey === 'hire_desc') {
        const da = (a.hireDate || '').trim();
        const db = (b.hireDate || '').trim();
        if (!da && !db) return a.fullName.localeCompare(b.fullName, 'ar');
        if (!da) return 1;
        if (!db) return -1;
        return db.localeCompare(da);
      }
      if (empSortKey === 'hire_asc') {
        const da = (a.hireDate || '').trim();
        const db = (b.hireDate || '').trim();
        if (!da && !db) return a.fullName.localeCompare(b.fullName, 'ar');
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      }
      if (empSortKey === 'dept_asc') {
        const dpA = (a.department || '').trim();
        const dpB = (b.department || '').trim();
        const cmp = dpA.localeCompare(dpB, 'ar');
        if (cmp !== 0) return cmp;
        return compareEmployeesByJobRank(a, b);
      }
      return a.fullName.localeCompare(b.fullName, 'ar');
    });
    return sorted;
  }, [
    activeEmployees,
    empSearch,
    empStatusFilter,
    empDeptFilter,
    empNationalityFilter,
    empGradeFilter,
    empAllowanceFilter,
    empSortKey,
  ]);

  const leaveAlerts = useMemo(() => getLeaveExpirationAlerts(leaves), [leaves]);

  const existingCustomTypes = useMemo(() => {
    const set = new Set<string>();
    for (const lv of leaves) {
      if (lv.leaveType === 'custom' && lv.customLeaveType?.trim()) {
        set.add(lv.customLeaveType.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    const q = leaveSearch.trim().toLowerCase();
    return leaves.filter((lv) => {
      if (leaveExpiringOnly && !getAlertForLeave(lv)) return false;
      if (leaveTypeFilter !== 'all' && lv.leaveType !== leaveTypeFilter) return false;
      if (leaveStatusFilter !== 'all' && lv.status !== leaveStatusFilter) return false;

      if (!q) return true;
      return (
        lv.employeeName.toLowerCase().includes(q) ||
        lv.workId.toLowerCase().includes(q) ||
        lv.civilId.toLowerCase().includes(q) ||
        lv.department.toLowerCase().includes(q) ||
        getLeaveTypeDisplay(lv).toLowerCase().includes(q) ||
        (lv.decisionNumber || '').toLowerCase().includes(q) ||
        (lv.reason || '').toLowerCase().includes(q)
      );
    });
  }, [leaves, leaveSearch, leaveTypeFilter, leaveStatusFilter, leaveExpiringOnly]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId],
  );

  const selectedEmployeeSeparation = useMemo(
    () => (selectedEmployeeId ? separationByEmpId.get(selectedEmployeeId) || null : null),
    [selectedEmployeeId, separationByEmpId],
  );

  // Build readable filter summaries for printed reports
  const employeeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (empDeptFilter !== 'all') parts.push(`القسم: ${empDeptFilter}`);
    if (empNationalityFilter === '__empty__') parts.push('الجنسية: غير محددة');
    else if (empNationalityFilter !== 'all') parts.push(`الجنسية: ${empNationalityFilter}`);
    if (empGradeFilter === '__empty__') parts.push('الدرجة: غير محددة');
    else if (empGradeFilter !== 'all') parts.push(`الدرجة: ${empGradeFilter}`);
    if (empStatusFilter !== 'all')
      parts.push(`الحالة: ${EMPLOYMENT_STATUS_LABELS[empStatusFilter]}`);
    if (empAllowanceFilter === 'shift') parts.push('البدل: بدل نوبة');
    if (empAllowanceFilter === 'site') parts.push('البدل: بدل موقع');
    if (empAllowanceFilter === 'both') parts.push('البدل: بدل نوبة وموقع');
    if (empAllowanceFilter === 'none') parts.push('البدل: بدون بدلات');
    if (empSearch.trim()) parts.push(`بحث: "${empSearch.trim()}"`);
    return parts.length > 0 ? parts.join(' · ') : 'تقرير شامل لجميع موظفي إدارة الخدمات العامة';
  }, [empDeptFilter, empNationalityFilter, empGradeFilter, empStatusFilter, empAllowanceFilter, empSearch]);

  const leaveFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (leaveExpiringOnly) parts.push('تنبيهات الانتهاء فقط');
    if (leaveTypeFilter !== 'all') parts.push(`النوع: ${LEAVE_TYPE_LABELS[leaveTypeFilter]}`);
    if (leaveStatusFilter !== 'all')
      parts.push(`الحالة: ${LEAVE_STATUS_LABELS[leaveStatusFilter]}`);
    if (leaveSearch.trim()) parts.push(`بحث: "${leaveSearch.trim()}"`);
    return parts.length > 0 ? parts.join(' · ') : 'كشف شامل لجميع الإجازات والاستئذانات المسجلة';
  }, [leaveTypeFilter, leaveStatusFilter, leaveSearch, leaveExpiringOnly]);

  const archiveFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (archiveTypeFilter !== 'all') parts.push(`النوع: ${LEAVE_TYPE_LABELS[archiveTypeFilter]}`);
    if (archiveSearch.trim()) parts.push(`بحث: "${archiveSearch.trim()}"`);
    return parts.length > 0
      ? parts.join(' · ')
      : 'كشف شامل لجميع الموظفين المنتهية خدماتهم (استقالة / تقاعد / إنهاء خدمات)';
  }, [archiveTypeFilter, archiveSearch]);

  // ---------- Handlers ----------

  const handleSaveEmployee = async (input: EmployeeInput) => {
    if (!uid || !canEdit) return;
    const dup = checkDuplicateEmployee(input, employees, editingEmployee?.id);
    if (dup.blockingMessage) {
      showToast(dup.blockingMessage);
      return;
    }
    setSaving(true);
    try {
      const payload = sanitizeEmployeePayload(input);
      if (editingEmployee) {
        const ref = doc(db, 'employees', editingEmployee.id);
        const fileNumberClean = (input.fileNumber || '').trim().slice(0, 40);
        const nationalityClean = (input.nationality || '').trim().slice(0, 60);
        const gradeClean = (input.grade || '').trim().slice(0, 60);
        const notesClean = input.notes.trim().slice(0, 500);
        await updateDoc(ref, {
          ...payload,
          fileNumber: fileNumberClean,
          nationality: nationalityClean,
          grade: gradeClean,
          notes: notesClean,
          updatedAt: serverTimestamp(),
        });
        const updatedEmp: Employee = {
          ...editingEmployee,
          ...(payload as Partial<Employee>),
          fileNumber: fileNumberClean,
          nationality: nationalityClean,
          grade: gradeClean,
          notes: notesClean,
        };
        const nextEmps = employees.map((e) => (e.id === editingEmployee.id ? updatedEmp : e));
        triggerAutoBackup(nextEmps, leaves, `تعديل موظف: ${updatedEmp.fullName || 'بدون اسم'}`);
        void recordAuditLog({
          user,
          action: 'update',
          entityType: 'employee',
          entityId: editingEmployee.id,
          entityName: updatedEmp.fullName || 'بدون اسم',
          summary: `تعديل بيانات الموظف (${updatedEmp.jobTitle || 'بدون مسمى'} — ${updatedEmp.department || 'بدون قسم'})`,
        });
        showToast('تم حفظ تعديلات بيانات الموظف بنجاح.');
      } else {
        const docRef = await addDoc(collection(db, 'employees'), {
          ...payload,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const createdEmp: Employee = {
          id: docRef.id,
          fullName: String(payload.fullName || ''),
          fileNumber: typeof payload.fileNumber === 'string' ? payload.fileNumber : '',
          workId: String(payload.workId || ''),
          civilId: String(payload.civilId || ''),
          jobTitle: String(payload.jobTitle || ''),
          nationality: typeof payload.nationality === 'string' ? payload.nationality : '',
          grade: typeof payload.grade === 'string' ? payload.grade : '',
          hireDate: String(payload.hireDate || ''),
          phone: String(payload.phone || ''),
          department: String(payload.department || ''),
          employmentStatus: (payload.employmentStatus as EmploymentStatus) || 'active',
          shiftAllowance: Boolean(payload.shiftAllowance),
          siteAllowance: Boolean(payload.siteAllowance),
          notes: typeof payload.notes === 'string' ? payload.notes : '',
          ownerId: uid,
        };
        const nextEmps = [...employees, createdEmp];
        triggerAutoBackup(nextEmps, leaves, `إضافة موظف: ${createdEmp.fullName || 'بدون اسم'}`);
        void recordAuditLog({
          user,
          action: 'create',
          entityType: 'employee',
          entityId: docRef.id,
          entityName: createdEmp.fullName || 'بدون اسم',
          summary: `إضافة موظف جديد (هوية العمل: ${createdEmp.workId || '—'}، القسم: ${createdEmp.department || '—'})`,
        });
        showToast('تم إضافة الموظف الجديد بنجاح.');
      }
      setEmployeeModalOpen(false);
      setEditingEmployee(null);
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          editingEmployee ? OperationType.UPDATE : OperationType.CREATE,
          'employees',
        );
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setSaving(false);
    }
  };

  const requestDeleteEmployee = (emp: Employee) => {
    if (!canDelete) return;
    const linkedLeaves = leaves.filter((l) => l.employeeId === emp.id);
    setConfirmState({
      title: `حذف ملف الموظف: ${emp.fullName}`,
      description:
        linkedLeaves.length > 0
          ? `سيتم حذف ملف الموظف نهائياً مع عدد (${linkedLeaves.length}) سجل إجازة مرتبط به. لا يمكن التراجع عن هذه العملية.`
          : 'سيتم حذف ملف الموظف نهائياً من قاعدة البيانات. لا يمكن التراجع عن هذه العملية.',
      confirmLabel: 'حذف نهائي',
      danger: true,
      action: async () => {
        setSaving(true);
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'employees', emp.id));
          for (const lv of linkedLeaves) {
            batch.delete(doc(db, 'leaves', lv.id));
          }
          await batch.commit();
          if (selectedEmployeeId === emp.id) {
            setSelectedEmployeeId(null);
          }
          const linkedIds = new Set(linkedLeaves.map((l) => l.id));
          triggerAutoBackup(
            employees.filter((e) => e.id !== emp.id),
            leaves.filter((l) => !linkedIds.has(l.id)),
            `حذف موظف: ${emp.fullName || 'بدون اسم'}`,
          );
          void recordAuditLog({
            user,
            action: 'delete',
            entityType: 'employee',
            entityId: emp.id,
            entityName: emp.fullName || 'بدون اسم',
            summary: `حذف ملف الموظف نهائياً مع (${linkedLeaves.length}) سجل مرتبط`,
          });
          showToast('تم حذف ملف الموظف بنجاح.');
          setConfirmState(null);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.DELETE, `employees/${emp.id}`);
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const deleteIdsInBatches = async (collectionName: 'employees' | 'leaves', ids: string[]) => {
    const chunkSize = 200;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, collectionName, id));
      }
      await batch.commit();
    }
  };

  const saveSafetySnapshotBeforeDelete = (reason: string) => {
    if (!uid || (employees.length === 0 && leaves.length === 0)) return;
    try {
      const payload = buildBackupPayload(employees, leaves, reason);
      const updated = pushLocalSnapshot(uid, payload);
      setLocalSnapshots(updated);
    } catch {
      // Ignore localStorage quota failures so deletion can still proceed
    }
  };

  const requestDeleteAllEmployees = () => {
    if (!canDelete || employees.length === 0) return;
    const empIds = employees.map((e) => e.id);
    const empCount = empIds.length;
    setConfirmState({
      title: `حذف جميع بيانات الموظفين (${empCount})`,
      description:
        leaves.length > 0
          ? `سيتم حذف جميع الموظفين (${empCount}) نهائياً مع الاحتفاظ بسجلات الإجازات الحالية (${leaves.length}). سيتم حفظ نسخة أمان محلية تلقائياً على هذا الجهاز قبل الحذف.`
          : `سيتم حذف جميع بيانات الموظفين (${empCount}) نهائياً لإتاحة إعادة استيراد ملف Excel جديد من الصفر. سيتم حفظ نسخة أمان محلية تلقائياً على هذا الجهاز قبل الحذف.`,
      confirmLabel: 'حذف جميع الموظفين',
      danger: true,
      action: async () => {
        setSaving(true);
        try {
          saveSafetySnapshotBeforeDelete(`نسخة أمان قبل حذف جميع الموظفين (${empCount})`);
          await deleteIdsInBatches('employees', empIds);
          void recordAuditLog({
            user,
            action: 'bulk_delete',
            entityType: 'employee',
            entityId: 'all_employees',
            entityName: 'كافة الموظفين',
            summary: `حذف جماعي لجميع بيانات الموظفين (${empCount} موظف)`,
          });
          setSelectedEmployeeId(null);
          setConfirmState(null);
          showToast(
            `تم حذف جميع بيانات الموظفين (${empCount}) بنجاح. يمكنك الآن استيراد ملف Excel الجديد.`,
          );
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.DELETE, 'employees');
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const requestDeleteAllData = () => {
    if (!canDelete || (employees.length === 0 && leaves.length === 0)) return;
    const empIds = employees.map((e) => e.id);
    const leaveIds = leaves.map((l) => l.id);
    const empCount = empIds.length;
    const leaveCount = leaveIds.length;
    setConfirmState({
      title: 'حذف جميع البيانات بالكامل',
      description: `سيتم حذف جميع بيانات الموظفين (${empCount}) وجميع سجلات الإجازات والأرشفة (${leaveCount}) نهائياً. سيتم حفظ نسخة أمان محلية تلقائياً على هذا الجهاز قبل المسح.`,
      confirmLabel: 'حذف كل البيانات',
      danger: true,
      action: async () => {
        setSaving(true);
        try {
          saveSafetySnapshotBeforeDelete(
            `نسخة أمان قبل مسح جميع البيانات (${empCount} موظف، ${leaveCount} سجل)`,
          );
          await deleteIdsInBatches('leaves', leaveIds);
          await deleteIdsInBatches('employees', empIds);
          void recordAuditLog({
            user,
            action: 'bulk_delete',
            entityType: 'backup',
            entityId: 'all_data',
            entityName: 'كافة البيانات',
            summary: `مسح شامل لقاعدة البيانات (${empCount} موظف و${leaveCount} سجل إجازة/أرشفة)`,
          });
          setSelectedEmployeeId(null);
          setConfirmState(null);
          showToast(
            `تم حذف جميع البيانات (${empCount} موظف و${leaveCount} سجل) بنجاح. يمكنك الآن استيراد ملف Excel الجديد.`,
          );
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.DELETE, 'employees');
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleSaveLeave = async (input: LeaveInput, employee: Employee | undefined) => {
    if (!uid || !canEdit) return;
    const dup = checkDuplicateLeave(input, leaves, editingLeave?.id);
    if (dup.blockingMessage) {
      showToast(dup.blockingMessage);
      return;
    }
    setSaving(true);
    try {
      const payload = sanitizeLeavePayload(input, employee);
      const decisionDateClean = (input.decisionDate || '').trim();
      if (editingLeave) {
        const updatePayload: Record<string, unknown> = {
          employeeName: payload.employeeName,
          workId: payload.workId,
          civilId: payload.civilId,
          department: payload.department,
          leaveType: payload.leaveType,
          customLeaveType: input.leaveType === 'custom' ? input.customLeaveType.trim().slice(0, 80) : '',
          startDate: payload.startDate,
          endDate: payload.endDate,
          daysCount: payload.daysCount,
          status: payload.status,
          permissionTime: input.leaveType === 'permission' ? input.permissionTime.trim().slice(0, 60) : '',
          decisionNumber: input.decisionNumber.trim().slice(0, 60),
          decisionDate: decisionDateClean,
          reason: input.reason.trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        };
        await updateDoc(doc(db, 'leaves', editingLeave.id), updatePayload);
        const updatedLv: LeaveRecord = {
          ...editingLeave,
          ...(updatePayload as Partial<LeaveRecord>),
        };
        const nextLvs = leaves.map((l) => (l.id === editingLeave.id ? updatedLv : l));
        triggerAutoBackup(
          employees,
          nextLvs,
          `تعديل إجازة/إجراء: ${updatedLv.employeeName || 'بدون اسم'}`,
        );
        const isArchivedAction =
          isSeparationLeaveType(input.leaveType) &&
          input.status !== 'cancelled' &&
          Boolean(editingLeave.employeeId);
        void recordAuditLog({
          user,
          action: isArchivedAction ? 'archive' : 'update',
          entityType: isArchivedAction ? 'archive' : 'leave',
          entityId: editingLeave.id,
          entityName: updatedLv.employeeName || 'بدون اسم',
          summary: `تعديل سجل (${getLeaveTypeDisplay(updatedLv)}) بتاريخ ${updatedLv.startDate || '—'}${updatedLv.decisionNumber ? ` — قرار ${updatedLv.decisionNumber}` : ''}`,
        });
        if (isArchivedAction && selectedEmployeeId === editingLeave.employeeId) {
          setSelectedEmployeeId(null);
        }
        showToast(
          isArchivedAction
            ? `تم تحديث السجل وترحيل الموظف تلقائياً إلى «أرشيف المنتهية خدماتهم» (${LEAVE_TYPE_LABELS[input.leaveType]}).`
            : dup.warningMessage
              ? 'تم تحديث سجل الإجازة (ملاحظة: التاريخ يتداخل مع سجل آخر لنفس الموظف).'
              : 'تم تحديث سجل الإجازة بنجاح.',
        );
      } else {
        const docRef = await addDoc(collection(db, 'leaves'), {
          ...payload,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const isArchivedAction =
          isSeparationLeaveType(input.leaveType) &&
          input.status !== 'cancelled' &&
          Boolean(employee);
        let nextEmps = employees;
        if (
          employee &&
          input.syncEmployeeStatus &&
          input.leaveType !== 'permission' &&
          !isSeparationLeaveType(input.leaveType) &&
          input.status === 'active'
        ) {
          await updateDoc(doc(db, 'employees', employee.id), {
            employmentStatus: 'on_leave',
            updatedAt: serverTimestamp(),
          });
          nextEmps = employees.map((e) =>
            e.id === employee.id ? { ...e, employmentStatus: 'on_leave' } : e,
          );
        }
        const createdLv: LeaveRecord = {
          id: docRef.id,
          employeeId: String(payload.employeeId || ''),
          employeeName: String(payload.employeeName || ''),
          workId: String(payload.workId || ''),
          civilId: String(payload.civilId || ''),
          department: String(payload.department || ''),
          leaveType: input.leaveType,
          customLeaveType: input.leaveType === 'custom' ? input.customLeaveType.trim() : '',
          startDate: String(payload.startDate || ''),
          endDate: String(payload.endDate || ''),
          daysCount: Number(payload.daysCount || 0),
          permissionTime: input.leaveType === 'permission' ? input.permissionTime.trim() : '',
          decisionNumber: input.decisionNumber.trim(),
          decisionDate: decisionDateClean,
          reason: input.reason.trim(),
          status: input.status,
          ownerId: uid,
        };
        triggerAutoBackup(
          nextEmps,
          [createdLv, ...leaves],
          `إضافة إجازة/إجراء: ${createdLv.employeeName || 'بدون اسم'}`,
        );
        void recordAuditLog({
          user,
          action: isArchivedAction ? 'archive' : 'create',
          entityType: isArchivedAction ? 'archive' : 'leave',
          entityId: docRef.id,
          entityName: createdLv.employeeName || 'بدون اسم',
          summary: `تسجيل (${getLeaveTypeDisplay(createdLv)}) بتاريخ ${createdLv.startDate || '—'}${createdLv.decisionNumber ? ` — قرار ${createdLv.decisionNumber}` : ''}`,
        });
        if (isArchivedAction && employee && selectedEmployeeId === employee.id) {
          setSelectedEmployeeId(null);
        }
        showToast(
          isArchivedAction && employee
            ? `تم تسجيل (${LEAVE_TYPE_LABELS[input.leaveType]}) وترحيل ${employee.fullName || 'الموظف'} تلقائياً إلى «أرشيف المنتهية خدماتهم».`
            : dup.warningMessage
              ? 'تم تسجيل الإجازة (ملاحظة: التاريخ يتداخل مع سجل آخر لنفس الموظف).'
              : 'تم تسجيل الإجازة بنجاح.',
        );
      }
      setLeaveModalOpen(false);
      setEditingLeave(null);
      setPreselectedEmpId(null);
      setLeavePreset(null);
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          editingLeave ? OperationType.UPDATE : OperationType.CREATE,
          'leaves',
        );
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionLeaveStatus = (lv: LeaveRecord, newStatus: LeaveStatus) => {
    if (!canEdit) return;
    const label = newStatus === 'completed' ? 'إنهاء الإجازة ومباشرة الموظف' : 'إلغاء الإجازة';
    setConfirmState({
      title: `${label} — ${lv.employeeName}`,
      description:
        newStatus === 'completed'
          ? 'سيتم تغيير حالة السجل إلى «منتهية» وتحديث حالة الموظف إلى «على رأس عمله» إذا لم تكن لديه إجازات سارية أخرى.'
          : 'سيتم تغيير حالة السجل إلى «ملغاة» ولن يمكن إعادة تفعيله لاحقاً.',
      confirmLabel: newStatus === 'completed' ? 'تأكيد الإنهاء' : 'تأكيد الإلغاء',
      danger: newStatus === 'cancelled',
      action: async () => {
        setSaving(true);
        try {
          await updateDoc(doc(db, 'leaves', lv.id), {
            status: newStatus,
            updatedAt: serverTimestamp(),
          });

          // Sync employee back to active if no other active non-permission leave exists
          let nextEmps = employees;
          if (lv.employeeId && lv.leaveType !== 'permission') {
            const otherActiveLeave = leaves.some(
              (other) =>
                other.id !== lv.id &&
                other.employeeId === lv.employeeId &&
                other.status === 'active' &&
                other.leaveType !== 'permission',
            );
            if (!otherActiveLeave) {
              await updateDoc(doc(db, 'employees', lv.employeeId), {
                employmentStatus: 'active',
                updatedAt: serverTimestamp(),
              });
              nextEmps = employees.map((e) =>
                e.id === lv.employeeId ? { ...e, employmentStatus: 'active' } : e,
              );
            }
          }

          const nextLvs = leaves.map((l) => (l.id === lv.id ? { ...l, status: newStatus } : l));
          triggerAutoBackup(
            nextEmps,
            nextLvs,
            newStatus === 'completed'
              ? `إنهاء إجازة: ${lv.employeeName || 'بدون اسم'}`
              : `إلغاء إجازة: ${lv.employeeName || 'بدون اسم'}`,
          );
          void recordAuditLog({
            user,
            action: 'update',
            entityType: 'leave',
            entityId: lv.id,
            entityName: lv.employeeName || 'بدون اسم',
            summary:
              newStatus === 'completed'
                ? `إنهاء إجازة (${getLeaveTypeDisplay(lv)}) ومباشرة الموظف`
                : `إلغاء سجل إجازة (${getLeaveTypeDisplay(lv)})`,
          });
          showToast(
            newStatus === 'completed' ? 'تم إنهاء الإجازة وتحديث حالة الموظف.' : 'تم إلغاء الإجازة.',
          );
          setConfirmState(null);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `leaves/${lv.id}`);
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const requestDeleteLeave = (lv: LeaveRecord) => {
    if (!canDelete) return;
    setConfirmState({
      title: 'حذف سجل الإجازة',
      description: `هل أنت متأكد من حذف سجل (${getLeaveTypeDisplay(lv)}) للموظف ${lv.employeeName}؟`,
      confirmLabel: 'حذف السجل',
      danger: true,
      action: async () => {
        setSaving(true);
        try {
          await deleteDoc(doc(db, 'leaves', lv.id));
          triggerAutoBackup(
            employees,
            leaves.filter((l) => l.id !== lv.id),
            `حذف سجل إجازة: ${lv.employeeName || 'بدون اسم'}`,
          );
          void recordAuditLog({
            user,
            action: 'delete',
            entityType: 'leave',
            entityId: lv.id,
            entityName: lv.employeeName || 'بدون اسم',
            summary: `حذف سجل (${getLeaveTypeDisplay(lv)}) بتاريخ ${lv.startDate || '—'}`,
          });
          showToast('تم حذف سجل الإجازة بنجاح.');
          setConfirmState(null);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.DELETE, `leaves/${lv.id}`);
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleSeedSampleData = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedSampleHrData(uid);
      showToast('تم تحميل 8 موظفين و6 سجلات إجازات واستئذانات تجريبية.');
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const openAddLeave = (empId?: string) => {
    if (!canEdit) return;
    setEditingLeave(null);
    setPreselectedEmpId(empId || null);
    setLeavePreset(null);
    setLeaveModalOpen(true);
  };

  const handleToggleEmployeeStatus = async (emp: Employee) => {
    if (!canEdit) return;
    const nextStatus: EmploymentStatus = emp.employmentStatus === 'active' ? 'on_leave' : 'active';
    try {
      await updateDoc(doc(db, 'employees', emp.id), {
        employmentStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const nextEmps = employees.map((e) =>
        e.id === emp.id ? { ...e, employmentStatus: nextStatus } : e,
      );
      triggerAutoBackup(
        nextEmps,
        leaves,
        `تغيير حالة ${emp.fullName || 'الموظف'} إلى ${EMPLOYMENT_STATUS_LABELS[nextStatus]}`,
      );
      void recordAuditLog({
        user,
        action: 'update',
        entityType: 'employee',
        entityId: emp.id,
        entityName: emp.fullName || 'بدون اسم',
        summary: `تغيير الحالة الوظيفية إلى «${EMPLOYMENT_STATUS_LABELS[nextStatus]}»`,
      });
      showToast(
        `تم تحديث حالة ${emp.fullName || 'الموظف'} إلى «${EMPLOYMENT_STATUS_LABELS[nextStatus]}».`,
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `employees/${emp.id}`);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  const handleExtendLeave = (lv: LeaveRecord) => {
    if (!lv.endDate) return;
    const d = new Date(`${lv.endDate}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return;
    d.setUTCDate(d.getUTCDate() + 1);
    const nextDay = d.toISOString().slice(0, 10);
    setEditingLeave(null);
    setPreselectedEmpId(null);
    setLeavePreset({
      employeeId: lv.employeeId,
      leaveType: 'extension',
      startDate: nextDay,
      endDate: nextDay,
      reason: `تمديد لإجازة (${getLeaveTypeDisplay(lv)}) المنتهية في ${lv.endDate}`,
    });
    setLeaveModalOpen(true);
  };

  const handleArchiveEmployee = (empId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setEditingLeave(null);
    setPreselectedEmpId(empId);
    setLeavePreset({
      employeeId: empId,
      leaveType: 'resignation',
      startDate: today,
      endDate: today,
    });
    setLeaveModalOpen(true);
  };

  const handleReinstateEmployee = (sepLeave: LeaveRecord) => {
    if (!canEdit) return;
    setConfirmState({
      title: `إعادة الموظف للخدمة — ${sepLeave.employeeName}`,
      description: `سيتم إلغاء سجل (${getLeaveTypeDisplay(sepLeave)}) وإعادة الموظف تلقائياً إلى كشف «بيانات الموظفين» بحالة «على رأس عمله».`,
      confirmLabel: 'إعادة للخدمة',
      action: async () => {
        setSaving(true);
        try {
          await updateDoc(doc(db, 'leaves', sepLeave.id), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });

          let nextEmps = employees;
          if (sepLeave.employeeId) {
            await updateDoc(doc(db, 'employees', sepLeave.employeeId), {
              employmentStatus: 'active',
              updatedAt: serverTimestamp(),
            });
            nextEmps = employees.map((e) =>
              e.id === sepLeave.employeeId ? { ...e, employmentStatus: 'active' } : e,
            );
          }

          const nextLvs = leaves.map((l) =>
            l.id === sepLeave.id ? { ...l, status: 'cancelled' as LeaveStatus } : l,
          );
          triggerAutoBackup(
            nextEmps,
            nextLvs,
            `إعادة للخدمة: ${sepLeave.employeeName || 'بدون اسم'}`,
          );
          void recordAuditLog({
            user,
            action: 'update',
            entityType: 'archive',
            entityId: sepLeave.id,
            entityName: sepLeave.employeeName || 'بدون اسم',
            summary: `إعادة الموظف للخدمة وإلغاء سجل (${getLeaveTypeDisplay(sepLeave)})`,
          });
          showToast(
            `تمت إعادة ${sepLeave.employeeName || 'الموظف'} إلى كشف بيانات الموظفين بنجاح.`,
          );
          setConfirmState(null);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.UPDATE, `leaves/${sepLeave.id}`);
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleEditSeparationRecord = (sepLeave: LeaveRecord) => {
    if (!canEdit) return;
    setEditingLeave(sepLeave);
    setPreselectedEmpId(null);
    setLeavePreset(null);
    setLeaveModalOpen(true);
  };

  const handleQuickUpdateSeparationType = async (
    sepLeave: LeaveRecord,
    newType: SeparationLeaveType,
  ) => {
    if (!canEdit || sepLeave.leaveType === newType) return;

    const dup = checkDuplicateLeave(
      {
        employeeId: sepLeave.employeeId,
        leaveType: newType,
        customLeaveType: '',
        startDate: sepLeave.startDate,
        endDate: sepLeave.endDate,
        permissionTime: '',
        status: sepLeave.status,
      },
      leaves,
      sepLeave.id,
    );
    if (dup.blockingMessage) {
      showToast(dup.blockingMessage);
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'leaves', sepLeave.id), {
        leaveType: newType,
        updatedAt: serverTimestamp(),
      });
      const nextLvs = leaves.map((l) =>
        l.id === sepLeave.id ? { ...l, leaveType: newType } : l,
      );
      triggerAutoBackup(
        employees,
        nextLvs,
        `تعديل نوع الترحيل: ${sepLeave.employeeName || 'بدون اسم'} إلى ${LEAVE_TYPE_LABELS[newType]}`,
      );
      void recordAuditLog({
        user,
        action: 'update',
        entityType: 'archive',
        entityId: sepLeave.id,
        entityName: sepLeave.employeeName || 'بدون اسم',
        summary: `تغيير نوع الترحيل إلى «${LEAVE_TYPE_LABELS[newType]}»`,
      });
      showToast(
        `تم تعديل نوع الترحيل للموظف «${sepLeave.employeeName || 'بدون اسم'}» إلى «${LEAVE_TYPE_LABELS[newType]}».`,
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `leaves/${sepLeave.id}`);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickFilterEmployees = (filter: OverviewQuickFilter) => {
    setEmpSearch('');
    setEmpDeptFilter('all');
    setEmpNationalityFilter('all');
    setEmpGradeFilter('all');
    if (filter === 'active') {
      setEmpStatusFilter('active');
      setEmpAllowanceFilter('all');
    } else if (filter === 'on_leave') {
      setEmpStatusFilter('on_leave');
      setEmpAllowanceFilter('all');
    } else if (filter === 'shift') {
      setEmpStatusFilter('all');
      setEmpAllowanceFilter('shift');
    } else if (filter === 'site') {
      setEmpStatusFilter('all');
      setEmpAllowanceFilter('site');
    } else {
      setEmpStatusFilter('all');
      setEmpAllowanceFilter('all');
    }
    setActiveTab('employees');
  };

  const handleSelectDepartment = (dept: string) => {
    setEmpSearch('');
    setEmpStatusFilter('all');
    setEmpNationalityFilter('all');
    setEmpGradeFilter('all');
    setEmpAllowanceFilter('all');
    setEmpDeptFilter(dept);
    setActiveTab('employees');
  };

  const handleSelectNationality = (nationality: string) => {
    setEmpSearch('');
    setEmpStatusFilter('all');
    setEmpDeptFilter('all');
    setEmpGradeFilter('all');
    setEmpAllowanceFilter('all');
    setEmpNationalityFilter(nationality);
    setActiveTab('employees');
  };

  const handleSelectGrade = (grade: string) => {
    setEmpSearch('');
    setEmpStatusFilter('all');
    setEmpDeptFilter('all');
    setEmpNationalityFilter('all');
    setEmpAllowanceFilter('all');
    setEmpGradeFilter(grade);
    setActiveTab('employees');
  };

  const handlePrintAllowanceRoster = (kind: 'shift' | 'site') => {
    const roster = activeEmployees
      .filter((e) => (kind === 'shift' ? e.shiftAllowance : e.siteAllowance))
      .sort(compareEmployeesByJobRank);
    if (roster.length === 0) {
      showToast(
        kind === 'shift'
          ? 'لا يوجد موظفون مستحقون لبدل النوبة حالياً.'
          : 'لا يوجد موظفون مستحقون لبدل الموقع حالياً.',
      );
      return;
    }
    setPrintMode({
      type: 'employees',
      titleOverride: kind === 'shift' ? 'كشف مستحقي بدل النوبة' : 'كشف مستحقي بدل الموقع',
      employeesOverride: roster,
      filterSummary:
        kind === 'shift'
          ? `كشف خاص بمستحقي بدل النوبة (${roster.length} موظف)`
          : `كشف خاص بمستحقي بدل الموقع (${roster.length} موظف)`,
    });
  };

  const handleSaveUserRole = async (input: {
    email: string;
    displayName: string;
    role: UserRole;
  }) => {
    if (!uid || !isAdminUser) return;
    const emailClean = input.email.trim().toLowerCase();
    const docId = emailToRoleDocId(emailClean);
    const existing = roleRecords.find((r) => r.id === docId);
    setSaving(true);
    try {
      const displayClean = input.displayName.trim().slice(0, 120);
      if (existing) {
        await updateDoc(doc(db, 'user_roles', docId), {
          displayName: displayClean,
          role: input.role,
          updatedAt: serverTimestamp(),
        });
      } else {
        const payload: Record<string, unknown> = {
          email: emailClean,
          role: input.role,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (displayClean) payload.displayName = displayClean;
        await setDoc(doc(db, 'user_roles', docId), payload);
      }
      void recordAuditLog({
        user,
        action: 'role_change',
        entityType: 'user_role',
        entityId: docId,
        entityName: displayClean || emailClean,
        summary: existing
          ? `تغيير صلاحية (${emailClean}) إلى «${ROLE_LABELS[input.role]}»`
          : `إضافة مستخدم جديد (${emailClean}) بصلاحية «${ROLE_LABELS[input.role]}»`,
      });
      showToast(
        existing
          ? `تم تحديث صلاحية «${emailClean}» إلى ${ROLE_LABELS[input.role]}.`
          : `تمت إضافة «${emailClean}» بصلاحية ${ROLE_LABELS[input.role]}.`,
      );
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          `user_roles/${docId}`,
        );
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setSaving(false);
    }
  };

  const requestRemoveUserRole = (record: UserRoleRecord) => {
    if (!isAdminUser) return;
    setConfirmState({
      title: `إزالة صلاحية المستخدم`,
      description: `سيتم إلغاء وصول «${record.displayName || record.email}» (${record.email}) إلى البرنامج فوراً.`,
      confirmLabel: 'إزالة الصلاحية',
      danger: true,
      action: async () => {
        setSaving(true);
        try {
          await deleteDoc(doc(db, 'user_roles', record.id));
          void recordAuditLog({
            user,
            action: 'role_change',
            entityType: 'user_role',
            entityId: record.id,
            entityName: record.displayName || record.email,
            summary: `إزالة وصول المستخدم (${record.email}) من البرنامج`,
          });
          showToast(`تمت إزالة صلاحية «${record.email}» بنجاح.`);
          setConfirmState(null);
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.DELETE, `user_roles/${record.id}`);
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleExportBackup = () => {
    const payload = buildBackupPayload(employees, leaves, 'نسخة احتياطية يدوية');
    downloadBackupPayload(payload, false);
    if (uid) {
      const updated = pushLocalSnapshot(uid, payload);
      setLocalSnapshots(updated);
    }
    showToast('تم تحميل النسخة الاحتياطية الكاملة (JSON) بنجاح.');
  };

  const handleExportExcelBackup = () => {
    exportFullBackupExcel(employees, leaves);
    showToast('تم تحميل النسخة الاحتياطية الشاملة (Excel) بنجاح.');
  };

  const handleChangeBackupSettings = (next: BackupSettings) => {
    setBackupSettings(next);
    if (uid) saveBackupSettings(uid, next);
  };

  const handleImportEmployeesFromExcel = async (rows: EmployeeInput[]) => {
    if (!uid || !canEdit || rows.length === 0) return;
    setImportingExcel(true);
    try {
      const created: Employee[] = [];
      const chunkSize = 200;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const row of chunk) {
          const sanitized = sanitizeEmployeePayload(row);
          const docRef = doc(collection(db, 'employees'));
          batch.set(docRef, {
            ...sanitized,
            ownerId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          created.push({
            id: docRef.id,
            fullName: String(sanitized.fullName || ''),
            fileNumber: typeof sanitized.fileNumber === 'string' ? sanitized.fileNumber : '',
            workId: String(sanitized.workId || ''),
            civilId: String(sanitized.civilId || ''),
            jobTitle: String(sanitized.jobTitle || ''),
            nationality: typeof sanitized.nationality === 'string' ? sanitized.nationality : '',
            grade: typeof sanitized.grade === 'string' ? sanitized.grade : '',
            hireDate: String(sanitized.hireDate || ''),
            phone: String(sanitized.phone || ''),
            department: String(sanitized.department || ''),
            employmentStatus: (sanitized.employmentStatus as EmploymentStatus) || 'active',
            shiftAllowance: Boolean(sanitized.shiftAllowance),
            siteAllowance: Boolean(sanitized.siteAllowance),
            notes: typeof sanitized.notes === 'string' ? sanitized.notes : '',
            ownerId: uid,
          });
        }
        await batch.commit();
      }
      triggerAutoBackup(
        [...employees, ...created],
        leaves,
        `استيراد Excel: ${created.length} موظف`,
      );
      void recordAuditLog({
        user,
        action: 'import',
        entityType: 'employee',
        entityId: 'excel_import',
        entityName: 'استيراد Excel',
        summary: `استيراد (${created.length}) موظف من ملف Excel`,
      });
      setExcelImportOpen(false);
      showToast(`تم استيراد (${created.length}) موظف من ملف Excel بنجاح.`);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, 'employees');
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setImportingExcel(false);
    }
  };

  const handleUpdateEmployeesFromExcel = async (updates: MatchedUpdateRow[]) => {
    if (!uid || !canEdit || updates.length === 0) return;
    setImportingExcel(true);
    try {
      saveSafetySnapshotBeforeDelete(`نسخة أمان قبل تحديث Excel (${updates.length} موظف)`);
      const chunkSize = 200;
      const updatedMap = new Map<string, Partial<Employee>>();
      let appliedCount = 0;

      for (let i = 0; i < updates.length; i += chunkSize) {
        const chunk = updates.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        let opsInBatch = 0;

        for (const row of chunk) {
          if (!row.matchedEmployee || row.changedFields.length === 0) continue;
          const patchData: Record<string, string | boolean | ReturnType<typeof serverTimestamp>> = {};
          const localPatch: Partial<Employee> = {};

          if (row.patch.fullName !== undefined) {
            const v = row.patch.fullName.trim().slice(0, 120);
            patchData.fullName = v;
            localPatch.fullName = v;
          }
          if (row.patch.fileNumber !== undefined) {
            const v = row.patch.fileNumber.trim().slice(0, 40);
            patchData.fileNumber = v;
            localPatch.fileNumber = v;
          }
          if (row.patch.workId !== undefined) {
            const v = row.patch.workId.trim().slice(0, 40);
            patchData.workId = v;
            localPatch.workId = v;
          }
          if (row.patch.civilId !== undefined) {
            const v = row.patch.civilId.replace(/[^0-9]/g, '').slice(0, 20);
            patchData.civilId = v;
            localPatch.civilId = v;
          }
          if (row.patch.jobTitle !== undefined) {
            const v = row.patch.jobTitle.trim().slice(0, 100);
            patchData.jobTitle = v;
            localPatch.jobTitle = v;
          }
          if (row.patch.nationality !== undefined) {
            const v = row.patch.nationality.trim().slice(0, 60);
            patchData.nationality = v;
            localPatch.nationality = v;
          }
          if (row.patch.grade !== undefined) {
            const v = row.patch.grade.trim().slice(0, 60);
            patchData.grade = v;
            localPatch.grade = v;
          }
          if (row.patch.department !== undefined) {
            const v = row.patch.department.trim().slice(0, 100);
            patchData.department = v;
            localPatch.department = v;
          }
          if (row.patch.hireDate !== undefined) {
            const v = row.patch.hireDate.trim();
            if (v === '' || /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v)) {
              patchData.hireDate = v;
              localPatch.hireDate = v;
            }
          }
          if (row.patch.phone !== undefined) {
            const v = row.patch.phone.trim().slice(0, 24);
            patchData.phone = v;
            localPatch.phone = v;
          }
          if (row.patch.notes !== undefined) {
            const v = row.patch.notes.trim().slice(0, 500);
            patchData.notes = v;
            localPatch.notes = v;
          }
          if (row.patch.employmentStatus !== undefined) {
            patchData.employmentStatus = row.patch.employmentStatus;
            localPatch.employmentStatus = row.patch.employmentStatus;
          }
          if (row.patch.shiftAllowance !== undefined) {
            patchData.shiftAllowance = Boolean(row.patch.shiftAllowance);
            localPatch.shiftAllowance = Boolean(row.patch.shiftAllowance);
          }
          if (row.patch.siteAllowance !== undefined) {
            patchData.siteAllowance = Boolean(row.patch.siteAllowance);
            localPatch.siteAllowance = Boolean(row.patch.siteAllowance);
          }

          if (Object.keys(patchData).length === 0) continue;
          patchData.updatedAt = serverTimestamp();
          batch.update(doc(db, 'employees', row.matchedEmployee.id), patchData);
          updatedMap.set(row.matchedEmployee.id, localPatch);
          opsInBatch += 1;
          appliedCount += 1;
        }

        if (opsInBatch > 0) {
          await batch.commit();
        }
      }

      const nextEmps = employees.map((e) => {
        const p = updatedMap.get(e.id);
        return p ? { ...e, ...p } : e;
      });
      triggerAutoBackup(nextEmps, leaves, `تحديث بيانات من Excel: ${appliedCount} موظف`);
      void recordAuditLog({
        user,
        action: 'bulk_update',
        entityType: 'employee',
        entityId: 'excel_update',
        entityName: 'تحديث Excel',
        summary: `تحديث ومطابقة بيانات (${appliedCount}) موظف من ملف Excel`,
      });
      setExcelImportOpen(false);
      showToast(
        `تم تحديث بيانات (${appliedCount}) موظف بنجاح دون إضافة أي أسماء مكررة.`,
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, 'employees');
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setImportingExcel(false);
    }
  };

  const requestRestoreBackup = (payload: BackupPayload, label: string) => {
    if (!canDelete) return;
    setConfirmState({
      title: 'استعادة نسخة احتياطية',
      description: `سيتم فحص ملف «${label}» (${payload.employeesCount} موظف، ${payload.leavesCount} سجل إجازة) وإضافة أي سجلات غير موجودة حالياً دون حذف أو تكرار بياناتك الحالية.`,
      confirmLabel: 'بدء الاستعادة',
      action: async () => {
        if (!uid) return;
        setRestoring(true);
        setSaving(true);
        try {
          const existingEmpIds = new Set(employees.map((e) => e.id));
          const existingWorkIds = new Set(
            employees.map((e) => e.workId.trim().toLowerCase()).filter(Boolean),
          );
          const existingCivilIds = new Set(
            employees.map((e) => e.civilId.trim()).filter(Boolean),
          );

          const empIdMap = new Map<string, string>();
          for (const e of employees) {
            empIdMap.set(e.id, e.id);
          }

          const empsToCreate: { emp: Employee; ref: ReturnType<typeof doc> }[] = [];
          for (const item of payload.employees) {
            const wLower = item.workId.trim().toLowerCase();
            const cTrim = item.civilId.trim();
            if (existingEmpIds.has(item.id)) {
              empIdMap.set(item.id, item.id);
              continue;
            }
            const dupByWork = wLower ? employees.find((e) => e.workId.trim().toLowerCase() === wLower) : undefined;
            if (dupByWork) {
              empIdMap.set(item.id, dupByWork.id);
              continue;
            }
            const dupByCivil = cTrim ? employees.find((e) => e.civilId.trim() === cTrim) : undefined;
            if (dupByCivil) {
              empIdMap.set(item.id, dupByCivil.id);
              continue;
            }
            if ((wLower && existingWorkIds.has(wLower)) || (cTrim && existingCivilIds.has(cTrim))) {
              continue;
            }
            const ref = doc(collection(db, 'employees'));
            empIdMap.set(item.id, ref.id);
            if (wLower) existingWorkIds.add(wLower);
            if (cTrim) existingCivilIds.add(cTrim);
            empsToCreate.push({
              ref,
              emp: {
                id: ref.id,
                fullName: item.fullName,
                fileNumber: item.fileNumber || '',
                workId: item.workId,
                civilId: item.civilId,
                jobTitle: item.jobTitle,
                nationality: item.nationality || '',
                grade: item.grade || '',
                hireDate: item.hireDate,
                phone: item.phone,
                department: item.department,
                employmentStatus: item.employmentStatus,
                shiftAllowance: item.shiftAllowance,
                siteAllowance: item.siteAllowance,
                notes: item.notes || '',
                ownerId: uid,
              },
            });
          }

          // Commit employees first so firestore.rules exists() check passes for linked leaves
          for (let i = 0; i < empsToCreate.length; i += 200) {
            const chunk = empsToCreate.slice(i, i + 200);
            const batch = writeBatch(db);
            for (const { ref, emp } of chunk) {
              const docData: Record<string, unknown> = {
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
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              if (emp.fileNumber) docData.fileNumber = emp.fileNumber;
              if (emp.nationality) docData.nationality = emp.nationality;
              if (emp.grade) docData.grade = emp.grade;
              if (emp.notes) docData.notes = emp.notes;
              batch.set(ref, docData);
            }
            await batch.commit();
          }

          const existingLeaveFingerprints = new Set(
            leaves.map(
              (lv) =>
                `${lv.employeeId}|${lv.leaveType}|${lv.customLeaveType || ''}|${lv.startDate}|${lv.endDate}|${lv.decisionNumber || ''}`,
            ),
          );

          const leavesToCreate: { lv: LeaveRecord; ref: ReturnType<typeof doc> }[] = [];
          for (const item of payload.leaves) {
            const mappedEmpId = item.employeeId ? empIdMap.get(item.employeeId) || '' : '';
            const fp = `${mappedEmpId}|${item.leaveType}|${item.customLeaveType || ''}|${item.startDate}|${item.endDate}|${item.decisionNumber || ''}`;
            if (existingLeaveFingerprints.has(fp)) continue;
            existingLeaveFingerprints.add(fp);
            const ref = doc(collection(db, 'leaves'));
            leavesToCreate.push({
              ref,
              lv: {
                id: ref.id,
                employeeId: mappedEmpId,
                employeeName: item.employeeName,
                workId: item.workId,
                civilId: item.civilId,
                department: item.department,
                leaveType: item.leaveType,
                customLeaveType: item.customLeaveType || '',
                startDate: item.startDate,
                endDate: item.endDate,
                daysCount: item.daysCount,
                permissionTime: item.permissionTime || '',
                decisionNumber: item.decisionNumber || '',
                decisionDate: item.decisionDate || '',
                reason: item.reason || '',
                status: item.status,
                ownerId: uid,
              },
            });
          }

          for (let i = 0; i < leavesToCreate.length; i += 200) {
            const chunk = leavesToCreate.slice(i, i + 200);
            const batch = writeBatch(db);
            for (const { ref, lv } of chunk) {
              const docData: Record<string, unknown> = {
                employeeId: lv.employeeId,
                employeeName: lv.employeeName,
                workId: lv.workId,
                civilId: lv.civilId,
                department: lv.department,
                leaveType: lv.leaveType,
                startDate: lv.startDate,
                endDate: lv.endDate,
                daysCount: lv.daysCount,
                status: lv.status,
                ownerId: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              if (lv.leaveType === 'custom') docData.customLeaveType = lv.customLeaveType || '';
              if (lv.leaveType === 'permission' && lv.permissionTime) {
                docData.permissionTime = lv.permissionTime;
              }
              if (lv.decisionNumber) docData.decisionNumber = lv.decisionNumber;
              if (lv.decisionDate) docData.decisionDate = lv.decisionDate;
              if (lv.reason) docData.reason = lv.reason;
              batch.set(ref, docData);
            }
            await batch.commit();
          }

          triggerAutoBackup(
            [...employees, ...empsToCreate.map((x) => x.emp)],
            [...leavesToCreate.map((x) => x.lv), ...leaves],
            `استعادة نسخة: +${empsToCreate.length} موظف، +${leavesToCreate.length} إجازة`,
          );
          void recordAuditLog({
            user,
            action: 'restore',
            entityType: 'backup',
            entityId: 'backup_restore',
            entityName: label,
            summary: `استعادة نسخة احتياطية (+${empsToCreate.length} موظف و+${leavesToCreate.length} إجازة)`,
          });
          setConfirmState(null);
          showToast(
            `اكتملت الاستعادة: تمت إضافة (${empsToCreate.length}) موظف و(${leavesToCreate.length}) سجل إجازة.`,
          );
        } catch (error) {
          try {
            handleFirestoreError(error, OperationType.CREATE, 'employees');
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        } finally {
          setRestoring(false);
          setSaving(false);
        }
      },
    });
  };

  // Global productivity keyboard shortcuts
  useEffect(() => {
    if (!uid || loadingData) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (printMode) {
          setPrintMode(null);
          return;
        }
        if (saving) return;
        if (confirmState) {
          setConfirmState(null);
          return;
        }
        if (employeeModalOpen) {
          setEmployeeModalOpen(false);
          setEditingEmployee(null);
          return;
        }
        if (leaveModalOpen) {
          setLeaveModalOpen(false);
          setEditingLeave(null);
          setPreselectedEmpId(null);
          setLeavePreset(null);
          return;
        }
        if (selectedEmployeeId) {
          setSelectedEmployeeId(null);
          return;
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        }
        return;
      }

      const anyOverlayOpen = Boolean(
        printMode || confirmState || employeeModalOpen || leaveModalOpen,
      );

      // Ctrl/Cmd + K or "/" focuses search bar
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (anyOverlayOpen) return;
        e.preventDefault();
        const selector =
          activeTab === 'leaves'
            ? '[data-quick-search="leaves"]'
            : activeTab === 'archive'
              ? '[data-quick-search="archive"]'
              : '[data-quick-search="employees"]';
        const el = document.querySelector<HTMLInputElement>(selector);
        if (el) {
          el.focus();
          el.select();
        } else {
          setActiveTab('employees');
          window.requestAnimationFrame(() => {
            window.setTimeout(() => {
              const empEl = document.querySelector<HTMLInputElement>(
                '[data-quick-search="employees"]',
              );
              empEl?.focus();
            }, 30);
          });
        }
        return;
      }

      if (e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (anyOverlayOpen) return;
        e.preventDefault();
        const selector =
          activeTab === 'leaves'
            ? '[data-quick-search="leaves"]'
            : activeTab === 'archive'
              ? '[data-quick-search="archive"]'
              : '[data-quick-search="employees"]';
        const el = document.querySelector<HTMLInputElement>(selector);
        if (el) {
          el.focus();
          el.select();
        } else {
          setActiveTab('employees');
          window.requestAnimationFrame(() => {
            window.setTimeout(() => {
              const empEl = document.querySelector<HTMLInputElement>(
                '[data-quick-search="employees"]',
              );
              empEl?.focus();
            }, 30);
          });
        }
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && !anyOverlayOpen && canEdit) {
        const lower = e.key.toLowerCase();
        if (lower === 'n') {
          e.preventDefault();
          setEditingEmployee(null);
          setEmployeeModalOpen(true);
        } else if (lower === 'l') {
          e.preventDefault();
          openAddLeave();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    uid,
    loadingData,
    activeTab,
    printMode,
    confirmState,
    employeeModalOpen,
    leaveModalOpen,
    selectedEmployeeId,
    mobileMenuOpen,
    saving,
    canEdit,
  ]);

  // ---------- Auth Gate ----------

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center" dir="rtl">
        <p className="text-sm font-medium text-slate-500">جارٍ التحقق من الجلسة...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (userRole === 'loading') {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center" dir="rtl">
        <p className="text-sm font-medium text-slate-500">جارٍ التحقق من صلاحيات الحساب...</p>
      </div>
    );
  }

  if (userRole === 'unauthorized') {
    return (
      <div
        className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-4"
        dir="rtl"
      >
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#0E2439]">ليس لديك صلاحية للوصول</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              هذا الحساب غير مسجل ضمن المستخدمين المصرح لهم بدخول برنامج شئون الموظفين. يرجى التواصل
              مع مدير النظام لإضافة بريدك الإلكتروني وتحديد صلاحيتك.
            </p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700" dir="ltr">
            {user.email || '—'}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0E2439] hover:bg-[#16334F] rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  const navItems: {
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'لوحة المتابعة', mobileLabel: 'الرئيسية', icon: LayoutDashboard },
    {
      id: 'employees',
      label: 'بيانات الموظفين',
      mobileLabel: 'الموظفين',
      icon: Users,
      count: activeEmployees.length,
    },
    {
      id: 'leaves',
      label: 'قائمة الإجازات',
      mobileLabel: 'الإجازات',
      icon: CalendarDays,
      count: leaves.length,
    },
    {
      id: 'archive',
      label: 'أرشيف المنتهية خدماتهم',
      mobileLabel: 'الأرشيف',
      icon: Archive,
      count: archivedRecords.length,
    },
    { id: 'backup', label: 'النسخ الاحتياطي', mobileLabel: 'النسخ', icon: DatabaseBackup },
    ...(isAdminUser
      ? [
          {
            id: 'team' as ActiveTab,
            label: 'المستخدمون والسجل',
            mobileLabel: 'الفريق',
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  const pageTitle =
    activeTab === 'overview'
      ? 'لوحة المتابعة'
      : activeTab === 'employees'
        ? 'بيانات الموظفين والبدلات'
        : activeTab === 'leaves'
          ? 'سجل الإجازات والاستئذانات'
          : activeTab === 'archive'
            ? 'أرشيف المنتهية خدماتهم'
            : activeTab === 'team'
              ? 'إدارة المستخدمين وسجل التعديلات'
              : 'النسخ الاحتياطي والاستيراد';

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex" dir="rtl">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Right Navigation Sidebar (260px fixed) */}
      <aside
        className={`fixed lg:sticky top-0 right-0 z-40 h-screen w-[260px] shrink-0 bg-[#0E2439] text-white flex flex-col justify-between transition-transform duration-200 no-print ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Official Identity */}
          <div className="px-5 py-6 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {!emblemFailed ? (
                <img
                  src={APP_ICON_URL}
                  alt="أيقونة برنامج شئون الموظفين"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemFailed(true)}
                  className="w-12 h-12 rounded-xl object-cover ring-1 ring-white/20 shadow-sm shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-lg bg-[#9E7B3B] text-white flex items-center justify-center font-bold shrink-0">
                  إ
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] text-[#E5CF97] font-medium truncate">وزارة الإعلام</p>
                <p className="text-sm font-bold text-white truncate">إدارة الخدمات العامة</p>
                <p className="text-[11px] text-slate-300 font-medium truncate mt-0.5">
                  برنامج شئون الموظفين
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="إغلاق القائمة"
              className="lg:hidden p-1.5 text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1 mt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#16334F] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${active ? 'text-[#E5CF97]' : 'text-slate-400'}`}
                    />
                    {item.label}
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-xs tabular-nums ${
                        active ? 'text-[#E5CF97]' : 'text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Direct Print Shortcuts */}
          <div className="px-4 mt-6 pt-5 border-t border-white/10">
            <p className="px-2 text-[11px] font-medium text-slate-400 mb-2">التقارير المطبوعة</p>
            <button
              type="button"
              disabled={activeEmployees.length === 0}
              onClick={() => {
                setMobileMenuOpen(false);
                setPrintMode({ type: 'employees', filterSummary: employeeFilterSummary });
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-200 hover:bg-white/5 rounded-lg disabled:opacity-40 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#E5CF97]" />
              طباعة تقرير الموظفين
            </button>
            <button
              type="button"
              disabled={leaves.length === 0}
              onClick={() => {
                setMobileMenuOpen(false);
                setPrintMode({ type: 'leaves', filterSummary: leaveFilterSummary });
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-200 hover:bg-white/5 rounded-lg disabled:opacity-40 whitespace-nowrap mt-0.5"
            >
              <Printer className="w-3.5 h-3.5 text-[#E5CF97]" />
              طباعة كشف الإجازات
            </button>

            <div className="mt-4">
              <PWAInstallButton variant="sidebar" />
            </div>
          </div>
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user.displayName || 'مستخدم النظام'}
              </p>
              <p className="text-[11px] text-slate-400 truncate" dir="ltr">
                {user.email}
              </p>
              <span className="inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-white/10 text-[#E5CF97]">
                {ROLE_LABELS[userRole]}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="pt-2.5 border-t border-white/10 text-[10px] text-center">
            <p className="text-[#E5CF97] font-semibold tracking-wide" dir="ltr">
              © GHASSAN ALESSA
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col no-print">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white border-b border-slate-200 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح القائمة"
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                شؤون الموظفين
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="text-sm sm:text-lg font-bold text-[#0E2439] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LeaveAlertsPopover
              alerts={leaveAlerts}
              canEdit={canEdit}
              onCompleteLeave={(lv) => handleTransitionLeaveStatus(lv, 'completed')}
              onViewAllAlerts={() => {
                setLeaveExpiringOnly(true);
                setLeaveStatusFilter('all');
                setLeaveTypeFilter('all');
                setActiveTab('leaves');
              }}
            />
            <div className="hidden sm:block">
              <PWAInstallButton variant="header" />
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingEmployee(null);
                  setEmployeeModalOpen(true);
                }}
                className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] whitespace-nowrap"
              >
                + موظف جديد
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : activeTab === 'overview' ? (
            <OverviewView
              employees={activeEmployees}
              leaves={leaves}
              alerts={leaveAlerts}
              archivedCount={archivedRecords.length}
              seeding={seeding}
              canEdit={canEdit}
              onNavigate={setActiveTab}
              onQuickFilterEmployees={handleQuickFilterEmployees}
              onSelectDepartment={handleSelectDepartment}
              onSelectNationality={handleSelectNationality}
              onSelectGrade={handleSelectGrade}
              onAddEmployee={() => {
                setEditingEmployee(null);
                setEmployeeModalOpen(true);
              }}
              onAddLeave={() => openAddLeave()}
              onPrintEmployees={() =>
                setPrintMode({ type: 'employees', filterSummary: employeeFilterSummary })
              }
              onPrintAllowanceRoster={handlePrintAllowanceRoster}
              onExportBackup={handleExportBackup}
              onSelectEmployee={(emp) => setSelectedEmployeeId(emp.id)}
              onCompleteLeave={(lv) => handleTransitionLeaveStatus(lv, 'completed')}
              onOpenExpiringLeaves={() => {
                setLeaveExpiringOnly(true);
                setLeaveStatusFilter('all');
                setLeaveTypeFilter('all');
                setActiveTab('leaves');
              }}
              onSeedSampleData={handleSeedSampleData}
            />
          ) : activeTab === 'employees' ? (
            <EmployeesView
              employees={activeEmployees}
              filteredEmployees={filteredEmployees}
              departments={departments}
              nationalities={nationalities}
              grades={grades}
              search={empSearch}
              statusFilter={empStatusFilter}
              departmentFilter={empDeptFilter}
              nationalityFilter={empNationalityFilter}
              gradeFilter={empGradeFilter}
              allowanceFilter={empAllowanceFilter}
              sortKey={empSortKey}
              seeding={seeding}
              canEdit={canEdit}
              canDelete={canDelete}
              onSearchChange={setEmpSearch}
              onStatusFilterChange={setEmpStatusFilter}
              onDepartmentFilterChange={setEmpDeptFilter}
              onNationalityFilterChange={setEmpNationalityFilter}
              onGradeFilterChange={setEmpGradeFilter}
              onAllowanceFilterChange={setEmpAllowanceFilter}
              onSortKeyChange={setEmpSortKey}
              onResetFilters={() => {
                setEmpSearch('');
                setEmpStatusFilter('all');
                setEmpDeptFilter('all');
                setEmpNationalityFilter('all');
                setEmpGradeFilter('all');
                setEmpAllowanceFilter('all');
                setEmpSortKey('title_rank');
              }}
              onAddEmployee={() => {
                setEditingEmployee(null);
                setEmployeeModalOpen(true);
              }}
              onViewEmployee={(emp) => setSelectedEmployeeId(emp.id)}
              onEditEmployee={(emp) => {
                setEditingEmployee(emp);
                setEmployeeModalOpen(true);
              }}
              onDeleteEmployee={requestDeleteEmployee}
              onAddLeaveForEmployee={(empId) => openAddLeave(empId)}
              onToggleEmployeeStatus={(emp) => {
                void handleToggleEmployeeStatus(emp);
              }}
              onNotify={showToast}
              onPrintReport={() =>
                setPrintMode({ type: 'employees', filterSummary: employeeFilterSummary })
              }
              onPrintAllowanceRoster={handlePrintAllowanceRoster}
              onExportExcel={(format) => {
                exportEmployeesExcel(filteredEmployees, format);
                showToast(
                  format === 'xls'
                    ? 'تم تصدير ملف Excel الكلاسيكي (.xls) بنجاح.'
                    : 'تم تصدير ملف Excel الحديث (.xlsx) بنجاح.',
                );
              }}
              onExportCsv={() => {
                exportEmployeesCsv(filteredEmployees);
                showToast('تم تصدير ملف CSV بنجاح.');
              }}
              onExportPdf={() =>
                setPrintMode({
                  type: 'employees',
                  filterSummary: employeeFilterSummary,
                  autoPdf: true,
                })
              }
              onImportExcel={canEdit ? () => setExcelImportOpen(true) : undefined}
              onDeleteAllEmployees={canDelete ? requestDeleteAllEmployees : undefined}
              onSeedSampleData={handleSeedSampleData}
            />
          ) : activeTab === 'leaves' ? (
            <LeavesView
              employees={employees}
              leaves={leaves}
              filteredLeaves={filteredLeaves}
              expiringCount={leaveAlerts.length}
              expiringOnly={leaveExpiringOnly}
              search={leaveSearch}
              typeFilter={leaveTypeFilter}
              statusFilter={leaveStatusFilter}
              canEdit={canEdit}
              canDelete={canDelete}
              onSearchChange={setLeaveSearch}
              onTypeFilterChange={setLeaveTypeFilter}
              onStatusFilterChange={setLeaveStatusFilter}
              onExpiringOnlyChange={setLeaveExpiringOnly}
              onResetFilters={() => {
                setLeaveSearch('');
                setLeaveTypeFilter('all');
                setLeaveStatusFilter('all');
                setLeaveExpiringOnly(false);
              }}
              onAddLeave={() => openAddLeave()}
              onEditLeave={(lv) => {
                setEditingLeave(lv);
                setLeavePreset(null);
                setLeaveModalOpen(true);
              }}
              onExtendLeave={handleExtendLeave}
              onTransitionStatus={handleTransitionLeaveStatus}
              onDeleteLeave={requestDeleteLeave}
              onPrintReport={() =>
                setPrintMode({ type: 'leaves', filterSummary: leaveFilterSummary })
              }
              onExportExcel={(format) => {
                exportLeavesExcel(filteredLeaves, format);
                showToast(
                  format === 'xls'
                    ? 'تم تصدير كشف الإجازات Excel الكلاسيكي (.xls) بنجاح.'
                    : 'تم تصدير كشف الإجازات Excel الحديث (.xlsx) بنجاح.',
                );
              }}
              onExportCsv={() => {
                exportLeavesCsv(filteredLeaves);
                showToast('تم تصدير كشف الإجازات CSV بنجاح.');
              }}
              onExportPdf={() =>
                setPrintMode({
                  type: 'leaves',
                  filterSummary: leaveFilterSummary,
                  autoPdf: true,
                })
              }
            />
          ) : activeTab === 'archive' ? (
            <ArchiveView
              records={archivedRecords}
              filteredRecords={filteredArchivedRecords}
              search={archiveSearch}
              typeFilter={archiveTypeFilter}
              canEdit={canEdit}
              onSearchChange={setArchiveSearch}
              onTypeFilterChange={setArchiveTypeFilter}
              onResetFilters={() => {
                setArchiveSearch('');
                setArchiveTypeFilter('all');
              }}
              onViewEmployee={(rec) => setSelectedEmployeeId(rec.employee.id)}
              onEditRecord={(rec) => handleEditSeparationRecord(rec.separationLeave)}
              onChangeSeparationType={(rec, nextType) => {
                void handleQuickUpdateSeparationType(rec.separationLeave, nextType);
              }}
              onReinstateEmployee={(rec) => handleReinstateEmployee(rec.separationLeave)}
              onPrintReport={() =>
                setPrintMode({ type: 'archive', filterSummary: archiveFilterSummary })
              }
              onExportExcel={(format) => {
                exportArchiveExcel(filteredArchivedRecords, format);
                showToast(
                  format === 'xls'
                    ? 'تم تصدير أرشيف المنتهية خدماتهم Excel الكلاسيكي (.xls) بنجاح.'
                    : 'تم تصدير أرشيف المنتهية خدماتهم Excel الحديث (.xlsx) بنجاح.',
                );
              }}
              onExportCsv={() => {
                exportArchiveCsv(filteredArchivedRecords);
                showToast('تم تصدير أرشيف المنتهية خدماتهم CSV بنجاح.');
              }}
              onExportPdf={() =>
                setPrintMode({
                  type: 'archive',
                  filterSummary: archiveFilterSummary,
                  autoPdf: true,
                })
              }
            />
          ) : activeTab === 'team' && isAdminUser ? (
            <TeamAuditView
              currentUserEmail={user.email || ''}
              roleRecords={roleRecords}
              auditLogs={auditLogs}
              saving={saving}
              onSaveUserRole={handleSaveUserRole}
              onRemoveUserRole={requestRemoveUserRole}
            />
          ) : (
            <BackupView
              employeesCount={employees.length}
              leavesCount={leaves.length}
              settings={backupSettings}
              snapshots={localSnapshots}
              restoring={restoring}
              canEdit={canEdit}
              canDelete={canDelete}
              onChangeSettings={handleChangeBackupSettings}
              onDownloadJsonBackup={handleExportBackup}
              onDownloadExcelBackup={handleExportExcelBackup}
              onOpenExcelImport={() => {
                if (canEdit) setExcelImportOpen(true);
              }}
              onRequestRestore={requestRestoreBackup}
              onClearSnapshots={() => {
                if (uid) clearLocalSnapshots(uid);
                setLocalSnapshots([]);
                showToast('تم مسح سجل النسخ الاحتياطية المحلية.');
              }}
              onDeleteAllEmployees={canDelete ? requestDeleteAllEmployees : undefined}
              onDeleteAllData={canDelete ? requestDeleteAllData : undefined}
              onNotify={showToast}
            />
          )}
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-3 pb-20 lg:pb-3 border-t border-slate-200 bg-white/70 text-[11px] text-center">
          <span className="text-[#0E2439] font-semibold" dir="ltr">
            © GHASSAN ALESSA
          </span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white border-t border-slate-200 grid ${
          navItems.length === 6 ? 'grid-cols-6' : 'grid-cols-5'
        } no-print`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="التنقل السريع"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors px-1 ${
                active ? 'text-[#0E2439]' : 'text-slate-500'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#9E7B3B]' : 'text-slate-400'}`} />
              <span className="truncate max-w-full">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Status Banner */}
      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:right-auto sm:left-6 z-50 flex items-center gap-2.5 bg-[#0E2439] text-white text-sm font-medium px-4 py-3 rounded-lg border border-white/10 no-print"
          role="status"
        >
          <CheckCircle2 className="w-4 h-4 text-[#E5CF97] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Modals & Drawers */}
      <EmployeeFormModal
        open={employeeModalOpen}
        editingEmployee={editingEmployee}
        existingEmployees={employees}
        departments={departments}
        saving={saving}
        onClose={() => {
          setEmployeeModalOpen(false);
          setEditingEmployee(null);
        }}
        onSubmit={handleSaveEmployee}
      />

      <EmployeeDetailDrawer
        employee={selectedEmployee}
        leaves={leaves}
        separationRecord={selectedEmployeeSeparation}
        canEdit={canEdit}
        canDelete={canDelete}
        onClose={() => setSelectedEmployeeId(null)}
        onEdit={(emp) => {
          setEditingEmployee(emp);
          setEmployeeModalOpen(true);
        }}
        onDelete={requestDeleteEmployee}
        onAddLeave={(empId) => openAddLeave(empId)}
        onToggleStatus={(emp) => {
          void handleToggleEmployeeStatus(emp);
        }}
        onArchiveEmployee={handleArchiveEmployee}
        onEditSeparation={handleEditSeparationRecord}
        onReinstateEmployee={handleReinstateEmployee}
        onPrintCard={(emp) => setPrintMode({ type: 'employee_card', employee: emp })}
        onNotify={showToast}
      />

      <LeaveFormModal
        open={leaveModalOpen}
        employees={editingLeave || preselectedEmpId || leavePreset?.employeeId ? employees : activeEmployees}
        existingLeaves={leaves}
        existingCustomTypes={existingCustomTypes}
        editingLeave={editingLeave}
        preselectedEmployeeId={preselectedEmpId}
        initialPreset={leavePreset}
        saving={saving}
        onClose={() => {
          setLeaveModalOpen(false);
          setEditingLeave(null);
          setPreselectedEmpId(null);
          setLeavePreset(null);
        }}
        onSubmit={handleSaveLeave}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        busy={saving}
        onConfirm={() => {
          if (confirmState) void confirmState.action();
        }}
        onCancel={() => {
          if (!saving) setConfirmState(null);
        }}
      />

      <ExcelImportModal
        open={excelImportOpen}
        existingEmployees={employees}
        importing={importingExcel}
        onClose={() => setExcelImportOpen(false)}
        onImport={handleImportEmployeesFromExcel}
        onUpdateExisting={handleUpdateEmployeesFromExcel}
      />

      <PrintReportView
        mode={printMode}
        employees={filteredEmployees}
        leaves={filteredLeaves}
        archivedRecords={filteredArchivedRecords}
        onClose={() => setPrintMode(null)}
        onNotify={showToast}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HrWorkspace />
    </ErrorBoundary>
  );
}
