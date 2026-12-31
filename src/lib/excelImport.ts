import * as XLSX from 'xlsx';
import { Employee, EmployeeInput, EmploymentStatus, FIELD_LIMITS } from '../types/hr';

export type ImportFieldKey =
  | 'fullName'
  | 'fileNumber'
  | 'workId'
  | 'civilId'
  | 'jobTitle'
  | 'nationality'
  | 'grade'
  | 'department'
  | 'hireDate'
  | 'phone'
  | 'employmentStatus'
  | 'shiftAllowance'
  | 'siteAllowance'
  | 'notes';

export const IMPORT_FIELD_LABELS: Record<ImportFieldKey, string> = {
  fullName: 'اسم الموظف',
  fileNumber: 'رقم ملف الموظف',
  workId: 'هوية العمل',
  civilId: 'الرقم المدني',
  jobTitle: 'الوظيفة / المسمى',
  nationality: 'الجنسية',
  grade: 'الدرجة',
  department: 'قسم العمل',
  hireDate: 'تاريخ التعيين',
  phone: 'رقم الهاتف',
  employmentStatus: 'الحالة الوظيفية',
  shiftAllowance: 'بدل نوبة',
  siteAllowance: 'بدل موقع',
  notes: 'ملاحظات',
};

export const IMPORT_FIELD_KEYS: ImportFieldKey[] = [
  'fullName',
  'fileNumber',
  'workId',
  'civilId',
  'jobTitle',
  'grade',
  'nationality',
  'department',
  'hireDate',
  'phone',
  'employmentStatus',
  'shiftAllowance',
  'siteAllowance',
  'notes',
];

export type ColumnMapping = Record<ImportFieldKey, number>; // -1 means unmapped

export interface ParsedWorkbookSheet {
  name: string;
  headers: string[];
  rows: unknown[][];
}

export interface ParsedExcelFile {
  filename: string;
  sheets: ParsedWorkbookSheet[];
}

export interface MappedImportRow {
  rowNumber: number;
  input: EmployeeInput;
  duplicateReason: string | null;
}

export type ExcelImportMode = 'add' | 'update';
export type ExcelMatchKey = 'fullName' | 'workId' | 'civilId' | 'auto';
export type MatchRowStatus = 'matched' | 'unmatched' | 'ambiguous' | 'no_changes';

export interface MatchedUpdateRow {
  rowNumber: number;
  rawName: string;
  input: EmployeeInput;
  matchedEmployee: Employee | null;
  suggestedEmployees?: Employee[];
  matchStatus: MatchRowStatus;
  matchSource: 'workId' | 'civilId' | 'fullName' | 'manual' | null;
  patch: Partial<EmployeeInput>;
  changedFields: ImportFieldKey[];
}

