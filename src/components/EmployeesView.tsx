import React, { useState } from 'react';
import {
  ArrowLeftRight,
  CalendarPlus,
  Check,
  Copy,
  Database,
  Eye,
  Pencil,
  Printer,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { Employee, EMPLOYMENT_STATUS_LABELS, EmploymentStatus } from '../types/hr';
import { formatArabicDate } from '../lib/validation';
import { ExcelBookFormat } from '../lib/exportUtils';
import { ExportMenu } from './ExportMenu';

export type AllowanceFilter = 'all' | 'shift' | 'site' | 'both' | 'none';
export type EmployeeSortKey =
  | 'title_rank'
  | 'name_asc'
  | 'fileNumber_asc'
  | 'workId_asc'
  | 'hire_desc'
  | 'hire_asc'
  | 'dept_asc';

interface EmployeesViewProps {
  employees: Employee[];
  filteredEmployees: Employee[];
  departments: string[];
  nationalities: string[];
  grades: string[];
  search: string;
  statusFilter: 'all' | EmploymentStatus;
  departmentFilter: string;
  nationalityFilter: string;
  gradeFilter: string;
  allowanceFilter: AllowanceFilter;
  sortKey: EmployeeSortKey;
  seeding: boolean;
  onSearchChange: (val: string) => void;
  onStatusFilterChange: (val: 'all' | EmploymentStatus) => void;
  onDepartmentFilterChange: (val: string) => void;
  onNationalityFilterChange: (val: string) => void;
  onGradeFilterChange: (val: string) => void;
  onAllowanceFilterChange: (val: AllowanceFilter) => void;
  onSortKeyChange: (val: EmployeeSortKey) => void;
  onResetFilters: () => void;
  onAddEmployee: () => void;
  onViewEmployee: (employee: Employee) => void;
  onEditEmployee: (employee: Employee) => void;
  onToggleEmployeeStatus: (employee: Employee) => void;
  onDeleteEmployee: (employee: Employee) => void;
  onAddLeaveForEmployee: (employeeId: string) => void;
  onPrintReport: () => void;
  onPrintAllowanceRoster?: (kind: 'shift' | 'site') => void;
  onExportExcel: (format: ExcelBookFormat) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onImportExcel?: () => void;
  onDeleteAllEmployees?: () => void;
  onSeedSampleData: () => void;
  onNotify?: (msg: string) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function EmployeesView({
  employees,
  filteredEmployees,
  departments,
  nationalities,
  grades,
  search,
  statusFilter,
  departmentFilter,
  nationalityFilter,
  gradeFilter,
  allowanceFilter,
  sortKey,
  seeding,
  onSearchChange,
  onStatusFilterChange,
  onDepartmentFilterChange,
  onNationalityFilterChange,
  onGradeFilterChange,
  onAllowanceFilterChange,
  onSortKeyChange,
  onResetFilters,
  onAddEmployee,
  onViewEmployee,
  onEditEmployee,
  onToggleEmployeeStatus,
  onDeleteEmployee,
  onAddLeaveForEmployee,
  onPrintReport,
  onPrintAllowanceRoster,
  onExportExcel,
  onExportCsv,
  onExportPdf,
  onImportExcel,
  onDeleteAllEmployees,
  onSeedSampleData,
  onNotify,
  canEdit = true,
  canDelete = true,
}: EmployeesViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    departmentFilter !== 'all' ||
    nationalityFilter !== 'all' ||
    gradeFilter !== 'all' ||
    allowanceFilter !== 'all';

  const activeCount = employees.filter((e) => e.employmentStatus === 'active').length;
  const onLeaveCount = employees.filter((e) => e.employmentStatus === 'on_leave').length;
  const shiftCount = employees.filter((e) => e.shiftAllowance).length;
  const siteCount = employees.filter((e) => e.siteAllowance).length;
  const noAllowanceCount = employees.filter((e) => !e.shiftAllowance && !e.siteAllowance).length;

  const handleCopy = async (value: string, label: string, key: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify?.(`تم نسخ ${label}: ${value}`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      onNotify?.('تعذر النسخ التلقائي.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar: Search + Filters + Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-quick-search="employees"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ابحث باسم الموظف، رقم الملف، هوية العمل، الرقم المدني، الوظيفة، أو الهاتف... (/)"
              className="w-full pr-10 pl-9 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-[#F9FAFB] focus:bg-white transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="مسح البحث"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPrintReport}
              disabled={filteredEmployees.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة التقرير
            </button>
            {onPrintAllowanceRoster && shiftCount > 0 && (
              <button
                type="button"
                onClick={() => onPrintAllowanceRoster('shift')}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#0E5690] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                كشف بدل نوبة ({shiftCount})
              </button>
            )}
            {onPrintAllowanceRoster && siteCount > 0 && (
              <button
                type="button"
                onClick={() => onPrintAllowanceRoster('site')}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#7C5A16] bg-[#FBF6EA] border border-[#DECBA6] rounded-lg hover:bg-[#F3E8CE] whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                كشف بدل موقع ({siteCount})
              </button>
            )}
            <ExportMenu
              disabled={filteredEmployees.length === 0}
              onExportExcel={onExportExcel}
              onExportCsv={onExportCsv}
              onExportPdf={onExportPdf}
            />
            {canEdit && onImportExcel && (
              <button
                type="button"
                onClick={onImportExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#0E2439] bg-[#F5EFE4] border border-[#DECBA6] rounded-lg hover:bg-[#EDE3CE] whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                استيراد Excel
              </button>
            )}
            {canDelete && onDeleteAllEmployees && employees.length > 0 && (
              <button
                type="button"
                onClick={onDeleteAllEmployees}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف الكل
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={onAddEmployee}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                إضافة موظف
              </button>
            )}
          </div>
        </div>

        {/* Fast One-Click Filter Tabs with Live Counts */}
        {employees.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-2 border-t border-slate-100">
            <QuickFilterTab
              active={statusFilter === 'all' && allowanceFilter === 'all'}
              label="الكل"
              count={employees.length}
              onClick={() => {
                onStatusFilterChange('all');
                onAllowanceFilterChange('all');
              }}
            />
            <QuickFilterTab
              active={statusFilter === 'active'}
              label="على رأس عمله"
              count={activeCount}
              tone="emerald"
              onClick={() => onStatusFilterChange(statusFilter === 'active' ? 'all' : 'active')}
            />
            <QuickFilterTab
              active={statusFilter === 'on_leave'}
              label="في إجازة"
              count={onLeaveCount}
              tone="amber"
              onClick={() => onStatusFilterChange(statusFilter === 'on_leave' ? 'all' : 'on_leave')}
            />
            <QuickFilterTab
              active={allowanceFilter === 'shift'}
              label="بدل نوبة"
              count={shiftCount}
              tone="blue"
              onClick={() => onAllowanceFilterChange(allowanceFilter === 'shift' ? 'all' : 'shift')}
            />
            <QuickFilterTab
              active={allowanceFilter === 'site'}
              label="بدل موقع"
              count={siteCount}
              tone="gold"
              onClick={() => onAllowanceFilterChange(allowanceFilter === 'site' ? 'all' : 'site')}
            />
            <QuickFilterTab
              active={allowanceFilter === 'none'}
              label="بدون بدلات"
              count={noAllowanceCount}
              onClick={() => onAllowanceFilterChange(allowanceFilter === 'none' ? 'all' : 'none')}
            />
          </div>
        )}

        {/* Secondary Filters & Sort Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          {/* Department dropdown */}
          <select
            value={departmentFilter}
            onChange={(e) => onDepartmentFilterChange(e.target.value)}
            aria-label="تصفية حسب القسم"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع الأقسام</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          {/* Nationality dropdown */}
          <select
            value={nationalityFilter}
            onChange={(e) => onNationalityFilterChange(e.target.value)}
            aria-label="تصفية حسب الجنسية"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع الجنسيات</option>
            {nationalities.map((nat) => (
              <option key={nat} value={nat}>
                {nat}
              </option>
            ))}
            <option value="__empty__">غير محدد الجنسية</option>
          </select>

          {/* Grade dropdown */}
          <select
            value={gradeFilter}
            onChange={(e) => onGradeFilterChange(e.target.value)}
            aria-label="تصفية حسب الدرجة"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع الدرجات</option>
            {grades.map((gr) => (
              <option key={gr} value={gr}>
                {gr}
              </option>
            ))}
            <option value="__empty__">غير محدد الدرجة</option>
          </select>

          {/* Allowance dropdown */}
          <select
            value={allowanceFilter}
            onChange={(e) => onAllowanceFilterChange(e.target.value as AllowanceFilter)}
            aria-label="تصفية حسب البدلات"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع البدلات</option>
            <option value="shift">لديه بدل نوبة</option>
            <option value="site">لديه بدل موقع</option>
            <option value="both">بدل نوبة وموقع معاً</option>
            <option value="none">بدون بدلات</option>
          </select>

          {/* Sort dropdown */}
          <select
            value={sortKey}
            onChange={(e) => onSortKeyChange(e.target.value as EmployeeSortKey)}
            aria-label="ترتيب الموظفين"
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="title_rank">ترتيب: المسمى الوظيفي (الهرمي)</option>
            <option value="name_asc">ترتيب: الاسم (أ - ي)</option>
            <option value="fileNumber_asc">ترتيب: رقم ملف الموظف</option>
            <option value="workId_asc">ترتيب: هوية العمل</option>
            <option value="hire_asc">ترتيب: الأقدم تعييناً</option>
            <option value="hire_desc">ترتيب: الأحدث تعييناً</option>
            <option value="dept_asc">ترتيب: القسم</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-semibold text-[#9E7B3B] hover:underline whitespace-nowrap"
            >
              إعادة ضبط التصفية
            </button>
          )}

          <span className="mr-auto text-xs text-slate-500 tabular-nums whitespace-nowrap">
            عرض {filteredEmployees.length} من {employees.length} موظف
          </span>
        </div>
      </div>

      {/* Data Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {employees.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="text-base font-bold text-[#0E2439] mb-2">
              سجل الموظفين فارغ حالياً
            </h3>
            <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">
              أضف موظفي إدارة الخدمات العامة يدوياً أو قم بتحميل بيانات تجريبية جاهزة لتجربة النظام.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onAddEmployee}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E2439] text-white text-sm font-semibold rounded-lg hover:bg-[#16334F]"
              >
                <UserPlus className="w-4 h-4" />
                إضافة موظف جديد
              </button>
              {onImportExcel && (
                <button
                  type="button"
                  onClick={onImportExcel}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F5EFE4] text-[#0E2439] border border-[#DECBA6] text-sm font-semibold rounded-lg hover:bg-[#EDE3CE]"
                >
                  <Upload className="w-4 h-4" />
                  استيراد من Excel
                </button>
              )}
              <button
                type="button"
                onClick={onSeedSampleData}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0E2439] border border-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-60"
              >
                <Database className="w-4 h-4 text-[#9E7B3B]" />
                {seeding ? 'جارٍ التحميل...' : 'تحميل بيانات تجريبية'}
              </button>
            </div>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600 mb-3">
              لا توجد نتائج مطابقة لعبارة البحث أو التصفية المحددة.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="text-sm font-semibold text-[#0E2439] underline"
            >
              عرض جميع الموظفين
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap text-center w-10">م</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">اسم الموظف</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">رقم الملف</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">هوية العمل</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الرقم المدني</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الوظيفة</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الدرجة</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الجنسية</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">قسم العمل</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">تاريخ التعيين</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الهاتف</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">البدلات</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الحالة</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((emp, idx) => {
                  const allowancesText =
                    emp.shiftAllowance && emp.siteAllowance
                      ? 'نوبة · موقع'
                      : emp.shiftAllowance
                        ? 'بدل نوبة'
                        : emp.siteAllowance
                          ? 'بدل موقع'
                          : 'لا يوجد';
                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="px-3 py-3 text-center text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0E2439] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewEmployee(emp)}
                          className="hover:underline text-right"
                        >
                          {emp.fullName || 'بدون اسم'}
                        </button>
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-[#0E5690] font-semibold whitespace-nowrap"
                        dir="ltr"
                      >
                        <CopyableCell
                          value={emp.fileNumber || ''}
                          copied={copiedKey === `f-${emp.id}`}
                          onCopy={() =>
                            handleCopy(emp.fileNumber || '', 'رقم ملف الموظف', `f-${emp.id}`)
                          }
                        />
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap"
                        dir="ltr"
                      >
                        <CopyableCell
                          value={emp.workId}
                          copied={copiedKey === `w-${emp.id}`}
                          onCopy={() => handleCopy(emp.workId, 'هوية العمل', `w-${emp.id}`)}
                        />
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap"
                        dir="ltr"
                      >
                        <CopyableCell
                          value={emp.civilId}
                          copied={copiedKey === `c-${emp.id}`}
                          onCopy={() => handleCopy(emp.civilId, 'الرقم المدني', `c-${emp.id}`)}
                        />
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {emp.jobTitle || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {emp.grade || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {emp.nationality || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                        {emp.department || '—'}
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap"
                        dir="ltr"
                      >
                        {formatArabicDate(emp.hireDate)}
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap"
                        dir="ltr"
                      >
                        <CopyableCell
                          value={emp.phone}
                          copied={copiedKey === `p-${emp.id}`}
                          onCopy={() => handleCopy(emp.phone, 'رقم الهاتف', `p-${emp.id}`)}
                        />
                      </td>
                      <td
                        className={`px-3 py-3 text-xs whitespace-nowrap ${
                          emp.shiftAllowance || emp.siteAllowance
                            ? 'font-semibold text-[#0E2439]'
                            : 'text-slate-400'
                        }`}
                      >
                        {allowancesText}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => onToggleEmployeeStatus(emp)}
                            title="انقر للتبديل السريع بين على رأس عمله وفي إجازة"
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border transition-colors ${
                              emp.employmentStatus === 'active'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            <span>{EMPLOYMENT_STATUS_LABELS[emp.employmentStatus]}</span>
                            <ArrowLeftRight className="w-3 h-3 opacity-60" />
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded-md border ${
                              emp.employmentStatus === 'active'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            {EMPLOYMENT_STATUS_LABELS[emp.employmentStatus]}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewEmployee(emp)}
                            title="عرض الملف الكامل"
                            aria-label={`عرض ${emp.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-[#0E2439] hover:bg-slate-200/60 rounded-md"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onAddLeaveForEmployee(emp.id)}
                              title="تسجيل إجازة"
                              aria-label={`تسجيل إجازة لـ ${emp.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-[#9E7B3B] hover:bg-[#F5EFE4] rounded-md"
                            >
                              <CalendarPlus className="w-4 h-4" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onEditEmployee(emp)}
                              title="تعديل البيانات"
                              aria-label={`تعديل ${emp.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-[#0E2439] hover:bg-slate-200/60 rounded-md"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteEmployee(emp)}
                              title="حذف الموظف"
                              aria-label={`حذف ${emp.fullName}`}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function QuickFilterTab({
  label,
  count,
  active,
  tone,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  tone?: 'emerald' | 'amber' | 'blue' | 'gold';
  onClick: () => void;
}) {
  const activeStyle =
    tone === 'emerald'
      ? 'bg-emerald-700 text-white border-emerald-700'
      : tone === 'amber'
        ? 'bg-amber-600 text-white border-amber-600'
        : tone === 'blue'
          ? 'bg-[#0E5690] text-white border-[#0E5690]'
          : tone === 'gold'
            ? 'bg-[#9E7B3B] text-white border-[#9E7B3B]'
            : 'bg-[#0E2439] text-white border-[#0E2439]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
        active
          ? activeStyle
          : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:bg-slate-100'
      }`}
    >
      <span>{label}</span>
      <span
        className={`text-[10.5px] px-1.5 py-0.2 rounded ${
          active ? 'bg-white/20 text-white' : 'bg-white text-slate-600 border border-slate-200'
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function CopyableCell({
  value,
  copied,
  onCopy,
}: {
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  if (!value) return <span>—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span>{value}</span>
      <button
        type="button"
        onClick={onCopy}
        title="نسخ"
        aria-label="نسخ"
        className="opacity-40 group-hover:opacity-100 hover:text-[#0E2439] p-0.5 rounded transition-opacity"
      >
        {copied ? (
          <Check className="w-3 h-3 text-emerald-600" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
      </button>
    </span>
  );
}
