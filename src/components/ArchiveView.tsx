import React from 'react';
import {
  Archive,
  Eye,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  ArchivedEmployeeRecord,
  LEAVE_TYPE_LABELS,
  SeparationLeaveType,
} from '../types/hr';
import { formatArabicDate } from '../lib/validation';
import { ExcelBookFormat } from '../lib/exportUtils';
import { ExportMenu } from './ExportMenu';

interface ArchiveViewProps {
  records: ArchivedEmployeeRecord[];
  filteredRecords: ArchivedEmployeeRecord[];
  search: string;
  typeFilter: 'all' | SeparationLeaveType;
  onSearchChange: (val: string) => void;
  onTypeFilterChange: (val: 'all' | SeparationLeaveType) => void;
  onResetFilters: () => void;
  onViewEmployee: (record: ArchivedEmployeeRecord) => void;
  onEditRecord?: (record: ArchivedEmployeeRecord) => void;
  onChangeSeparationType?: (record: ArchivedEmployeeRecord, newType: SeparationLeaveType) => void;
  onReinstateEmployee: (record: ArchivedEmployeeRecord) => void;
  onPrintReport: () => void;
  onExportExcel: (format: ExcelBookFormat) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  canEdit?: boolean;
}

function getSeparationBadgeClass(type: SeparationLeaveType): string {
  if (type === 'resignation') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (type === 'retirement') return 'bg-indigo-50 text-indigo-800 border-indigo-200';
  return 'bg-rose-50 text-rose-800 border-rose-200';
}