const HEADER_ALIASES: Record<ImportFieldKey, string[]> = {
  fullName: [
    'اسم الموظف',
    'الاسم الكامل',
    'اسم كامل',
    'الاسم',
    'الموظف',
    'الاسم الرباعي',
    'الاسم الثلاثي',
    'full name',
    'employee name',
    'name',
  ],
  fileNumber: [
    'رقم ملف الموظف',
    'رقم الملف',
    'ملف الموظف',
    'رقم ملف',
    'ملف',
    'file number',
    'file no',
    'file num',
    'file id',
    'folder no',
  ],
  workId: [
    'هوية العمل',
    'رقم هوية العمل',
    'الرقم الوظيفي',
    'رقم الموظف',
    'كود الموظف',
    'رمز الموظف',
    'work id',
    'employee id',
    'emp id',
    'staff id',
  ],
  civilId: [
    'الرقم المدني',
    'رقم المدني',
    'المدني',
    'الهوية المدنية',
    'رقم الهوية',
    'رقم البطاقة',
    'البطاقة المدنية',
    'civil id',
    'civil no',
    'national id',
    'civilid',
  ],
  jobTitle: [
    'الوظيفة',
    'المسمى الوظيفي',
    'المسمى',
    'العمل',
    'مسمى الوظيفة',
    'job title',
    'position',
    'title',
    'role',
  ],
  nationality: [
    'الجنسية',
    'جنسية',
    'جنسيه',
    'البلد',
    'nationality',
    'citizen',
    'citizenship',
  ],
  grade: [
    'الدرجة',
    'الدرجة الوظيفية',
    'درجة',
    'درجه',
    'درجة الموظف',
    'المرتبة',
    'الفئة',
    'grade',
    'rank',
    'step',
  ],
  department: [
    'قسم العمل',
    'القسم',
    'الإدارة',
    'الادارة',
    'المراقبة',
    'الشعبة',
    'الجهة',
    'مقر العمل',
    'المركز',
    'department',
    'dept',
    'division',
    'section',
  ],
  hireDate: [
    'تاريخ التعيين',
    'تاريخ المباشرة',
    'تاريخ الالتحاق',
    'تاريخ العمل',
    'التعيين',
    'hire date',
    'start date',
    'join date',
    'joining date',
  ],
  phone: [
    'رقم الهاتف',
    'الهاتف',
    'الجوال',
    'رقم الجوال',
    'النقال',
    'رقم النقال',
    'التليفون',
    'تليفون',
    'هاتف',
    'phone',
    'mobile',
    'tel',
    'telephone',
  ],
  employmentStatus: ['الحالة الوظيفية', 'حالة الموظف', 'الحالة', 'الوضع الوظيفي', 'status'],
  shiftAllowance: ['بدل نوبة', 'بدل النوبة', 'نوبة', 'shift allowance', 'shift'],
  siteAllowance: ['بدل موقع', 'بدل الموقع', 'موقع', 'site allowance', 'site'],
  notes: ['ملاحظات', 'ملاحظة', 'البيان', 'notes', 'note', 'remarks', 'comments'],
};

function toLatinDigits(str: string): string {
  return str.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function normalizeHeader(h: unknown): string {
  return toLatinDigits(String(h ?? ''))
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[_:\-/\\()]/g, ' ')
    .replace(/\s+/g, ' ');
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {
    fullName: -1,
    fileNumber: -1,
    workId: -1,
    civilId: -1,
    jobTitle: -1,
    nationality: -1,
    grade: -1,
    department: -1,
    hireDate: -1,
    phone: -1,
    employmentStatus: -1,
    shiftAllowance: -1,
    siteAllowance: -1,
    notes: -1,
  };

  const normHeaders = headers.map(normalizeHeader);
  const usedCols = new Set<number>();

  // Pass 1: exact normalized match
  for (const field of IMPORT_FIELD_KEYS) {
    const aliases = HEADER_ALIASES[field].map(normalizeHeader);
    const idx = normHeaders.findIndex((h, col) => !usedCols.has(col) && h && aliases.includes(h));
    if (idx !== -1) {
      mapping[field] = idx;
      usedCols.add(idx);
    }
  }

  // Pass 2: partial contains match
  for (const field of IMPORT_FIELD_KEYS) {
    if (mapping[field] !== -1) continue;
    const aliases = HEADER_ALIASES[field].map(normalizeHeader);
    const idx = normHeaders.findIndex(
      (h, col) =>
        !usedCols.has(col) &&
        h &&
        aliases.some((alias) => alias.length >= 3 && (h.includes(alias) || alias.includes(h))),
    );
    if (idx !== -1) {
      mapping[field] = idx;
      usedCols.add(idx);
    }
  }

  return mapping;
}

