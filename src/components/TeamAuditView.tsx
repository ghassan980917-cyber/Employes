import React, { useMemo, useState } from 'react';
import {
  History,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AuditAction,
  AuditEntityType,
  AuditLogRecord,
  UserRole,
  UserRoleRecord,
} from '../types/hr';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ENTITY_LABELS,
  BOOTSTRAP_ADMIN_EMAIL,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from '../lib/accessControl';

interface TeamAuditViewProps {
  currentUserEmail: string;
  roleRecords: UserRoleRecord[];
  auditLogs: AuditLogRecord[];
  saving: boolean;
  onSaveUserRole: (input: {
    email: string;
    displayName: string;
    role: UserRole;
  }) => Promise<void>;
  onRemoveUserRole: (record: UserRoleRecord) => void;
}

const ROLE_OPTIONS: UserRole[] = ['admin', 'editor', 'viewer'];
const ACTION_OPTIONS: AuditAction[] = [
  'create',
  'update',
  'delete',
  'bulk_delete',
  'import',
  'bulk_update',
  'restore',
  'archive',
  'role_change',
];
const ENTITY_OPTIONS: AuditEntityType[] = [
  'employee',
  'leave',
  'archive',
  'backup',
  'user_role',
];

function getRoleBadgeClass(role: UserRole): string {
  if (role === 'admin') return 'bg-[#0E2439] text-[#E5CF97] border-[#0E2439]';
  if (role === 'editor') return 'bg-sky-50 text-sky-800 border-sky-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function getActionBadgeClass(action: AuditAction): string {
  switch (action) {
    case 'create':
    case 'import':
    case 'restore':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'delete':
    case 'bulk_delete':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'archive':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'role_change':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    default:
      return 'bg-sky-50 text-sky-800 border-sky-200';
  }
}

