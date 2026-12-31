import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import {
  ArchivedEmployeeRecord,
  Employee,
  EMPLOYMENT_STATUS_LABELS,
  getLeaveTypeDisplay,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LeaveRecord,
} from '../types/hr';
import { formatArabicDate } from './validation';

export type ExcelBookFormat = 'xlsx' | 'xls';

function buildWorkbook(
  sheetName: string,
  headers: string[],
  rows: (string | number)[][],
  colWidths: number[],
): XLSX.WorkBook {
  const aoa: (string | number)[][] = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = colWidths.map((wch) => ({ wch }));
  ws['!views'] = [{ rightToLeft: true }];
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: Math.max(0, rows.length), c: headers.length - 1 },
    }),
  };

  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: sheetName,
    Author: 'GHASSAN ALESSA',
    LastAuthor: 'GHASSAN ALESSA',
    Company: 'GHASSAN ALESSA',
    Comments: '© GHASSAN ALESSA',
  };
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  return wb;
}

export function exportEmployeesExcel(
  employees: Employee[],
  format: ExcelBookFormat,
  options?: { sheetTitle?: string; filePrefix?: string },
): void {
  const headers = [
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

  const rows = employees.map((e, idx) => [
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

  const colWidths = [5, 28, 15, 14, 18, 22, 12, 14, 22, 14, 15, 16, 11, 11, 28];
  const sheetTitle = options?.sheetTitle || 'بيانات الموظفين';
  const filePrefix = options?.filePrefix || 'تقرير_الموظفين_الخدمات_العامة';
  const wb = buildWorkbook(sheetTitle, headers, rows, colWidths);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = format === 'xls' ? `${filePrefix}_${stamp}.xls` : `${filePrefix}_${stamp}.xlsx`;

  XLSX.writeFile(wb, filename, {
    bookType: format === 'xls' ? 'biff8' : 'xlsx',
    compression: format === 'xlsx',
  });
}

export function exportLeavesExcel(leaves: LeaveRecord[], format: ExcelBookFormat): void {
  const headers = [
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

  const rows = leaves.map((lv, idx) => [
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

  const colWidths = [5, 28, 14, 18, 22, 18, 14, 14, 12, 15, 15, 14, 12, 30];
  const wb = buildWorkbook('سجل الإجازات', headers, rows, colWidths);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename =
    format === 'xls'
      ? `كشف_الإجازات_الخدمات_العامة_${stamp}.xls`
      : `كشف_الإجازات_الخدمات_العامة_${stamp}.xlsx`;

  XLSX.writeFile(wb, filename, {
    bookType: format === 'xls' ? 'biff8' : 'xlsx',
    compression: format === 'xlsx',
  });
}

export function exportLeavesCsv(leaves: LeaveRecord[]): void {
  const headers = [
    'م',
    'اسم الموظف',
    'هوية العمل',
    'الرقم المدني',
    'قسم العمل',
    'نوع الإجازة',
    'من تاريخ',
    'إلى تاريخ',
    'المدة',
    'وقت الاستئذان',
    'رقم القرار',
    'تاريخ القرار',
    'الحالة',
    'السبب / الملاحظات',
  ];

  const rows = leaves.map((lv, idx) => [
    String(idx + 1),
    lv.employeeName,
    lv.workId,
    lv.civilId,
    lv.department,
    getLeaveTypeDisplay(lv),
    formatArabicDate(lv.startDate),
    lv.leaveType === 'permission' ? formatArabicDate(lv.startDate) : formatArabicDate(lv.endDate),
    lv.leaveType === 'permission' ? 'استئذان' : `${lv.daysCount} يوم`,
    lv.leaveType === 'permission' ? lv.permissionTime || '' : '',
    lv.decisionNumber || '',
    formatArabicDate(lv.decisionDate),
    LEAVE_STATUS_LABELS[lv.status],
    lv.reason || '',
  ]);

  const escape = (cell: string) => `"${String(cell).replace(/"/g, '""')}"`;
  const csvContent =
    '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `كشف_الإجازات_الخدمات_العامة_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports a rendered Arabic RTL report node to an A4 PDF file with crisp native browser
 * Arabic shaping. Clones the node at full A4 pixel width off-screen so exporting from
 * narrow phone screens never clips columns or wraps headers awkwardly.
 */
export async function exportReportNodeToPdf(
  element: HTMLElement,
  filename: string,
  orientation: 'landscape' | 'portrait',
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const baseWidth = orientation === 'landscape' ? 1122 : 794;

  // Build an isolated off-screen wrapper with true A4 pixel width and full opacity
  const wrapper = document.createElement('div');
  wrapper.setAttribute('dir', 'rtl');
  wrapper.style.position = 'fixed';
  wrapper.style.top = '0';
  wrapper.style.left = '-14000px';
  wrapper.style.width = `${baseWidth}px`;
  wrapper.style.minWidth = `${baseWidth}px`;
  wrapper.style.background = '#ffffff';
  wrapper.style.zIndex = '-1';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.margin = '0';
  wrapper.style.padding = '0';

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = `${baseWidth}px`;
  clone.style.minWidth = `${baseWidth}px`;
  clone.style.maxWidth = 'none';
  clone.style.margin = '0';
  clone.style.border = '0';
  clone.style.borderRadius = '0';
  clone.style.boxShadow = 'none';
  clone.style.background = '#ffffff';
  clone.style.boxSizing = 'border-box';
  clone.style.padding = orientation === 'landscape' ? '18px 20px' : '22px 24px';

  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);

  let dataUrl = '';
  let captureWidth = baseWidth;
  let captureHeight = 0;
  let rowBreakPointsPx: number[] = [];

  try {
    // Wait for layout & images inside the clone to settle
    const imgs = Array.from(clone.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (im) =>
          im.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                im.addEventListener('load', () => res(), { once: true });
                im.addEventListener('error', () => res(), { once: true });
              }),
      ),
    );
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

    captureWidth = Math.max(baseWidth, Math.ceil(clone.scrollWidth));
    if (captureWidth > baseWidth) {
      wrapper.style.width = `${captureWidth}px`;
      wrapper.style.minWidth = `${captureWidth}px`;
      clone.style.width = `${captureWidth}px`;
      clone.style.minWidth = `${captureWidth}px`;
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
    captureHeight = Math.ceil(Math.max(clone.scrollHeight, clone.getBoundingClientRect().height));

    // Measure safe break Y positions (bottoms of table rows and signature blocks)
    const cloneTop = clone.getBoundingClientRect().top;
    const candidates = Array.from(
      clone.querySelectorAll('tbody tr, [data-pdf-block="true"]'),
    ) as HTMLElement[];
    rowBreakPointsPx = Array.from(
      new Set(
        candidates
          .map((el) => Math.round(el.getBoundingClientRect().bottom - cloneTop))
          .filter((y) => y > 0 && y < captureHeight),
      ),
    ).sort((a, b) => a - b);

    const captureOptions = {
      width: captureWidth,
      height: captureHeight,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    };

    try {
      dataUrl = await toPng(clone, captureOptions);
    } catch {
      dataUrl = await toPng(clone, { ...captureOptions, skipFonts: true });
    }
  } finally {
    document.body.removeChild(wrapper);
  }

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load rendered report image'));
    img.src = dataUrl;
  });

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  pdf.setProperties({
    author: 'GHASSAN ALESSA',
    creator: 'GHASSAN ALESSA',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = orientation === 'landscape' ? 5 : 7;
  const marginTop = orientation === 'landscape' ? 5 : 7;
  const marginBottom = orientation === 'landscape' ? 11 : 12;

  const usableWidth = pageWidth - marginX * 2;
  const usableHeight = pageHeight - marginTop - marginBottom;

  const scaledHeight = (img.height * usableWidth) / img.width;

  if (scaledHeight <= usableHeight) {
    // Fits neatly at full width on a single crisp A4 page
    pdf.addImage(dataUrl, 'PNG', marginX, marginTop, usableWidth, scaledHeight, undefined, 'FAST');
  } else if (scaledHeight <= usableHeight * 1.38) {
    // Slightly taller than one page: scale down proportionally to fit neatly on ONE A4 page
    const fitWidth = (img.width * usableHeight) / img.height;
    const offsetX = (pageWidth - fitWidth) / 2;
    pdf.addImage(dataUrl, 'PNG', offsetX, marginTop, fitWidth, usableHeight, undefined, 'FAST');
  } else {
    // Multi-page report: snap every slice cleanly to table row boundaries
    const pxScaleY = img.height / captureHeight;
    const imgPxPerMm = img.width / usableWidth;
    const maxSliceImgPx = Math.floor(usableHeight * imgPxPerMm);
    const scaledBreaks = rowBreakPointsPx.map((y) => Math.round(y * pxScaleY));

    let yOffsetPx = 0;
    let pageIndex = 0;

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = img.width;
    const ctx = sliceCanvas.getContext('2d');

    while (yOffsetPx < img.height && ctx) {
      const remainingPx = img.height - yOffsetPx;
      let sliceEndPx = Math.min(img.height, yOffsetPx + maxSliceImgPx);

      if (remainingPx > maxSliceImgPx) {
        const candidatesInRange = scaledBreaks.filter(
          (b) => b > yOffsetPx + maxSliceImgPx * 0.35 && b <= sliceEndPx,
        );
        if (candidatesInRange.length > 0) {
          sliceEndPx = candidatesInRange[candidatesInRange.length - 1];
        }
      }

      const currentSlicePx = Math.max(1, sliceEndPx - yOffsetPx);
      sliceCanvas.height = currentSlicePx;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        img,
        0,
        yOffsetPx,
        img.width,
        currentSlicePx,
        0,
        0,
        img.width,
        currentSlicePx,
      );

      const sliceData = sliceCanvas.toDataURL('image/png');
      const sliceMmHeight = currentSlicePx / imgPxPerMm;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(sliceData, 'PNG', marginX, marginTop, usableWidth, sliceMmHeight, undefined, 'FAST');

      yOffsetPx = sliceEndPx;
      pageIndex += 1;
    }
  }

  // Stamp crisp page numbers (e.g. 1 / 2) and copyright footer on EVERY page
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    pdf.setPage(p);
    const footerLineY = pageHeight - marginBottom + 2.5;
    const footerTextY = pageHeight - 4.2;

    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, footerLineY, pageWidth - marginX, footerLineY);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(14, 36, 57);
    pdf.text(`${p} / ${totalPages}`, pageWidth / 2, footerTextY, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('© GHASSAN ALESSA', marginX, footerTextY, { align: 'left' });
  }

  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportFullBackupJson(employees: Employee[], leaves: LeaveRecord[]): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const payload = {
    exportedAt: new Date().toISOString(),
    owner: '© GHASSAN ALESSA',
    employeesCount: employees.length,
    leavesCount: leaves.length,
    employees: employees.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest),
    leaves: leaves.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `نسخة_احتياطية_الخدمات_العامة_${stamp}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportArchiveExcel(
  records: ArchivedEmployeeRecord[],
  format: ExcelBookFormat,
): void {
  const headers = [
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
    'نوع إنهاء الخدمة',
    'تاريخ الترحيل / القرار',
    'رقم القرار',
    'تاريخ القرار',
    'السبب / الملاحظات',
  ];

  const rows = records.map((r, idx) => [
    idx + 1,
    r.employee.fullName,
    r.employee.fileNumber || '',
    r.employee.workId,
    r.employee.civilId,
    r.employee.jobTitle,
    r.employee.grade || '',
    r.employee.nationality || '',
    r.employee.department,
    formatArabicDate(r.employee.hireDate),
    r.employee.phone,
    LEAVE_TYPE_LABELS[r.separationType],
    formatArabicDate(r.separationDate),
    r.separationLeave.decisionNumber || '',
    formatArabicDate(r.separationLeave.decisionDate),
    r.separationLeave.reason || r.employee.notes || '',
  ]);

  const colWidths = [5, 28, 15, 14, 18, 22, 12, 14, 22, 14, 15, 16, 16, 15, 14, 30];
  const wb = buildWorkbook('أرشيف المنتهية خدماتهم', headers, rows, colWidths);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename =
    format === 'xls'
      ? `أرشيف_المنتهية_خدماتهم_${stamp}.xls`
      : `أرشيف_المنتهية_خدماتهم_${stamp}.xlsx`;

  XLSX.writeFile(wb, filename, {
    bookType: format === 'xls' ? 'biff8' : 'xlsx',
    compression: format === 'xlsx',
  });
}

export function exportArchiveCsv(records: ArchivedEmployeeRecord[]): void {
  const headers = [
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
    'نوع إنهاء الخدمة',
    'تاريخ الترحيل / القرار',
    'رقم القرار',
    'تاريخ القرار',
    'السبب / الملاحظات',
  ];

  const rows = records.map((r, idx) => [
    String(idx + 1),
    r.employee.fullName,
    r.employee.fileNumber || '',
    r.employee.workId,
    r.employee.civilId,
    r.employee.jobTitle,
    r.employee.grade || '',
    r.employee.nationality || '',
    r.employee.department,
    formatArabicDate(r.employee.hireDate),
    r.employee.phone,
    LEAVE_TYPE_LABELS[r.separationType],
    formatArabicDate(r.separationDate),
    r.separationLeave.decisionNumber || '',
    formatArabicDate(r.separationLeave.decisionDate),
    r.separationLeave.reason || r.employee.notes || '',
  ]);

  const escape = (cell: string) => `"${String(cell).replace(/"/g, '""')}"`;
  const csvContent =
    '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `أرشيف_المنتهية_خدماتهم_${new Date().toISOString().slice(0, 10)}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