export async function readExcelOrCsvFile(file: File): Promise<ParsedExcelFile> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheets: ParsedWorkbookSheet[] = [];

  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: true,
      defval: '',
    });
    if (aoa.length === 0) continue;

    // Pick first row with at least 2 non-empty cells (or first non-empty row) as header
    let headerIdx = 0;
    for (let i = 0; i < Math.min(10, aoa.length); i += 1) {
      const nonEmpty = aoa[i].filter((c) => String(c ?? '').trim() !== '').length;
      if (nonEmpty >= 2) {
        headerIdx = i;
        break;
      }
    }

    const rawHeaderRow = aoa[headerIdx] || [];
    const maxCols = Math.max(
      rawHeaderRow.length,
      ...aoa.slice(headerIdx + 1, headerIdx + 20).map((r) => r.length),
    );
    const headers = Array.from({ length: maxCols }, (_, i) => {
      const h = String(rawHeaderRow[i] ?? '').trim();
      return h || `عمود ${i + 1}`;
    });

    const dataRows = aoa
      .slice(headerIdx + 1)
      .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));

    sheets.push({
      name,
      headers,
      rows: dataRows,
    });
  }

  if (sheets.length === 0) {
    throw new Error('لم يتم العثور على بيانات داخل الملف. تأكد من أن الملف يحتوي على جدول.');
  }

  return { filename: file.name, sheets };
}

function parseCellDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    if (y >= 1940 && y <= 2100) return `${y}-${m}-${d}`;
    return '';
  }

  if (typeof val === 'number' && Number.isFinite(val) && val > 1000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y >= 1940 && parsed.y <= 2100) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  const s = toLatinDigits(String(val)).trim();
  if (!s) return '';

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y >= 1940 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (y >= 1940 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return '';
}

function parseBooleanCell(val: unknown): boolean {
  const s = normalizeHeader(val);
  if (!s) return false;
  return ['نعم', 'يستحق', 'مشمول', 'موجود', 'صح', 'yes', 'true', '1', 'y', 'ok', '✓', 'x'].includes(
    s,
  );
}

function parseStatusCell(val: unknown): EmploymentStatus {
  const s = normalizeHeader(val);
  if (!s) return 'active';
  if (s.includes('اجازه') || s.includes('مجاز') || s.includes('leave')) return 'on_leave';
  return 'active';
}

function readText(val: unknown, max: number): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return parseCellDate(val);
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Avoid scientific notation for long IDs like Civil IDs
    const s = Number.isInteger(val) ? String(val) : String(val);
    return s.trim().slice(0, max);
  }
  return toLatinDigits(String(val)).trim().slice(0, max);
}

export function buildImportPreview(
  sheet: ParsedWorkbookSheet,
  mapping: ColumnMapping,
  existingEmployees: Employee[],
): MappedImportRow[] {
  const existingWorkIds = new Set(
    existingEmployees.map((e) => e.workId.trim().toLowerCase()).filter(Boolean),
  );
  const existingCivilIds = new Set(
    existingEmployees.map((e) => e.civilId.trim()).filter(Boolean),
  );
  const seenWorkIds = new Set<string>();
  const seenCivilIds = new Set<string>();

  const result: MappedImportRow[] = [];

  sheet.rows.forEach((row, idx) => {
    const get = (field: ImportFieldKey) => {
      const col = mapping[field];
      return col >= 0 && col < row.length ? row[col] : '';
    };

    const fullName = readText(get('fullName'), FIELD_LIMITS.fullName.max);
    const fileNumber = readText(get('fileNumber'), FIELD_LIMITS.fileNumber.max);
    const workId = readText(get('workId'), FIELD_LIMITS.workId.max);
    const civilId = toLatinDigits(readText(get('civilId'), FIELD_LIMITS.civilId.max * 2))
      .replace(/[^0-9]/g, '')
      .slice(0, FIELD_LIMITS.civilId.max);
    const jobTitle = readText(get('jobTitle'), FIELD_LIMITS.jobTitle.max);
    const nationality = readText(get('nationality'), FIELD_LIMITS.nationality.max);
    const grade = readText(get('grade'), FIELD_LIMITS.grade.max);
    const department = readText(get('department'), FIELD_LIMITS.department.max);
    const hireDate = parseCellDate(get('hireDate'));
    const phone = readText(get('phone'), FIELD_LIMITS.phone.max);
    const employmentStatus = parseStatusCell(get('employmentStatus'));
    const shiftAllowance = parseBooleanCell(get('shiftAllowance'));
    const siteAllowance = parseBooleanCell(get('siteAllowance'));
    const notes = readText(get('notes'), FIELD_LIMITS.notes.max);

    // Skip totally empty mapped rows
    if (
      !fullName &&
      !fileNumber &&
      !workId &&
      !civilId &&
      !jobTitle &&
      !nationality &&
      !grade &&
      !department &&
      !phone
    ) {
      return;
    }

    const workLower = workId.toLowerCase();
    let duplicateReason: string | null = null;
    if (workLower && existingWorkIds.has(workLower)) {
      duplicateReason = 'هوية العمل مسجلة مسبقاً';
    } else if (civilId && existingCivilIds.has(civilId)) {
      duplicateReason = 'الرقم المدني مسجل مسبقاً';
    } else if (workLower && seenWorkIds.has(workLower)) {
      duplicateReason = 'هوية عمل مكررة داخل الملف';
    } else if (civilId && seenCivilIds.has(civilId)) {
      duplicateReason = 'رقم مدني مكرر داخل الملف';
    }

    if (workLower) seenWorkIds.add(workLower);
    if (civilId) seenCivilIds.add(civilId);

    result.push({
      rowNumber: idx + 1,
      input: {
        fullName,
        fileNumber,
        workId,
        civilId,
        jobTitle,
        nationality,
        grade,
        department,
        hireDate,
        phone,
        employmentStatus,
        shiftAllowance,
        siteAllowance,
        notes,
      },
      duplicateReason,
    });
  });

  return result;
}

