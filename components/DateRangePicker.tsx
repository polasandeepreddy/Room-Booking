'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays } from '@/lib/dates';

/**
 * Mobile-first range calendar. Tap check-in, then check-out. Tap the same day
 * twice for a same-day visit. Dates that can't start a stay are struck out;
 * once a check-in is chosen, only valid check-out days stay tappable.
 */
export function DateRangePicker({
  start,
  end,
  onChange,
  canStart,
  canEnd,
  minDate,
  maxDate,
  twoMonths = false,
}: {
  twoMonths?: boolean;
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  canStart: (d: string) => boolean;
  canEnd: (start: string, d: string) => boolean;
  minDate: string;
  maxDate: string;
}) {
  // Open on next month when only a few days of this month are left.
  const [cursor, setCursor] = useState(() => {
    if (start) return start.slice(0, 7);
    const m = minDate.slice(0, 7);
    return !twoMonths && addDays(minDate, 6).slice(0, 7) !== m ? nextMonth(m) : m;
  });
  const picking: 'start' | 'end' = start && !end ? 'end' : 'start';

  const months = useMemo(() => [cursor, nextMonth(cursor)], [cursor]);
  const canPrev = cursor > minDate.slice(0, 7);
  const canNext = (twoMonths ? nextMonth(cursor) : cursor) < maxDate.slice(0, 7);

  const tap = (d: string) => {
    if (picking === 'end' && start) {
      if (canEnd(start, d)) return onChange(start, d);
      if (canStart(d)) return onChange(d, '');
      return;
    }
    if (canStart(d)) onChange(d, '');
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="btn-icon" onClick={() => setCursor(prevMonth(cursor))} disabled={!canPrev} aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <p className="text-sm font-medium text-stone-600" aria-live="polite">
          {picking === 'start' ? 'Tap your check-in date' : 'Now tap your check-out date'}
        </p>
        <button type="button" className="btn-icon" onClick={() => setCursor(nextMonth(cursor))} disabled={!canNext} aria-label="Next month">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className={`grid gap-6 ${twoMonths ? 'sm:grid-cols-2' : ''}`}>
        {(twoMonths ? months : months.slice(0, 1)).map((m, i) => (
          <Month
            key={m}
            month={m}
            className={i === 1 ? 'hidden sm:block' : ''}

            start={start}
            end={end}
            minDate={minDate}
            maxDate={maxDate}
            enabled={(d) => (picking === 'end' && start ? canEnd(start, d) || canStart(d) : canStart(d))}
            isEndCandidate={(d) => picking === 'end' && !!start && d > start && canEnd(start, d)}
            onTap={tap}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-brand-700" /> Your stay
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-stone-300 bg-white" /> Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-stone-200" /> Booked
        </span>
      </div>
    </div>
  );
}

function Month({
  month,
  start,
  end,
  minDate,
  maxDate,
  enabled,
  isEndCandidate,
  onTap,
  className = '',
}: {
  month: string;
  start: string;
  end: string;
  minDate: string;
  maxDate: string;
  enabled: (d: string) => boolean;
  isEndCandidate: (d: string) => boolean;
  onTap: (d: string) => void;
  className?: string;
}) {
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday first
  const days: string[] = [];
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) days.push(d);
  const title = new Date(`${first}T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className={className}>
      <p className="mb-2 text-center text-sm font-semibold text-stone-900">{title}</p>
      <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase text-stone-400">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {Array.from({ length: lead }).map((_, i) => (
          <span key={`l${i}`} />
        ))}
        {days.map((d) => {
          const outOfRange = d < minDate || d > maxDate;
          const ok = !outOfRange && enabled(d);
          const isStart = d === start;
          const isEnd = d === end;
          const inRange = start && end && d > start && d < end;
          const endCandidate = isEndCandidate(d);
          return (
            <button
              key={d}
              type="button"
              disabled={!ok}
              onClick={() => onTap(d)}
              aria-pressed={isStart || isEnd}
              aria-label={`${d}${ok ? '' : ', not available'}`}
              className={[
                'relative mx-auto flex h-10 w-full max-w-[44px] items-center justify-center rounded-lg text-sm transition-colors',
                isStart || isEnd
                  ? 'bg-brand-700 font-semibold text-white'
                  : inRange
                    ? 'bg-brand-100 font-medium text-brand-900'
                    : ok
                      ? endCandidate
                        ? 'font-medium text-stone-900 ring-1 ring-inset ring-brand-200 hover:bg-brand-50'
                        : 'font-medium text-stone-900 hover:bg-brand-50'
                      : outOfRange
                        ? 'text-stone-300'
                        : 'bg-stone-100 text-stone-400 line-through',
              ].join(' ')}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function nextMonth(m: string) {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
}
function prevMonth(m: string) {
  const [y, mo] = m.split('-').map(Number);
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`;
}
