import React from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  FastForward,
  Pencil,
  Printer,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  Employee,
  getLeaveTypeDisplay,
  isSeparationLeaveType,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LEAVE_TYPE_ORDER,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
} from '../types/hr';
import { formatArabicDate } from '../lib/validation';
import { ExcelBookFormat } from '../lib/exportUtils';
import { getAlertForLeave } from '../lib/leaveAlerts';
import { ExportMenu } from './ExportMenu';

interface LeavesViewProps {
  employees: Employee[];
  leaves: LeaveRecord[];
  filteredLeaves: LeaveRecord[];
  expiringCount: number;
  expiringOnly: boolean;
  search: string;
  typeFilter: 'all' | LeaveType;
  statusFilter: 'all' | LeaveStatus;
  onSearchChange: (val: string) => void;
  onTypeFilterChange: (val: 'all' | LeaveType) => void;
  onStatusFilterChange: (val: 'all' | LeaveStatus) => void;
  onExpiringOnlyChange: (val: boolean) => void;
  onResetFilters: () => void;
  onAddLeave: () => void;
  onEditLeave: (leave: LeaveRecord) => void;
  onExtendLeave: (leave: LeaveRecord) => void;
  onTransitionStatus: (leave: LeaveRecord, newStatus: LeaveStatus) => void;
  onDeleteLeave: (leave: LeaveRecord) => void;
  onPrintReport: () => void;
  onExportExcel: (format: ExcelBookFormat) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function LeavesView({
  employees,
  leaves,
  filteredLeaves,
  expiringCount,
  expiringOnly,
  search,
  typeFilter,
  statusFilter,
  onSearchChange,
  onTypeFilterChange,
  onStatusFilterChange,
  onExpiringOnlyChange,
  onResetFilters,
  onAddLeave,
  onEditLeave,
  onExtendLeave,
  onTransitionStatus,
  onDeleteLeave,
  onPrintReport,
  onExportExcel,
  onExportCsv,
  onExportPdf,
  canEdit = true,
  canDelete = true,
}: LeavesViewProps) {
  const countByType = (type: LeaveType) =>
    leaves.filter((l) => l.leaveType === type && l.status !== 'cancelled').length;

  return (
    <div className="space-y-4">
      {/* Interactive Leave Type Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          <button
            type="button"
            onClick={() => onTypeFilterChange('all')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              typeFilter === 'all'
                ? 'bg-[#0E2439] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0E2439]'
            }`}
          >
            الكل ({leaves.length})
          </button>
          {LEAVE_TYPE_ORDER.map((type) => {
            const active = typeFilter === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => onTypeFilterChange(type)}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-[#0E2439] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0E2439]'
                }`}
              >
                {LEAVE_TYPE_LABELS[type]} ({countByType(type)})
              </button>
            );
          })}
        </div>
      </div>

      {/* Search + Status + Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            data-quick-search="leaves"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث باسم الموظف، هوية العمل، الرقم المدني، أو رقم القرار... (/)"
            className="w-full pr-10 pl-9 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439] bg-[#F9FAFB] focus:bg-white"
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {expiringCount > 0 && (
            <button
              type="button"
              onClick={() => onExpiringOnlyChange(!expiringOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                expiringOnly
                  ? 'bg-red-700 border-red-700 text-white'
                  : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              تنبيهات الانتهاء ({expiringCount})
            </button>
          )}

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as 'all' | LeaveStatus)}
            aria-label="تصفية حسب حالة الإجازة"
            className="px-3 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E2439]"
          >
            <option value="all">جميع الحالات</option>
            <option value="active">سارية</option>
            <option value="completed">منتهية</option>
            <option value="cancelled">ملغاة</option>
          </select>

          <button
            type="button"
            onClick={onPrintReport}
            disabled={filteredLeaves.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            طباعة كشف الإجازات
          </button>

          <ExportMenu
            disabled={filteredLeaves.length === 0}
            onExportExcel={onExportExcel}
            onExportCsv={onExportCsv}
            onExportPdf={onExportPdf}
          />

          {canEdit && (
            <button
              type="button"
              onClick={onAddLeave}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0E2439] rounded-lg hover:bg-[#16334F] whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              تسجيل إجازة / استئذان
            </button>
          )}
        </div>
      </div>

      {leaves.length > 0 && (
        <div className="flex items-center justify-between px-1 text-xs text-slate-500">
          <span className="tabular-nums">
            عرض {filteredLeaves.length} من أصل {leaves.length} سجل
          </span>
          {(search.trim() !== '' || typeFilter !== 'all' || statusFilter !== 'all' || expiringOnly) && (
            <button
              type="button"
              onClick={onResetFilters}
              className="font-semibold text-[#9E7B3B] hover:underline"
            >
              إعادة ضبط التصفية
            </button>
          )}
        </div>
      )}

      {/* Leaves Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {leaves.length === 0 ? (
          <div className="p-12 text-center">
            <h3 className="text-base font-bold text-[#0E2439] mb-2">
              لا توجد إجازات أو استئذانات مسجلة بعد
            </h3>
            <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">
              يمكنك تسجيل الإجازات الدورية والطارئة والمرضية والحج والتمديد وطلبات الاستئذان هنا.
            </p>
            {employees.length > 0 && (
              <button
                type="button"
                onClick={onAddLeave}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E2439] text-white text-sm font-semibold rounded-lg hover:bg-[#16334F]"
              >
                <CalendarPlus className="w-4 h-4" />
                تسجيل أول إجازة
              </button>
            )}
          </div>
        ) : filteredLeaves.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600 mb-3">
              لا توجد سجلات تطابق معايير البحث الحالية.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="text-sm font-semibold text-[#0E2439] underline"
            >
              إعادة ضبط التصفية
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap text-center w-10">م</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">الموظف</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">هوية العمل</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">القسم</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">النوع</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">من تاريخ</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">إلى تاريخ / الوقت</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">المدة</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">رقم / تاريخ القرار</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">الحالة</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeaves.map((lv, idx) => {
                  const isCancelled = lv.status === 'cancelled';
                  const alert = getAlertForLeave(lv);
                  return (
                    <tr
                      key={lv.id}
                      className={`transition-colors ${
                        alert?.severity === 'overdue'
                          ? 'bg-red-50/40 hover:bg-red-50/70'
                          : alert
                            ? 'bg-amber-50/40 hover:bg-amber-50/70'
                            : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-3 py-3 text-center text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0E2439] whitespace-nowrap">
                        <div>{lv.employeeName || 'غير محدد'}</div>
                        {lv.reason && (
                          <div className="text-xs font-normal text-slate-500 max-w-[200px] truncate">
                            {lv.reason}
                          </div>
                        )}
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap"
                        dir="ltr"
                      >
                        {lv.workId || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                        {lv.department || '—'}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#0E2439] whitespace-nowrap">
                        {getLeaveTypeDisplay(lv)}
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap"
                        dir="ltr"
                      >
                        {formatArabicDate(lv.startDate)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div
                          className="font-mono text-xs tabular-nums text-slate-600"
                          dir="ltr"
                        >
                          {lv.leaveType === 'permission'
                            ? lv.permissionTime || '—'
                            : isSeparationLeaveType(lv.leaveType)
                              ? '—'
                              : formatArabicDate(lv.endDate)}
                        </div>
                        {alert && (
                          <div
                            className={`text-[11px] font-bold mt-0.5 ${
                              alert.severity === 'overdue' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {alert.label}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs tabular-nums text-slate-700 font-semibold whitespace-nowrap">
                        {lv.leaveType === 'permission'
                          ? 'استئذان'
                          : isSeparationLeaveType(lv.leaveType)
                            ? '—'
                            : `${lv.daysCount} يوم`}
                      </td>
                      <td
                        className="px-3 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap"
                        dir="ltr"
                      >
                        <div>{lv.decisionNumber || '—'}</div>
                        {lv.decisionDate && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatArabicDate(lv.decisionDate)}
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-3 py-3 text-xs font-semibold whitespace-nowrap ${
                          lv.status === 'active'
                            ? 'text-amber-700'
                            : lv.status === 'completed'
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {LEAVE_STATUS_LABELS[lv.status]}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {canEdit && lv.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => onTransitionStatus(lv, 'completed')}
                              title="إنهاء الإجازة ومباشرة العمل"
                              aria-label="إنهاء الإجازة"
                              className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {canEdit && lv.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => onTransitionStatus(lv, 'cancelled')}
                              title="إلغاء الإجازة"
                              aria-label="إلغاء الإجازة"
                              className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-md"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          {canEdit &&
                            !isCancelled &&
                            lv.leaveType !== 'permission' &&
                            !isSeparationLeaveType(lv.leaveType) &&
                            lv.endDate && (
                              <button
                                type="button"
                                onClick={() => onExtendLeave(lv)}
                                title="تمديد سريع (يبدأ بعد نهاية الإجازة مباشرة)"
                                aria-label="تمديد الإجازة"
                                className="p-1.5 text-slate-500 hover:text-[#9E7B3B] hover:bg-[#F5EFE4] rounded-md"
                              >
                                <FastForward className="w-4 h-4" />
                              </button>
                            )}
                          {canEdit && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => onEditLeave(lv)}
                              title="تعديل"
                              aria-label="تعديل السجل"
                              className="p-1.5 text-slate-500 hover:text-[#0E2439] hover:bg-slate-200/60 rounded-md"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteLeave(lv)}
                              title="حذف السجل"
                              aria-label="حذف السجل"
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
