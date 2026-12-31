import React from 'react';
import {
  AlertTriangle,
  Award,
  CalendarPlus,
  CheckCircle2,
  Database,
  Download,
  Globe,
  GraduationCap,
  Printer,
  UserPlus,
} from 'lucide-react';
import {
  ActiveTab,
  Employee,
  getLeaveTypeDisplay,
  LEAVE_TYPE_LABELS,
  LEAVE_TYPE_ORDER,
  LeaveRecord,
} from '../types/hr';
import { formatArabicDate } from '../lib/validation';
import { LeaveExpirationAlert } from '../lib/leaveAlerts';
import { getCareerMilestones } from '../lib/serviceMilestones';

export type OverviewQuickFilter = 'all' | 'active' | 'on_leave' | 'shift' | 'site';

interface OverviewViewProps {
  employees: Employee[];
  leaves: LeaveRecord[];
  alerts: LeaveExpirationAlert[];
  archivedCount?: number;
  seeding: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onQuickFilterEmployees: (filter: OverviewQuickFilter) => void;
  onSelectDepartment: (dept: string) => void;
  onSelectNationality?: (nationality: string) => void;
  onSelectGrade?: (grade: string) => void;
  onAddEmployee: () => void;
  onAddLeave: () => void;
  onPrintEmployees: () => void;
  onPrintAllowanceRoster?: (kind: 'shift' | 'site') => void;
  onExportBackup: () => void;
  onSelectEmployee: (employee: Employee) => void;
  onCompleteLeave: (leave: LeaveRecord) => void;
  onOpenExpiringLeaves: () => void;
  onSeedSampleData: () => void;
  canEdit?: boolean;
}

