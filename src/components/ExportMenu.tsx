import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ExcelBookFormat } from '../lib/exportUtils';

interface ExportMenuProps {
  disabled?: boolean;
  onExportExcel: (format: ExcelBookFormat) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
}

export function ExportMenu({
  disabled = false,
  onExportExcel,
  onExportCsv,
  onExportPdf,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        تصدير البيانات
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {open && (
        <div
          className="absolute left-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl py-1.5 z-30 shadow-lg"
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExportExcel('xlsx');
            }}
            className="w-full px-3.5 py-2.5 text-right flex items-center gap-3 hover:bg-slate-50 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#0E2439]">Excel حديث (.xlsx)</div>
              <div className="text-[11px] text-slate-500">Excel 2007 إلى 365 وجوجل شيت</div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExportExcel('xls');
            }}
            className="w-full px-3.5 py-2.5 text-right flex items-center gap-3 hover:bg-slate-50 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#0E2439]">Excel قديم (.xls)</div>
              <div className="text-[11px] text-slate-500">متوافق مع Excel 97 – 2003</div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExportCsv();
            }}
            className="w-full px-3.5 py-2.5 text-right flex items-center gap-3 hover:bg-slate-50 transition-colors"
          >
            <Download className="w-4 h-4 text-slate-600 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#0E2439]">ملف نصي (.csv)</div>
              <div className="text-[11px] text-slate-500">متوافق مع جميع البرامج</div>
            </div>
          </button>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExportPdf();
            }}
            className="w-full px-3.5 py-2.5 text-right flex items-center gap-3 hover:bg-slate-50 transition-colors"
          >
            <FileText className="w-4 h-4 text-red-700 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#0E2439]">تصدير PDF (.pdf)</div>
              <div className="text-[11px] text-slate-500">نسخة A4 مضغوطة جاهزة للحفظ</div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
