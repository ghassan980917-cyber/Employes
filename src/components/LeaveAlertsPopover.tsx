import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Clock } from 'lucide-react';
import { getLeaveTypeDisplay, LeaveRecord } from '../types/hr';
import { LeaveExpirationAlert } from '../lib/leaveAlerts';
import { formatArabicDate } from '../lib/validation';

interface LeaveAlertsPopoverProps {
  alerts: LeaveExpirationAlert[];
  onCompleteLeave: (leave: LeaveRecord) => void;
  onViewAllAlerts: () => void;
  canEdit?: boolean;
}

export function LeaveAlertsPopover({
  alerts,
  onCompleteLeave,
  onViewAllAlerts,
  canEdit = true,
}: LeaveAlertsPopoverProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const overdueCount = alerts.filter((a) => a.severity === 'overdue').length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="تنبيهات انتهاء الإجازات"
        title="تنبيهات انتهاء الإجازات"
        className={`relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
          alerts.length === 0
            ? 'border-slate-200 text-slate-500 hover:bg-slate-50'
            : overdueCount > 0
              ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100/70'
              : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/70'
        }`}
      >
        <Bell className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">التنبيهات</span>
        {alerts.length > 0 && (
          <span className="tabular-nums font-bold">({alerts.length})</span>
        )}
      </button>

      {open && (
        <div
          className="absolute left-0 mt-2 w-[320px] sm:w-[370px] bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden"
          dir="rtl"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-[#F9FAFB] flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0E2439]">
              <Clock className="w-4 h-4 text-[#9E7B3B]" />
              <span>تنبيهات انتهاء الإجازات</span>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">{alerts.length} تنبيه</span>
          </div>

          {alerts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              لا توجد إجازات منتهية أو قريبة من الانتهاء خلال الأيام الثلاثة القادمة.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {alerts.map((alert) => (
                <div key={alert.leave.id} className="p-3.5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0E2439] truncate">
                        {alert.leave.employeeName}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {getLeaveTypeDisplay(alert.leave)} · حتى{' '}
                        <span className="font-mono tabular-nums" dir="ltr">
                          {formatArabicDate(alert.leave.endDate)}
                        </span>
                      </p>
                      <p
                        className={`text-xs font-bold mt-1 ${
                          alert.severity === 'overdue' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {alert.label}
                      </p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onCompleteLeave(alert.leave);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 shrink-0 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        مباشرة
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {alerts.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-100 bg-[#F9FAFB]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onViewAllAlerts();
                }}
                className="w-full text-center text-xs font-bold text-[#0E2439] hover:underline"
              >
                عرض جميع تنبيهات الإجازات في السجل
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