export function OverviewView({
  employees,
  leaves,
  alerts,
  archivedCount = 0,
  seeding,
  onNavigate,
  onQuickFilterEmployees,
  onSelectDepartment,
  onSelectNationality,
  onSelectGrade,
  onAddEmployee,
  onAddLeave,
  onPrintEmployees,
  onPrintAllowanceRoster,
  onExportBackup,
  onSelectEmployee,
  onCompleteLeave,
  onOpenExpiringLeaves,
  onSeedSampleData,
  canEdit = true,
}: OverviewViewProps) {
  const total = employees.length;
  const activeCount = employees.filter((e) => e.employmentStatus === 'active').length;
  const onLeaveCount = employees.filter((e) => e.employmentStatus === 'on_leave').length;
  const shiftCount = employees.filter((e) => e.shiftAllowance).length;
  const siteCount = employees.filter((e) => e.siteAllowance).length;

  const departmentStats = Array.from(
    employees.reduce((map, emp) => {
      map.set(emp.department, (map.get(emp.department) || 0) + 1);
      return map;
    }, new Map<string, number>()),
  ).sort((a, b) => b[1] - a[1]);

  const nationalityStats = Array.from(
    employees.reduce((map, emp) => {
      const key = (emp.nationality || '').trim() || '__empty__';
      map.set(key, (map.get(key) || 0) + 1);
      return map;
    }, new Map<string, number>()),
  ).sort((a, b) => b[1] - a[1]);

  const gradeStats = Array.from(
    employees.reduce((map, emp) => {
      const key = (emp.grade || '').trim() || '__empty__';
      map.set(key, (map.get(key) || 0) + 1);
      return map;
    }, new Map<string, number>()),
  ).sort((a, b) => b[1] - a[1]);

  const careerMilestones = getCareerMilestones(employees);

  const leaveTypeStats = LEAVE_TYPE_ORDER.map((type) => ({
    type,
    label: LEAVE_TYPE_LABELS[type],
    count: leaves.filter((l) => l.leaveType === type && l.status !== 'cancelled').length,
    active: leaves.filter((l) => l.leaveType === type && l.status === 'active').length,
  }));

  const activeLeaves = leaves
    .filter((l) => l.status === 'active')
    .sort((a, b) => a.endDate.localeCompare(b.endDate));

  if (total === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto mt-6">
        <h2 className="text-xl font-bold text-[#0E2439] mb-2">
          مرحباً بك في نظام شؤون موظفي إدارة الخدمات العامة
        </h2>
        <p className="text-sm text-slate-600 leading-7 max-w-lg mx-auto mb-7">
          لا توجد بيانات مسجلة حتى الآن. يمكنك البدء بإضافة أول موظف يدوياً، أو تحميل مجموعة
          بيانات تجريبية عربية لمعاينة القوائم والإجازات والتقارير المطبوعة مباشرة.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onAddEmployee}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E2439] text-white text-sm font-semibold rounded-lg hover:bg-[#16334F] whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            إضافة أول موظف
          </button>
          <button
            type="button"
            onClick={onSeedSampleData}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0E2439] border border-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <Database className="w-4 h-4 text-[#9E7B3B]" />
            {seeding ? 'جارٍ التحميل...' : 'تحميل بيانات تجريبية'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Row — Clickable shortcuts to jump directly to filtered views */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 divide-x-reverse divide-x divide-slate-200 overflow-hidden">
        <KpiCell
          label="إجمالي الموظفين"
          value={total}
          sub="على رأس العمل / إجازة"
          onClick={() => onQuickFilterEmployees('all')}
        />
        <KpiCell
          label="على رأس عملهم"
          value={activeCount}
          sub="مباشر للعمل"
          accent="emerald"
          onClick={() => onQuickFilterEmployees('active')}
        />
        <KpiCell
          label="في إجازة حالياً"
          value={onLeaveCount}
          sub="بحالة إجازة"
          accent="amber"
          onClick={() => onQuickFilterEmployees('on_leave')}
        />
        <KpiCell
          label="بدل نوبة"
          value={shiftCount}
          sub="موظف مستحق"
          onClick={() => onQuickFilterEmployees('shift')}
        />
        <KpiCell
          label="بدل موقع"
          value={siteCount}
          sub="موظف مستحق"
          onClick={() => onQuickFilterEmployees('site')}
        />
        <KpiCell
          label="الأرشيف (منتهية خدماتهم)"
          value={archivedCount}
          sub="استقالة / تقاعد / إنهاء"
          onClick={() => onNavigate('archive')}
        />
      </div>

      {/* Quick actions bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-slate-600">
          إجمالي سجلات الإجازات والاستئذانات:{' '}
          <strong className="text-[#0E2439] tabular-nums">{leaves.length}</strong> سجل ·{' '}
          <strong className="text-amber-700 tabular-nums">{activeLeaves.length}</strong> سارية حالياً
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={onAddEmployee}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0E2439] text-white text-xs font-semibold rounded-lg hover:bg-[#16334F] whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              إضافة موظف
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={onAddLeave}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white text-[#0E2439] border border-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-[#9E7B3B]" />
              تسجيل إجازة
            </button>
          )}
          <button
            type="button"
            onClick={onPrintEmployees}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-200 text-xs font-medium rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            طباعة تقرير الموظفين
          </button>
          {onPrintAllowanceRoster && shiftCount > 0 && (
            <button
              type="button"
              onClick={() => onPrintAllowanceRoster('shift')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-50 text-[#0E5690] border border-sky-200 text-xs font-semibold rounded-lg hover:bg-sky-100 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              كشف بدل نوبة
            </button>
          )}
          {onPrintAllowanceRoster && siteCount > 0 && (
            <button
              type="button"
              onClick={() => onPrintAllowanceRoster('site')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FBF6EA] text-[#7C5A16] border border-[#DECBA6] text-xs font-semibold rounded-lg hover:bg-[#F3E8CE] whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              كشف بدل موقع
            </button>
          )}
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white text-slate-700 border border-slate-200 text-xs font-medium rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0E5690]" />
            نسخة احتياطية (JSON)
          </button>
        </div>
      </div>

      {/* Expiration Alerts Section */}
      {alerts.length > 0 && (
        <section className="bg-white border border-amber-300 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-bold">
                تنبيهات انتهاء الإجازات ({alerts.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenExpiringLeaves}
              className="text-xs font-bold text-amber-900 hover:underline whitespace-nowrap"
            >
              عرضها في قائمة الإجازات
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {alerts.slice(0, 5).map((alert) => (
              <div
                key={alert.leave.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-bold text-[#0E2439]">{alert.leave.employeeName}</span>
                  <span className="text-slate-300 mx-2" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-600">
                    {getLeaveTypeDisplay(alert.leave)} ({alert.leave.department})
                  </span>
                  <span className="text-slate-300 mx-2" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-600" dir="ltr">
                    {formatArabicDate(alert.leave.endDate)}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-bold ${
                      alert.severity === 'overdue' ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {alert.label}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onCompleteLeave(alert.leave)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      مباشرة العمل
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Career Milestones & Service Alerts */}
      {careerMilestones.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F4F7FB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#0E2439]">
              <Award className="w-4 h-4 text-[#9E7B3B] shrink-0" />
              <h2 className="text-sm font-bold">
                تنبيهات سنوات الخدمة والترقيات والتقاعد ({careerMilestones.length})
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">محسوبة تلقائياً من تاريخ التعيين</span>
          </div>
          <div className="divide-y divide-slate-100">
            {careerMilestones.slice(0, 6).map((m) => (
              <div
                key={`${m.employee.id}_${m.kind}`}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectEmployee(m.employee)}
                    className="font-bold text-[#0E2439] hover:text-[#0E5690] hover:underline"
                  >
                    {m.employee.fullName}
                  </button>
                  <span className="text-slate-300 mx-2" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-600">{m.employee.jobTitle || m.employee.department || '—'}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                      m.severity === 'high'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : m.severity === 'medium'
                          ? 'bg-[#FBF6EA] border-[#DECBA6] text-[#7C5A16]'
                          : 'bg-sky-50 border-sky-200 text-[#0E5690]'
                    }`}
                  >
                    {m.title}
                  </span>
                  <span className="text-[11px] text-slate-500">{m.subtitle}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Split Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Department Breakdown */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-[#0E2439]">توزيع الموظفين حسب الأقسام</h2>
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="text-xs font-semibold text-[#9E7B3B] hover:underline whitespace-nowrap"
            >
              عرض الكل
            </button>
          </div>
          <div className="space-y-4 flex-1">
            {departmentStats.map(([dept, count]) => {
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <button
                  key={dept || 'unassigned'}
                  type="button"
                  onClick={() => onSelectDepartment(dept || 'all')}
                  className="w-full text-right group"
                >
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-800 group-hover:text-[#0E5690] group-hover:underline">
                      {dept || 'غير محدد القسم'}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {count} موظف · {pct}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0E2439] group-hover:bg-[#0E5690] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Leave Type Breakdown */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-[#0E2439]">ملخص الإجازات والاستئذانات</h2>
            <button
              type="button"
              onClick={() => onNavigate('leaves')}
              className="text-xs font-semibold text-[#9E7B3B] hover:underline whitespace-nowrap"
            >
              فتح قائمة الإجازات
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {leaveTypeStats.map((row) => (
              <div key={row.type} className="py-3 flex items-center justify-between text-sm">
                <div className="font-semibold text-slate-800">{row.label}</div>
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="text-xs text-amber-700">
                    {row.active > 0 ? `${row.active} سارية` : '—'}
                  </span>
                  <span className="text-sm font-bold text-[#0E2439] min-w-[4rem] text-left">
                    {row.count} سجل
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Nationality & Grade Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0E5690]" />
              <h2 className="text-base font-bold text-[#0E2439]">توزيع الموظفين حسب الجنسية</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{nationalityStats.length} تصنيف</span>
          </div>
          <div className="space-y-3 flex-1">
            {nationalityStats.slice(0, 8).map(([key, count]) => {
              const label = key === '__empty__' ? 'غير محدد الجنسية' : key;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectNationality?.(key)}
                  className="w-full text-right group"
                >
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-slate-800 group-hover:text-[#0E5690] group-hover:underline">
                      {label}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {count} موظف · {pct}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0E5690] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#9E7B3B]" />
              <h2 className="text-base font-bold text-[#0E2439]">توزيع الموظفين حسب الدرجة</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{gradeStats.length} تصنيف</span>
          </div>
          <div className="space-y-3 flex-1">
            {gradeStats.slice(0, 8).map(([key, count]) => {
              const label = key === '__empty__' ? 'غير محدد الدرجة' : key;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectGrade?.(key)}
                  className="w-full text-right group"
                >
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-slate-800 group-hover:text-[#7C5A16] group-hover:underline">
                      {label}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {count} موظف · {pct}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#9E7B3B] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Currently Active Leaves */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0E2439]">الإجازات والاستئذانات السارية حالياً</h2>
          <button
            type="button"
            onClick={() => onNavigate('leaves')}
            className="text-xs font-semibold text-[#9E7B3B] hover:underline whitespace-nowrap"
          >
            إدارة السجل
          </button>
        </div>
        {activeLeaves.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            لا توجد إجازات أو استئذانات سارية حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-3 font-semibold text-center w-10">م</th>
                  <th className="px-6 py-3 font-semibold">الموظف</th>
                  <th className="px-4 py-3 font-semibold">هوية العمل</th>
                  <th className="px-4 py-3 font-semibold">القسم</th>
                  <th className="px-4 py-3 font-semibold">نوع الإجازة</th>
                  <th className="px-4 py-3 font-semibold">الفترة</th>
                  <th className="px-6 py-3 font-semibold">المدة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeLeaves.slice(0, 6).map((lv, idx) => {
                  const matchedEmp = employees.find((e) => e.id === lv.employeeId);
                  return (
                    <tr key={lv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-3 text-center text-xs font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-6 py-3 font-semibold text-[#0E2439]">
                        {matchedEmp ? (
                          <button
                            type="button"
                            onClick={() => onSelectEmployee(matchedEmp)}
                            className="hover:underline text-right"
                          >
                            {lv.employeeName}
                          </button>
                        ) : (
                          lv.employeeName
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600" dir="ltr">
                        {lv.workId}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{lv.department}</td>
                      <td className="px-4 py-3 font-semibold text-amber-800">
                        {getLeaveTypeDisplay(lv)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-xs text-slate-600" dir="ltr">
                        {lv.leaveType === 'permission'
                          ? `${formatArabicDate(lv.startDate)} ${lv.permissionTime ? `(${lv.permissionTime})` : ''}`
                          : `${formatArabicDate(lv.startDate)} → ${formatArabicDate(lv.endDate)}`}
                      </td>
                      <td className="px-6 py-3 tabular-nums text-slate-700 font-medium">
                        {lv.leaveType === 'permission' ? 'استئذان' : `${lv.daysCount} يوم`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function KpiCell({
  label,
  value,
  sub,
  accent,
  onClick,
}: {
  label: string;
  value: number;
  sub: string;
  accent?: 'emerald' | 'amber';
  onClick?: () => void;
}) {
  const numClass =
    accent === 'emerald'
      ? 'text-emerald-700'
      : accent === 'amber'
        ? 'text-amber-700'
        : 'text-[#0E2439]';

  return (
    <button
      type="button"
      onClick={onClick}
      className="p-5 text-right hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#9E7B3B]"
    >
      <p className="text-xs font-medium text-slate-500 mb-2">{label}</p>
      <p className={`text-3xl font-bold tabular-nums leading-none ${numClass}`}>{value}</p>
      <p className="text-xs text-slate-400 mt-2">{sub}</p>
    </button>
  );
}
