'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Phone } from 'lucide-react';
import { formatTime12H } from '@/lib/format';
import { friendlyDate } from '@/components/BookingWizard';
import { Alert, DetailRow, Modal, StatusBadge } from '@/components/ui';
import { api, TabHeader, todayYMD, ymd } from './shared';
import type { CalendarEvent } from './DashboardTab';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function roomKey(e: CalendarEvent): 'r1' | 'r2' | 'both' {
  if (e.rooms.length > 1) return 'both';
  return e.rooms[0]?.id === 2 || /2/.test(e.rooms[0]?.room_name || '') ? 'r2' : 'r1';
}

const ROOM_STYLE = {
  r1: { chip: 'bg-brand-100 text-brand-900 border-brand-200', dot: 'bg-brand-600', label: 'Room 1' },
  r2: { chip: 'bg-amber-100 text-amber-900 border-amber-200', dot: 'bg-amber-500', label: 'Room 2' },
  both: { chip: 'bg-violet-100 text-violet-900 border-violet-200', dot: 'bg-violet-500', label: 'Whole flat' },
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function CalendarTab({ onOpenInBookings }: { onOpenInBookings: (bookingId: string) => void }) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCancelled, setShowCancelled] = useState(false);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selected, setSelected] = useState<CalendarEvent | null>(null);

  useEffect(() => {
    api('/api/admin/calendar')
      .then((d) => setEvents(d.events || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => events.filter((e) => showCancelled || e.status !== 'cancelled'), [events, showCancelled]);

  // Build a Monday-first grid of 6 weeks for the month
  const days = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(cursor.y, cursor.m, 1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      return { key, day: d.getDate(), inMonth: d.getMonth() === cursor.m };
    });
  }, [cursor]);

  const byDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const d of days) {
      map[d.key] = visible.filter((e) => ymd(e.checkInDate) <= d.key && ymd(e.checkOutDate) >= d.key);
    }
    return map;
  }, [days, visible]);

  const today = todayYMD();
  const upcoming = useMemo(
    () =>
      visible
        .filter((e) => ymd(e.checkOutDate) >= today && e.status !== 'cancelled')
        .sort((a, b) => (a.checkInDate + a.checkInTime).localeCompare(b.checkInDate + b.checkInTime))
        .slice(0, 8),
    [visible, today]
  );

  const monthLabel = new Date(cursor.y, cursor.m, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const move = (delta: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <div>
      <TabHeader title="Calendar" description="See who’s staying in which room, day by day." />
      {error && <Alert tone="error" className="mb-4">Couldn’t load the calendar: {error}</Alert>}

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-3">
            <div className="flex items-center gap-1">
              <button type="button" className="btn-icon" onClick={() => move(-1)} aria-label="Previous month">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <h2 className="min-w-[150px] text-center font-semibold text-stone-900">{monthLabel}</h2>
              <button type="button" className="btn-icon" onClick={() => move(1)} aria-label="Next month">
                <ChevronRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm ml-1"
                onClick={() => {
                  const d = new Date();
                  setCursor({ y: d.getFullYear(), m: d.getMonth() });
                }}
              >
                Today
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
              {(['r1', 'r2', 'both'] as const).map((k) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${ROOM_STYLE[k].dot}`} /> {ROOM_STYLE[k].label}
                </span>
              ))}
              <label className="flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" className="rounded border-stone-300 text-brand-600" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
                Show cancelled
              </label>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-stone-100 bg-stone-50 text-center text-xs font-semibold uppercase tracking-wide text-stone-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className={`grid grid-cols-7 ${loading ? 'animate-pulse' : ''}`}>
            {days.map((d) => {
              const list = byDay[d.key] || [];
              const isToday = d.key === today;
              return (
                <div key={d.key} className={`min-h-[92px] border-b border-r border-stone-100 p-1.5 ${d.inMonth ? 'bg-white' : 'bg-stone-50/60'}`}>
                  <span
                    className={`mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                      isToday ? 'bg-brand-700 font-bold text-white' : d.inMonth ? 'text-stone-700' : 'text-stone-300'
                    }`}
                  >
                    {d.day}
                  </span>
                  <div className="space-y-1">
                    {list.slice(0, 3).map((e) => {
                      const s = ROOM_STYLE[roomKey(e)];
                      const starts = ymd(e.checkInDate) === d.key;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelected(e)}
                          className={`block w-full truncate rounded-md border px-1.5 py-0.5 text-left text-[11px] font-medium ${s.chip} ${e.status === 'cancelled' ? 'line-through opacity-60' : ''}`}
                          title={`${e.guestName} · ${s.label}`}
                        >
                          {starts ? `${formatTime12H(e.checkInTime).replace(':00', '')} ` : ''}
                          {e.guestName}
                        </button>
                      );
                    })}
                    {list.length > 3 && <p className="px-1 text-[11px] text-stone-500">+{list.length - 3} more</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="card card-pad h-fit">
          <h2 className="mb-3 text-sm font-semibold text-stone-900">Next up</h2>
          {loading ? (
            <div className="space-y-2">
              <div className="skeleton h-12" />
              <div className="skeleton h-12" />
            </div>
          ) : upcoming.length === 0 ? (
            <p className="text-sm text-stone-500">No upcoming stays.</p>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((e) => {
                const s = ROOM_STYLE[roomKey(e)];
                return (
                  <li key={e.id}>
                    <button type="button" onClick={() => setSelected(e)} className="flex w-full items-start gap-3 rounded-xl p-2 text-left hover:bg-stone-50">
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-stone-900">{e.guestName}</span>
                        <span className="block text-xs text-stone-500">
                          {friendlyDate(e.checkInDate)} → {friendlyDate(e.checkOutDate)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.guestName}
        description={selected ? `Booking ${selected.bookingId}` : ''}
        size="sm"
        footer={
          selected && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onOpenInBookings(selected.bookingId);
                  setSelected(null);
                }}
              >
                <ExternalLink className="h-4 w-4" /> Manage booking
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-3">
            <StatusBadge status={selected.status} />
            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-4">
              <DetailRow label="Room">{selected.rooms.map((r) => r.room_name).join(' + ')}</DetailRow>
              <DetailRow label="Check-in">{friendlyDate(selected.checkInDate)}, {formatTime12H(selected.checkInTime)}</DetailRow>
              <DetailRow label="Check-out">{friendlyDate(selected.checkOutDate)}, {formatTime12H(selected.checkOutTime)}</DetailRow>
              <DetailRow label="Guests">{selected.numberOfPersons}</DetailRow>
              {selected.guestMobile && (
                <DetailRow label="Mobile">
                  <a href={`tel:${selected.guestMobile}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                    <Phone className="h-3.5 w-3.5" /> {selected.guestMobile}
                  </a>
                </DetailRow>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
