import { Employee } from '../types/hr';

const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export interface ServiceBreakdown {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  nextAnniversaryDate: string;
  daysUntilAnniversary: number;
  nextServiceYear: number;
  isLongService: boolean; // >= 25 years
  isApproachingRetirement: boolean; // >= 29 years
}

export interface CareerMilestone {
  employee: Employee;
  kind: 'retirement_soon' | 'long_service' | 'promotion_cycle' | 'upcoming_anniversary';
  severity: 'high' | 'medium' | 'info';
  title: string;
  subtitle: string;
  yearsCompleted: number;
  daysRemaining: number;
  targetDate: string;
}

function toLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getServiceBreakdown(hireDate?: string): ServiceBreakdown | null {
  if (!hireDate || !ISO_DATE_PATTERN.test(hireDate)) return null;
  const start = toLocalDate(hireDate);
  const today = new Date();
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (start > now) return null;

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let nextYear = now.getFullYear();
  let nextAnniv = new Date(nextYear, start.getMonth(), start.getDate());
  if (nextAnniv < now) {
    nextYear += 1;
    nextAnniv = new Date(nextYear, start.getMonth(), start.getDate());
  }
  const daysUntilAnniversary = Math.round((nextAnniv.getTime() - now.getTime()) / 86400000);
  const nextServiceYear = nextYear - start.getFullYear();

  return {
    years,
    months,
    days,
    totalMonths: years * 12 + months,
    nextAnniversaryDate: toIso(nextAnniv),
    daysUntilAnniversary,
    nextServiceYear,
    isLongService: years >= 25,
    isApproachingRetirement: years >= 29,
  };
}

/**
 * Computes actionable HR career milestones from active employees' hire dates:
 * - Approaching 30+ years service (retirement planning)
 * - 25–28 years long service
 * - Upcoming 5-year promotion / increment cycle (within 60 days)
 * - Annual service anniversary / increment due (within 30 days)
 */
export function getCareerMilestones(employees: Employee[]): CareerMilestone[] {
  const milestones: CareerMilestone[] = [];

  for (const emp of employees) {
    const bd = getServiceBreakdown(emp.hireDate);
    if (!bd) continue;

    if (bd.isApproachingRetirement) {
      milestones.push({
        employee: emp,
        kind: 'retirement_soon',
        severity: 'high',
        title: `خدمة ${bd.years} سنة — قرب سن التقاعد`,
        subtitle: `يستحق المراجعة التقاعدية أو تمديد الخدمة`,
        yearsCompleted: bd.years,
        daysRemaining: bd.daysUntilAnniversary,
        targetDate: bd.nextAnniversaryDate,
      });
    } else if (bd.isLongService) {
      milestones.push({
        employee: emp,
        kind: 'long_service',
        severity: 'medium',
        title: `خدمة طويلة (${bd.years} سنة و ${bd.months} شهر)`,
        subtitle: `يُتم ${bd.nextServiceYear} سنة خدمة بعد ${bd.daysUntilAnniversary} يوماً`,
        yearsCompleted: bd.years,
        daysRemaining: bd.daysUntilAnniversary,
        targetDate: bd.nextAnniversaryDate,
      });
    } else if (bd.nextServiceYear > 0 && bd.nextServiceYear % 5 === 0 && bd.daysUntilAnniversary <= 60) {
      milestones.push({
        employee: emp,
        kind: 'promotion_cycle',
        severity: 'medium',
        title: `استحقاق ترقية / دورة ${bd.nextServiceYear} سنوات`,
        subtitle:
          bd.daysUntilAnniversary === 0
            ? 'يصادف اليوم'
            : `متبقي ${bd.daysUntilAnniversary} يوماً`,
        yearsCompleted: bd.years,
        daysRemaining: bd.daysUntilAnniversary,
        targetDate: bd.nextAnniversaryDate,
      });
    } else if (bd.nextServiceYear > 0 && bd.daysUntilAnniversary <= 30) {
      milestones.push({
        employee: emp,
        kind: 'upcoming_anniversary',
        severity: 'info',
        title: `علاوة سنوية (إتمام ${bd.nextServiceYear} سنة)`,
        subtitle:
          bd.daysUntilAnniversary === 0
            ? 'يصادف اليوم'
            : `متبقي ${bd.daysUntilAnniversary} يوماً`,
        yearsCompleted: bd.years,
        daysRemaining: bd.daysUntilAnniversary,
        targetDate: bd.nextAnniversaryDate,
      });
    }
  }

  const order = { high: 0, medium: 1, info: 2 };
  return milestones.sort((a, b) => {
    if (order[a.severity] !== order[b.severity]) return order[a.severity] - order[b.severity];
    if (a.kind === 'retirement_soon' && b.kind === 'retirement_soon') {
      return b.yearsCompleted - a.yearsCompleted;
    }
    return a.daysRemaining - b.daysRemaining;
  });
}