export function ArchiveView({
  records,
  filteredRecords,
  search,
  typeFilter,
  onSearchChange,
  onTypeFilterChange,
  onResetFilters,
  onViewEmployee,
  onEditRecord,
  onChangeSeparationType,
  onReinstateEmployee,
  onPrintReport,
  onExportExcel,
  onExportCsv,
  onExportPdf,
  canEdit = true,
}: ArchiveViewProps) {
  const resignationCount = records.filter((r) => r.separationType === 'resignation').length;
  const retirementCount = records.filter((r) => r.separationType === 'retirement').length;
  const terminationCount = records.filter((r) => r.separationType === 'termination').length;

  const hasFilters = search.trim() !== '' || typeFilter !== 'all';

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0E2439] text-[#E5CF97] flex items-center justify-center shrink-0">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0E2439]">
              أرشيف المنتهية خدماتهم (استقالة / تقاعد / إنهاء خدمات)
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              يتم ترحيل أي موظف تلقائياً من «بيانات الموظفين» إلى هذا الأرشيف عند تسجيل استقالة أو
              تقاعد أو إنهاء خدمات، مع حفظ كامل بياناته وسجلاته وإمكانية إعادته للخدمة في أي وقت.
            </p>
          </div>
        </div>
        <div className="bg-[#F4F7FB] border border-slate-200 rounded-lg px-4 py-2 text-center shrink-0">
          <p className="text-[11px] text-slate-500">إجمالي الأرشيف</p>
          <p className="text-xl font-bold text-[#0E2439] tabular-nums">{records.length}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-quick-search="archive"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ابحث بالاسم، رقم الملف، هوية العمل، الرقم المدني، القسم، أو رقم القرار... (/)"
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPrintReport}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة الأرشيف
            </button>
            <ExportMenu
              disabled={filteredRecords.length === 0}
              onExportExcel={onExportExcel}
              onExportCsv={onExportCsv}
              onExportPdf={onExportPdf}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <FilterChip
              active={typeFilter === 'all'}
              label="الكل"
              count={records.length}
              onClick={() => onTypeFilterChange('all')}
            />
            <FilterChip
              active={typeFilter === 'resignation'}
              label="استقالة"
              count={resignationCount}
              tone="amber"
              onClick={() => onTypeFilterChange(typeFilter === 'resignation' ? 'all' : 'resignation')}
            />
            <FilterChip
              active={typeFilter === 'retirement'}
              label="تقاعد"
              count={retirementCount}
              tone="indigo"
              onClick={() => onTypeFilterChange(typeFilter === 'retirement' ? 'all' : 'retirement')}
            />
            <FilterChip
              active={typeFilter === 'termination'}
              label="إنهاء خدمات"
              count={terminationCount}
              tone="rose"
              onClick={() => onTypeFilterChange(typeFilter === 'termination' ? 'all' : 'termination')}
            />
          </div>

          <div className="flex items-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-semibold text-[#9E7B3B] hover:underline whitespace-nowrap"
              >
                إعادة ضبط
              </button>
            )}
            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
              عرض {filteredRecords.length} من {records.length}
            </span>
          </div>
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {records.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Archive className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#0E2439] mb-1.5">
              الأرشيف فارغ حالياً
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              عند تسجيل إجراء (استقالة، تقاعد، أو إنهاء خدمات) لأي موظف من قائمة الإجازات أو من داخل
              ملف الموظف، سينتقل تلقائياً إلى هنا ويختفي من كشف الموظفين الحاليين.
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600 mb-3">لا توجد نتائج مطابقة للبحث أو التصفية.</p>
            <button
              type="button"
              onClick={onResetFilters}
              className="text-sm font-semibold text-[#0E2439] underline"
            >
              إعادة ضبط التصفية
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead className="bg-[#F9FAFB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-3 text-center w-12">م</th>
                    <th className="px-4 py-3">اسم الموظف والوظيفة</th>
                    <th className="px-3 py-3 whitespace-nowrap">رقم الملف</th>
                    <th className="px-4 py-3 whitespace-nowrap">هوية العمل / المدني</th>
                    <th className="px-3 py-3 whitespace-nowrap">الدرجة</th>
                    <th className="px-3 py-3 whitespace-nowrap">الجنسية</th>
                    <th className="px-4 py-3 whitespace-nowrap">قسم العمل</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">نوع الترحيل</th>
                    <th className="px-4 py-3 whitespace-nowrap">تاريخ الترحيل</th>
                    <th className="px-4 py-3 whitespace-nowrap">رقم / تاريخ القرار</th>
                    <th className="px-4 py-3">السبب / الملاحظات</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredRecords.map((rec, idx) => (
                    <tr key={rec.employee.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3 py-3 text-center text-xs font-semibold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onViewEmployee(rec)}
                          className="font-bold text-[#0E2439] hover:text-[#0E5690] text-right block"
                        >
                          {rec.employee.fullName || 'بدون اسم'}
                        </button>
                        <p className="text-xs text-slate-500 mt-0.5">{rec.employee.jobTitle || '—'}</p>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs tabular-nums font-semibold text-[#0E5690] whitespace-nowrap" dir="ltr">
                        {rec.employee.fileNumber || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="text-[#0E2439] font-semibold">
                          {rec.employee.workId || '—'}
                        </div>
                        <div className="text-slate-500 mt-0.5">{rec.employee.civilId || '—'}</div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {rec.employee.grade || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {rec.employee.nationality || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {rec.employee.department || '—'}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {canEdit && onChangeSeparationType ? (
                          <select
                            value={rec.separationType}
                            aria-label={`تغيير نوع الترحيل للموظف ${rec.employee.fullName || ''}`}
                            title="اختر لتعديل نوع الترحيل فوراً"
                            onChange={(e) => {
                              const nextType = e.target.value as SeparationLeaveType;
                              if (nextType !== rec.separationType) {
                                onChangeSeparationType(rec, nextType);
                              }
                            }}
                            className={`px-2 py-1 text-[11px] font-bold border rounded-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0E2439]/30 transition-colors ${getSeparationBadgeClass(
                              rec.separationType,
                            )}`}
                          >
                            <option value="resignation" className="bg-white text-slate-800">
                              {LEAVE_TYPE_LABELS.resignation}
                            </option>
                            <option value="retirement" className="bg-white text-slate-800">
                              {LEAVE_TYPE_LABELS.retirement}
                            </option>
                            <option value="termination" className="bg-white text-slate-800">
                              {LEAVE_TYPE_LABELS.termination}
                            </option>
                          </select>
                        ) : (
                          <span
                            className={`inline-block px-2.5 py-1 text-[11px] font-bold border rounded-md ${getSeparationBadgeClass(
                              rec.separationType,
                            )}`}
                          >
                            {LEAVE_TYPE_LABELS[rec.separationType]}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatArabicDate(rec.separationDate)}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap" dir="ltr">
                        <div>{rec.separationLeave.decisionNumber || '—'}</div>
                        {rec.separationLeave.decisionDate && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatArabicDate(rec.separationLeave.decisionDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-[200px] truncate">
                        {rec.separationLeave.reason || rec.employee.notes || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewEmployee(rec)}
                            title="عرض الملف"
                            aria-label={`عرض ملف ${rec.employee.fullName}`}
                            className="p-1.5 text-slate-600 hover:text-[#0E2439] hover:bg-slate-100 rounded-lg"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canEdit && onEditRecord && (
                            <button
                              type="button"
                              onClick={() => onEditRecord(rec)}
                              title="تعديل حالة الترحيل والتفاصيل"
                              aria-label={`تعديل حالة الترحيل لـ ${rec.employee.fullName}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#0E2439] bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200/80 whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3" />
                              تعديل
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onReinstateEmployee(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3 h-3" />
                              إعادة للخدمة
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredRecords.map((rec, idx) => (
                <div key={rec.employee.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => onViewEmployee(rec)}
                          className="text-sm font-bold text-[#0E2439] truncate text-right"
                        >
                          {rec.employee.fullName || 'بدون اسم'}
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {rec.employee.jobTitle || '—'} · {rec.employee.department || '—'}
                      </p>
                    </div>
                    {onChangeSeparationType ? (
                      <select
                        value={rec.separationType}
                        aria-label={`تغيير نوع الترحيل للموظف ${rec.employee.fullName || ''}`}
                        onChange={(e) => {
                          const nextType = e.target.value as SeparationLeaveType;
                          if (nextType !== rec.separationType) {
                            onChangeSeparationType(rec, nextType);
                          }
                        }}
                        className={`shrink-0 px-2 py-1 text-[11px] font-bold border rounded-md cursor-pointer focus:outline-none ${getSeparationBadgeClass(
                          rec.separationType,
                        )}`}
                      >
                        <option value="resignation" className="bg-white text-slate-800">
                          {LEAVE_TYPE_LABELS.resignation}
                        </option>
                        <option value="retirement" className="bg-white text-slate-800">
                          {LEAVE_TYPE_LABELS.retirement}
                        </option>
                        <option value="termination" className="bg-white text-slate-800">
                          {LEAVE_TYPE_LABELS.termination}
                        </option>
                      </select>
                    ) : (
                      <span
                        className={`shrink-0 px-2 py-0.5 text-[11px] font-bold border rounded-md ${getSeparationBadgeClass(
                          rec.separationType,
                        )}`}
                      >
                        {LEAVE_TYPE_LABELS[rec.separationType]}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-[#F9FAFB] rounded-lg p-2.5">
                    <div>
                      <span className="text-slate-400 block text-[10px]">رقم الملف</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0E5690]">
                        {rec.employee.fileNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">هوية العمل</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0E2439]">
                        {rec.employee.workId || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">الدرجة</span>
                      <span className="text-[#0E2439] font-medium">
                        {rec.employee.grade || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">الجنسية</span>
                      <span className="text-[#0E2439] font-medium">
                        {rec.employee.nationality || '—'}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block text-[10px]">تاريخ الترحيل</span>
                      <span className="font-mono tabular-nums text-[#0E2439]">
                        {formatArabicDate(rec.separationDate)}
                      </span>
                    </div>
                    {(rec.separationLeave.decisionNumber || rec.separationLeave.decisionDate) && (
                      <div className="col-span-2">
                        <span className="text-slate-400 text-[10px] ml-1">القرار الإداري:</span>
                        <span className="font-mono tabular-nums font-semibold text-[#0E2439]">
                          {rec.separationLeave.decisionNumber || '—'}
                          {rec.separationLeave.decisionDate
                            ? ` (${formatArabicDate(rec.separationLeave.decisionDate)})`
                            : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewEmployee(rec)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#0E2439] bg-white border border-slate-200 rounded-lg"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      عرض الملف
                    </button>
                    {canEdit && onEditRecord && (
                      <button
                        type="button"
                        onClick={() => onEditRecord(rec)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#0E2439] bg-slate-100 border border-slate-200 rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        تعديل
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onReinstateEmployee(rec)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        إعادة للخدمة
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function FilterChip({
  active,
  label,
  count,
  tone = 'slate',
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  tone?: 'slate' | 'amber' | 'indigo' | 'rose';
  onClick: () => void;
}) {
  const activeStyle =
    tone === 'amber'
      ? 'bg-amber-600 text-white border-amber-600'
      : tone === 'indigo'
        ? 'bg-indigo-700 text-white border-indigo-700'
        : tone === 'rose'
          ? 'bg-rose-700 text-white border-rose-700'
          : 'bg-[#0E2439] text-white border-[#0E2439]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
        active
          ? activeStyle
          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
      }`}
    >
      <span>{label}</span>
      <span
        className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
        }`}
      >
        {count}
      </span>
    </button>
  );
}
