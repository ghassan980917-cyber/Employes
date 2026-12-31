import { LeaveRecord } from '../types/hr';
import { getTodayIso } from './validation';

export type LeaveAlertSeverity = 'overdue' | 'today' | 'soon';

export interface LeaveExpirationAlert {
  leave: LeaveRecord;
  severity: LeaveAlertSeverity;
  daysDiff: number; // <0 overdue, 0 today, >0 days remaining
  label: string;
}

const ALERT_WINDOW_DAYS = 3;

export function getDaysDiffFromToday(targetIsoDate: string, todayIso?: string): number {
  if (!targetIsoDate || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(targetIsoDate)) {
    return Number.NaN;
  }
  const baseIso = todayIso || getTodayIso();
  const baseMs = new Date(`${baseIso}T00:00:00Z`).getTime();
  const targetMs = new Date(`${targetIsoDate}T00:00:00Z`).getTime();
  return Math.round((targetMs - baseMs) / 86400000);
}

/**
 * Computes expiration alerts for active non-permission leave records.
 * Overdue: endDate < today
 * Today:   endDate === today
 * Soon:    1..3 days remaining
 */
export function getLeaveExpirationAlerts(leaves: LeaveRecord[]): LeaveExpirationAlert[] {
  const today = getTodayIso();
  const alerts: LeaveExpirationAlert[] = [];

  for (const lv of leaves) {
    if (lv.status !== 'active') continue;
    if (
      lv.leaveType === 'permission' ||
      lv.leaveType === 'resignation' ||
      lv.leaveType === 'retirement' ||
      lv.leaveType === 'termination'
    ) {
      continue;
    }

    const diff = getDaysDiffFromToday(lv.endDate, today);
    if (diff < 0) {
      const daysOverdue = Math.abs(diff);
      alerts.push({
        leave: lv,
        severity: 'overdue',
        daysDiff: diff,
        label:
          daysOverdue === 1
            ? 'متأخرة (انتهت أمس)'
            : daysOverdue === 2
              ? 'متأخرة (منذ يومين)'
              : `متأخرة منذ ${daysOverdue} أيام`,
      });
    } else if (diff === 0) {
      alerts.push({
        leave: lv,
        severity: 'today',
        daysDiff: 0,
        label: 'تنتهي اليوم',
      });
    } else if (diff <= ALERT_WINDOW_DAYS) {
      alerts.push({
        leave: lv,
        severity: 'soon',
        daysDiff: diff,
        label:
          diff === 1
            ? 'تنتهي غداً'
            : diff === 2
              ? 'تنتهي خلال يومين'
              : `تنتهي خلال ${diff} أيام`,
      });
    }
  }

  return alerts.sort((a, b) => a.daysDiff - b.daysDiff);
}

export function getAlertForLeave(
  leave: LeaveRecord,
  todayIso?: string,
): LeaveExpirationAlert | null {
  if (leave.status !== 'active') return null;
  if (
    leave.leaveType === 'permission' ||
    leave.leaveType === 'resignation' ||
    leave.leaveType === 'retirement' ||
    leave.leaveType === 'termination'
  ) {
    return null;
  }

  const diff = getDaysDiffFromToday(leave.endDate, todayIso);
  if (diff < 0) {
    const daysOverdue = Math.abs(diff);
    return {
      leave,
      severity: 'overdue',
      daysDiff: diff,
      label:
        daysOverdue === 1
          ? 'انتهت أمس'
          : daysOverdue === 2
            ? 'انتهت منذ يومين'
            : `انتهت منذ ${daysOverdue} أيام`,
    };
  }
  if (diff === 0) {
    return {
      leave,
      severity: 'today',
      daysDiff: 0,
      label: 'تنتهي اليوم',
    };
  }
  if (diff <= ALERT_WINDOW_DAYS) {
    return {
      leave,
      severity: 'soon',
      daysDiff: diff,
      label:
        diff === 1
          ? 'تنتهي غداً'
          : diff === 2
            ? 'خلال يومين'
            : `خلال ${diff} أيام`,
    };
  }
  return null;
}

/**
 * Keyboard handler: Enter moves focus to the next form field in sequential order
 * and NEVER submits the form. Saving happens only via mouse click on the Save button.
 */
export function handleEnterMovesNextField(
  e: React.KeyboardEvent<HTMLFormElement>,
): void {
  if (e.key !== 'Enter') return;
  const target = e.target as HTMLElement;
  if (!target) return;

  // Allow Shift+Enter newline inside textarea
  if (target.tagName === 'TEXTAREA' && e.shiftKey) {
    return;
  }

  // Only intercept inside form fields (inputs, selects, textareas)
  if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) {
    return;
  }

  // Always prevent implicit Enter submission
  e.preventDefault();

  const form = e.currentTarget;
  const focusables = Array.from(
    form.querySelectorAll<HTMLElement>(
      'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
    ),
  ).filter((el) => el.offsetParent !== null);

  const currentIdx = focusables.indexOf(target);
  if (currentIdx >= 0 && currentIdx < focusables.length - 1) {
    const next = focusables[currentIdx + 1];
    next.focus();
    if (next instanceof HTMLInputElement && next.type === 'text') {
      next.select();
    }
  } else {
    // At last field, focus the Save button WITHOUT clicking/submitting it
    const saveBtn = form.querySelector<HTMLButtonElement>('[data-save-button="true"]');
    saveBtn?.focus();
  }
}