function formatLogTimestamp(ts: AuditLogRecord['createdAt']): string {
  if (!ts) return 'الآن';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : null;
    if (!date || Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('ar-KW', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function TeamAuditView({
  currentUserEmail,
  roleRecords,
  auditLogs,
  saving,
  onSaveUserRole,
  onRemoveUserRole,
}: TeamAuditViewProps) {
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('editor');
  const [formError, setFormError] = useState<string | null>(null);

  const [logSearch, setLogSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditAction>('all');
  const [entityFilter, setEntityFilter] = useState<'all' | AuditEntityType>('all');

  const normalizedBootstrap = BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const normalizedCurrent = currentUserEmail.trim().toLowerCase();

  const nonBootstrapRecords = useMemo(
    () =>
      roleRecords
        .filter((r) => r.email.trim().toLowerCase() !== normalizedBootstrap)
        .sort((a, b) => a.email.localeCompare(b.email)),
    [roleRecords, normalizedBootstrap],
  );

  const roleCounts = useMemo(() => {
    let admin = 1; // bootstrapped main admin
    let editor = 0;
    let viewer = 0;
    for (const r of nonBootstrapRecords) {
      if (r.role === 'admin') admin += 1;
      else if (r.role === 'editor') editor += 1;
      else viewer += 1;
    }
    return { admin, editor, viewer, total: admin + editor + viewer };
  }, [nonBootstrapRecords]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
      if (!q) return true;
      return (
        (log.actorName || '').toLowerCase().includes(q) ||
        (log.actorEmail || '').toLowerCase().includes(q) ||
        (log.entityName || '').toLowerCase().includes(q) ||
        (log.summary || '').toLowerCase().includes(q) ||
        AUDIT_ACTION_LABELS[log.action].toLowerCase().includes(q) ||
        AUDIT_ENTITY_LABELS[log.entityType].toLowerCase().includes(q)
      );
    });
  }, [auditLogs, logSearch, actionFilter, entityFilter]);

  const hasLogFilters = Boolean(
    logSearch.trim() || actionFilter !== 'all' || entityFilter !== 'all',
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const emailClean = newEmail.trim().toLowerCase();
    if (!emailClean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
      setFormError('يرجى إدخال بريد إلكتروني صحيح (حساب Google).');
      return;
    }
    if (emailClean === normalizedBootstrap) {
      setFormError('هذا البريد هو المدير الرئيسي للنظام ولا يمكن تغيير صلاحيته.');
      return;
    }
    await onSaveUserRole({
      email: emailClean,
      displayName: newDisplayName.trim(),
      role: newRole,
    });
    setNewEmail('');
    setNewDisplayName('');
    setNewRole('editor');
  };

  return (
    <div className="space-y-6">
      {/* Header & Role Counts */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-lg bg-[#0E2439] text-[#E5CF97] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0E2439]">
              إدارة المستخدمين والصلاحيات وسجل التعديلات
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              أضف حسابات Google المسموح لها بالدخول إلى البرنامج وحدد صلاحية كل مستخدم، وتابع جميع
              العمليات والتعديلات المسجلة زمنياً.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5 shrink-0 text-center">
          <div className="bg-[#EEF3F8] border border-slate-200 rounded-lg px-3.5 py-2">
            <p className="text-[11px] text-slate-600">مدراء</p>
            <p className="text-lg font-bold text-[#0E2439] tabular-nums">{roleCounts.admin}</p>
          </div>
          <div className="bg-sky-50 border border-sky-200 rounded-lg px-3.5 py-2">
            <p className="text-[11px] text-sky-700">محررون</p>
            <p className="text-lg font-bold text-sky-900 tabular-nums">{roleCounts.editor}</p>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
            <p className="text-[11px] text-slate-600">مشاهدون</p>
            <p className="text-lg font-bold text-slate-800 tabular-nums">{roleCounts.viewer}</p>
          </div>
        </div>
      </div>

      {/* Section 1: Users & Roles Management */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-[#9E7B3B]" />
          <h3 className="text-sm font-bold text-[#0E2439]">
            المستخدمون المصرح لهم ({roleCounts.total})
          </h3>
        </div>

        {/* Add / Update User Form */}
        <form onSubmit={handleSubmit} className="p-5 bg-[#F8FAFC] border-b border-slate-200 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                البريد الإلكتروني (حساب Google) *
              </label>
              <input
                type="email"
                dir="ltr"
                value={newEmail}
                onChange={(e) => {
                  setNewEmail(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="name@gmail.com"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0E2439]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                الاسم الظاهر (اختياري)
              </label>
              <input
                type="text"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="مثال: أحمد العتيبي"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0E2439]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                الصلاحية
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full h-10 px-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0E2439]"
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-bold text-white bg-[#0E2439] hover:bg-[#16334F] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                إضافة مستخدم
              </button>
            </div>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-rose-700">{formError}</p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
            {ROLE_OPTIONS.map((r) => (
              <div
                key={r}
                className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-[11px]"
              >
                <span className="font-bold text-[#0E2439]">{ROLE_LABELS[r]}: </span>
                <span className="text-slate-600">{ROLE_DESCRIPTIONS[r]}</span>
              </div>
            ))}
          </div>
        </form>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <th className="px-4 py-3 text-right">المستخدم</th>
                <th className="px-4 py-3 text-right">البريد الإلكتروني</th>
                <th className="px-4 py-3 text-center">الصلاحية</th>
                <th className="px-4 py-3 text-center w-[120px]">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* Pinned Bootstrap Admin Row */}
              <tr className="bg-[#F4F7FB]/70">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0E2439]">المدير الرئيسي للنظام</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FBF5E6] text-[#855B14] border border-[#DECBA6]">
                      أساسي
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700" dir="ltr">
                  {BOOTSTRAP_ADMIN_EMAIL}
                </td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md border text-[11px] font-bold ${getRoleBadgeClass('admin')}`}
                  >
                    {ROLE_LABELS.admin}
                  </span>
                </td>
                <td className="px-4 py-3 text-center text-[11px] text-slate-400">محمي</td>
              </tr>

              {nonBootstrapRecords.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                    لم يتم إضافة مستخدمين آخرين بعد. أضف البريد الإلكتروني لأي زميل باستخدام النموذج
                    أعلاه ليتمكن من الدخول وفق الصلاحية المحددة.
                  </td>
                </tr>
              ) : (
                nonBootstrapRecords.map((rec) => {
                  const isSelf = rec.email.trim().toLowerCase() === normalizedCurrent;
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-[#0E2439]">
                        {rec.displayName || 'مستخدم النظام'}
                        {isSelf && (
                          <span className="mr-2 text-[10px] font-semibold text-emerald-700">
                            (أنت)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700" dir="ltr">
                        {rec.email}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <select
                          aria-label={`تغيير صلاحية ${rec.email}`}
                          disabled={saving || isSelf}
                          value={rec.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole;
                            if (nextRole !== rec.role) {
                              void onSaveUserRole({
                                email: rec.email,
                                displayName: rec.displayName || '',
                                role: nextRole,
                              });
                            }
                          }}
                          className={`h-8 px-2.5 text-xs font-bold rounded-md border focus:outline-none disabled:opacity-60 ${getRoleBadgeClass(rec.role)}`}
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option
                              key={r}
                              value={r}
                              className="bg-white text-slate-800 font-semibold"
                            >
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isSelf ? (
                          <span className="text-[11px] text-slate-400">حسابك</span>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => onRemoveUserRole(rec)}
                            title="إزالة الصلاحية"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            إزالة
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Immutable Audit Logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#9E7B3B]" />
            <h3 className="text-sm font-bold text-[#0E2439]">
              سجل التعديلات والعمليات ({filteredLogs.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            سجل محمي غير قابل للتعديل أو الحذف (أحدث 250 عملية)
          </span>
        </div>

        {/* Log Filters */}
        <div className="p-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="ابحث باسم المستخدم، الموظف، أو تفاصيل العملية..."
              className="w-full h-9 pr-9 pl-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0E2439]"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'all' | AuditAction)}
            className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع العمليات</option>
            {ACTION_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {AUDIT_ACTION_LABELS[a]}
              </option>
            ))}
          </select>
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value as 'all' | AuditEntityType)}
            className="h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع الأقسام</option>
            {ENTITY_OPTIONS.map((et) => (
              <option key={et} value={et}>
                {AUDIT_ENTITY_LABELS[et]}
              </option>
            ))}
          </select>
          {hasLogFilters && (
            <button
              type="button"
              onClick={() => {
                setLogSearch('');
                setActionFilter('all');
                setEntityFilter('all');
              }}
              className="h-9 inline-flex items-center justify-center gap-1 px-3 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              مسح الفلاتر
            </button>
          )}
        </div>

        {filteredLogs.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            {auditLogs.length === 0
              ? 'ستظهر هنا جميع عمليات الإضافة والتعديل والحذف والاستيراد تلقائياً فور تنفيذها.'
              : 'لا توجد سجلات تطابق معايير البحث الحالية.'}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">الوقت والتاريخ</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">المستخدم</th>
                    <th className="px-4 py-2.5 text-center whitespace-nowrap">نوع العملية</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">السجل المتأثر</th>
                    <th className="px-4 py-2.5 text-right">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap tabular-nums">
                        {formatLogTimestamp(log.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <p className="font-semibold text-[#0E2439]">
                          {log.actorName || 'مستخدم'}
                        </p>
                        <p className="text-[10.5px] text-slate-500 font-mono" dir="ltr">
                          {log.actorEmail}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold ${getActionBadgeClass(log.action)}`}
                        >
                          {AUDIT_ACTION_LABELS[log.action]}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="text-[10.5px] font-semibold text-slate-500 block">
                          {AUDIT_ENTITY_LABELS[log.entityType]}
                        </span>
                        <span className="font-bold text-[#0E2439]">{log.entityName}</span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 leading-relaxed">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold ${getActionBadgeClass(log.action)}`}
                    >
                      {AUDIT_ACTION_LABELS[log.action]}
                    </span>
                    <span className="text-[10.5px] text-slate-500 tabular-nums">
                      {formatLogTimestamp(log.createdAt)}
                    </span>
                  </div>
                  <div className="text-xs">
                    <span className="text-slate-500">{AUDIT_ENTITY_LABELS[log.entityType]}: </span>
                    <span className="font-bold text-[#0E2439]">{log.entityName}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{log.summary}</p>
                  <p className="text-[10.5px] text-slate-500">
                    بواسطة: {log.actorName || log.actorEmail}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
