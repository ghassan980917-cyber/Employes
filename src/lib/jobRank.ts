function normalizeTitle(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

const RANK_RULES: { rank: number; patterns: string[] }[] = [
  // Top ministry leadership
  { rank: 10, patterns: ['وكيل وزاره', 'وكيل الوزاره'] },
  { rank: 15, patterns: ['وكيل مساعد', 'وكيل المساعد'] },

  // Director tier (check deputy/assistant BEFORE plain director)
  { rank: 25, patterns: ['نائب مدير', 'مساعد مدير', 'مدير مساعد', 'وكيل مدير'] },
  { rank: 20, patterns: ['مدير عام', 'مدير اداره', 'المدير', 'مدير'] },

  // Controller / Supervisor of Division (مراقب)
  { rank: 35, patterns: ['نائب مراقب', 'مساعد مراقب', 'مراقب مساعد'] },
  { rank: 30, patterns: ['كبير مراقبين', 'المراقب', 'مراقب'] },

  // Head of Section (رئيس قسم)
  { rank: 45, patterns: ['نائب رئيس قسم', 'مساعد رئيس قسم', 'نائب رئيس شعبه'] },
  { rank: 40, patterns: ['رئيس قسم', 'رئيس شعبه', 'رئيس وحده', 'رئيس مكتب', 'رئيس مركز'] },

  // Engineers (check senior/assistant BEFORE plain engineer)
  { rank: 50, patterns: ['كبير مهندسين', 'رئيس مهندسين'] },
  { rank: 52, patterns: ['مهندس اختصاصي', 'مهندس اول'] },
  { rank: 58, patterns: ['مهندس مساعد', 'مساعد مهندس'] },
  { rank: 55, patterns: ['مهندسه', 'مهندس'] },

  // Advisors & Experts
  { rank: 60, patterns: ['مستشار', 'خبير'] },

  // Supervisors & Team Leads
  { rank: 65, patterns: ['كبير مشرفين', 'مشرف عام', 'مشرف اول'] },
  { rank: 68, patterns: ['رئيس نوبه', 'رئيس فريق', 'رئيس مجموعه', 'مشرف'] },

  // Specialists & Researchers
  { rank: 70, patterns: ['اختصاصي اول', 'اخصائي اول', 'اختصاصي', 'اخصائي'] },
  { rank: 75, patterns: ['باحث اول', 'باحث'] },

  // Technical / Professional / IT / Finance
  { rank: 80, patterns: ['محاسب', 'مدقق', 'مبرمج', 'محلل نظم', 'محلل', 'مصمم', 'مخرج', 'معد'] },

  // Technicians
  { rank: 85, patterns: ['كبير فنيين', 'فني اول', 'رئيس فنيين'] },
  { rank: 88, patterns: ['مساعد فني', 'فني مساعد', 'فنيه', 'فني'] },

  // Coordination & Secretarial
  { rank: 90, patterns: ['منسق اداري', 'منسق عام', 'منسق'] },
  { rank: 92, patterns: ['سكرتير تنفيذي', 'سكرتيره', 'سكرتير'] },

  // Administrative & Clerical
  { rank: 95, patterns: ['اداري اول', 'اداريه', 'اداري', 'كاتب', 'مدخل بيانات', 'مسجل', 'طابع', 'موظف'] },

  // Stores & Officers
  { rank: 100, patterns: ['امين مخزن', 'امين صندوق', 'امين عهده', 'مامور'] },

  // Crafts & Field Operations
  {
    rank: 105,
    patterns: [
      'ميكانيكي',
      'كهربائي',
      'نجار',
      'سباك',
      'حداد',
      'لحام',
      'صباغ',
      'تكييف',
      'مشغل',
      'مصور',
      'صيانه',
    ],
  },

  // Drivers, Support & Security
  {
    rank: 110,
    patterns: [
      'سائق',
      'مندوب',
      'مراسل',
      'منفذ خدمه',
      'حارس امن',
      'رجل امن',
      'امن',
      'حارس',
      'فراش',
      'ضيافه',
      'عامل',
    ],
  },
];

export function getJobTitleRank(jobTitle: string): number {
  const norm = normalizeTitle(jobTitle);
  if (!norm) return 999;

  for (const rule of RANK_RULES) {
    if (rule.patterns.some((p) => norm.includes(p))) {
      return rule.rank;
    }
  }
  return 200;
}

export function compareEmployeesByJobRank(
  a: { jobTitle: string; fullName: string },
  b: { jobTitle: string; fullName: string },
): number {
  const rankA = getJobTitleRank(a.jobTitle);
  const rankB = getJobTitleRank(b.jobTitle);
  if (rankA !== rankB) return rankA - rankB;

  const titleA = (a.jobTitle || '').trim();
  const titleB = (b.jobTitle || '').trim();
  const titleCmp = titleA.localeCompare(titleB, 'ar');
  if (titleCmp !== 0) return titleCmp;

  return (a.fullName || '').localeCompare(b.fullName || '', 'ar');
}