export function normalizeArabicNameForMatch(name: unknown): string {
  let s = toLatinDigits(String(name ?? ''))
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '') // strip hidden bidi/zero-width chars from Excel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // remove tashkeel and tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[.,،؛:;_\-()/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  // Note: JS \b only works on ASCII, so use explicit (^|\s) boundary for Arabic!
  s = s.replace(/(^|\s)عبد\s+(ال[^\s]+)/g, '$1عبد$2');
  s = s.replace(/(^|\s)عبد\s+(ال[^\s]+)/g, '$1عبد$2');
  s = s.replace(/(^|\s)ابن\s+/g, '$1بن ');
  return s.replace(/\s+/g, ' ').trim();
}

function getNormalizedTokens(name: string): string[] {
  return normalizeArabicNameForMatch(name)
    .split(' ')
    .filter((t) => t.length >= 2);
}

function findSuggestedEmployees(
  rawName: string,
  allEmployees: { emp: Employee; tokens: string[] }[],
  limitCount = 4,
): Employee[] {
  const queryTokens = getNormalizedTokens(rawName);
  if (queryTokens.length < 2) return [];
  const querySet = new Set(queryTokens);

  const scored: { emp: Employee; score: number }[] = [];
  for (const item of allEmployees) {
    if (item.tokens.length === 0) continue;
    let shared = 0;
    for (const t of item.tokens) {
      if (querySet.has(t)) shared += 1;
    }
    if (shared < 2) continue;
    const denom = Math.max(queryTokens.length, item.tokens.length);
    const ratio = shared / denom;
    const firstMatchBonus = queryTokens[0] === item.tokens[0] ? 0.25 : 0;
    const score = ratio + firstMatchBonus;
    if (ratio >= 0.45 || shared >= 3) {
      scored.push({ emp: item.emp, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limitCount)
    .map((s) => s.emp);
}

export function exportUnmatchedUpdateRowsExcel(rows: MatchedUpdateRow[]) {
  const data = rows.map((r, idx) => ({
    م: idx + 1,
    'الاسم في الملف': r.rawName,
    'رقم ملف الموظف': r.input.fileNumber || '',
    'تاريخ التعيين': r.input.hireDate || '',
    الدرجة: r.input.grade || '',
    الجنسية: r.input.nationality || '',
    'هوية العمل': r.input.workId || '',
    'الرقم المدني': r.input.civilId || '',
    السبب: r.matchStatus === 'ambiguous' ? 'أكثر من موظف بنفس الاسم بالبرنامج' : 'غير موجود أو اختلاف في كتابة الاسم',
    'أقرب اسم مقترح بالبرنامج': r.suggestedEmployees?.[0]?.fullName || '',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'غير المطابقين');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `الاسماء_غير_المطابقة_${today}.xlsx`);
}

export function buildUpdatePreview(
  sheet: ParsedWorkbookSheet,
  mapping: ColumnMapping,
  existingEmployees: Employee[],
  matchKey: ExcelMatchKey,
  onlyFillNonEmpty = true,
  manualMatches: Record<number, string> = {},
): MatchedUpdateRow[] {
  const byId = new Map<string, Employee>();
  const byWorkId = new Map<string, Employee[]>();
  const byCivilId = new Map<string, Employee[]>();
  const byName = new Map<string, Employee[]>();
  const tokenizedEmployees = existingEmployees.map((emp) => ({
    emp,
    tokens: getNormalizedTokens(emp.fullName),
  }));

  const pushToMap = (map: Map<string, Employee[]>, key: string, emp: Employee) => {
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(emp);
    else map.set(key, [emp]);
  };

  for (const emp of existingEmployees) {
    byId.set(emp.id, emp);
    pushToMap(byWorkId, toLatinDigits(emp.workId).trim().toLowerCase(), emp);
    pushToMap(byCivilId, toLatinDigits(emp.civilId).replace(/[^0-9]/g, ''), emp);
    pushToMap(byName, normalizeArabicNameForMatch(emp.fullName), emp);
  }

  const result: MatchedUpdateRow[] = [];

  sheet.rows.forEach((row, idx) => {
    const get = (field: ImportFieldKey) => {
      const col = mapping[field];
      return col >= 0 && col < row.length ? row[col] : '';
    };

    const rawFullName = readText(get('fullName'), FIELD_LIMITS.fullName.max);
    const fileNumber = readText(get('fileNumber'), FIELD_LIMITS.fileNumber.max);
    const workId = readText(get('workId'), FIELD_LIMITS.workId.max);
    const civilId = toLatinDigits(readText(get('civilId'), FIELD_LIMITS.civilId.max * 2))
      .replace(/[^0-9]/g, '')
      .slice(0, FIELD_LIMITS.civilId.max);
    const jobTitle = readText(get('jobTitle'), FIELD_LIMITS.jobTitle.max);
    const nationality = readText(get('nationality'), FIELD_LIMITS.nationality.max);
    const grade = readText(get('grade'), FIELD_LIMITS.grade.max);
    const department = readText(get('department'), FIELD_LIMITS.department.max);
    const hireDate = parseCellDate(get('hireDate'));
    const phone = readText(get('phone'), FIELD_LIMITS.phone.max);
    const rawStatus = readText(get('employmentStatus'), 40);
    const employmentStatus = rawStatus ? parseStatusCell(get('employmentStatus')) : 'active';
    const rawShift = readText(get('shiftAllowance'), 20);
    const shiftAllowance = rawShift ? parseBooleanCell(get('shiftAllowance')) : false;
    const rawSite = readText(get('siteAllowance'), 20);
    const siteAllowance = rawSite ? parseBooleanCell(get('siteAllowance')) : false;
    const notes = readText(get('notes'), FIELD_LIMITS.notes.max);

    if (
      !rawFullName &&
      !fileNumber &&
      !workId &&
      !civilId &&
      !jobTitle &&
      !nationality &&
      !grade &&
      !department &&
      !hireDate &&
      !phone
    ) {
      return;
    }

    const input: EmployeeInput = {
      fullName: rawFullName,
      fileNumber,
      workId,
      civilId,
      jobTitle,
      nationality,
      grade,
      department,
      hireDate,
      phone,
      employmentStatus,
      shiftAllowance,
      siteAllowance,
      notes,
    };

    // Resolve matched employee based on manual override or chosen matchKey
    let candidates: Employee[] = [];
    let matchSource: 'workId' | 'civilId' | 'fullName' | 'manual' | null = null;
    const rowNumber = idx + 1;
    const manualEmpId = manualMatches[rowNumber];
    if (manualEmpId && byId.has(manualEmpId)) {
      candidates = [byId.get(manualEmpId)!];
      matchSource = 'manual';
    }

    const tryWorkId = () => {
      const k = workId.trim().toLowerCase();
      if (!k) return;
      const list = byWorkId.get(k);
      if (list && list.length > 0) {
        candidates = list;
        matchSource = 'workId';
      }
    };
    const tryCivilId = () => {
      if (!civilId) return;
      const list = byCivilId.get(civilId);
      if (list && list.length > 0) {
        candidates = list;
        matchSource = 'civilId';
      }
    };
    const tryName = () => {
      const k = normalizeArabicNameForMatch(rawFullName);
      if (!k) return;
      const list = byName.get(k);
      if (list && list.length > 0) {
        candidates = list;
        matchSource = 'fullName';
      }
    };

    if (candidates.length === 0) {
      if (matchKey === 'workId') {
        tryWorkId();
      } else if (matchKey === 'civilId') {
        tryCivilId();
      } else if (matchKey === 'fullName') {
        tryName();
      } else {
        tryWorkId();
        if (candidates.length === 0) tryCivilId();
        if (candidates.length === 0) tryName();
      }
    }

    if (candidates.length === 0) {
      result.push({
        rowNumber,
        rawName: rawFullName,
        input,
        matchedEmployee: null,
        suggestedEmployees: findSuggestedEmployees(rawFullName, tokenizedEmployees),
        matchStatus: 'unmatched',
        matchSource: null,
        patch: {},
        changedFields: [],
      });
      return;
    }

    if (candidates.length > 1) {
      result.push({
        rowNumber,
        rawName: rawFullName,
        input,
        matchedEmployee: null,
        suggestedEmployees: candidates,
        matchStatus: 'ambiguous',
        matchSource,
        patch: {},
        changedFields: [],
      });
      return;
    }

    const emp = candidates[0];
    const patch: Partial<EmployeeInput> = {};
    const changedFields: ImportFieldKey[] = [];

    const considerString = (
      field:
        | 'fullName'
        | 'fileNumber'
        | 'workId'
        | 'civilId'
        | 'jobTitle'
        | 'nationality'
        | 'grade'
        | 'department'
        | 'hireDate'
        | 'phone'
        | 'notes',
      nextVal: string,
      currentVal: string,
    ) => {
      if (mapping[field] < 0) return;
      if (field === 'fullName' && (matchSource === 'fullName' || matchSource === 'manual')) return;
      if (onlyFillNonEmpty && !nextVal) return;
      const cleanNext = nextVal.trim();
      const cleanCurr = (currentVal || '').trim();
      if (cleanNext !== cleanCurr) {
        patch[field] = cleanNext;
        changedFields.push(field);
      }
    };

    considerString('fullName', rawFullName, emp.fullName);
    considerString('fileNumber', fileNumber, emp.fileNumber || '');
    considerString('workId', workId, emp.workId);
    considerString('civilId', civilId, emp.civilId);
    considerString('jobTitle', jobTitle, emp.jobTitle);
    considerString('nationality', nationality, emp.nationality || '');
    considerString('grade', grade, emp.grade || '');
    considerString('department', department, emp.department);
    considerString('hireDate', hireDate, emp.hireDate);
    considerString('phone', phone, emp.phone);
    considerString('notes', notes, emp.notes || '');

    if (mapping.employmentStatus >= 0 && rawStatus) {
      if (employmentStatus !== emp.employmentStatus) {
        patch.employmentStatus = employmentStatus;
        changedFields.push('employmentStatus');
      }
    }
    if (mapping.shiftAllowance >= 0 && rawShift) {
      if (shiftAllowance !== emp.shiftAllowance) {
        patch.shiftAllowance = shiftAllowance;
        changedFields.push('shiftAllowance');
      }
    }
    if (mapping.siteAllowance >= 0 && rawSite) {
      if (siteAllowance !== emp.siteAllowance) {
        patch.siteAllowance = siteAllowance;
        changedFields.push('siteAllowance');
      }
    }

    result.push({
      rowNumber: idx + 1,
      rawName: rawFullName,
      input,
      matchedEmployee: emp,
      matchStatus: changedFields.length > 0 ? 'matched' : 'no_changes',
      matchSource,
      patch,
      changedFields,
    });
  });

  return result;
}
