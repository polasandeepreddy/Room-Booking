'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui';
import { addDays, fmtDate, fmtStay, fmtTime, todayIST } from '@/lib/dates';
import { allocationLabel, ROOM_IDS, type Booking, type RoomId, type SiteSettings } from '@/lib/types';

/** Month view of who is in which bedroom. Amber = waiting for approval, green = approved. */
export function CalendarPanel({ bookings, settings }: { bookings: Booking[]; settings: SiteSettings }) {
  const today = todayIST();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const byNight = useMemo(() => {
    const m = new Map<string, Partial<Record<RoomId, Booking>>>();
    for (const b of bookings) {
      if (b.status !== 'pending' && b.status !== 'approved') continue;
      for (const n of b.nights || []) {
        const day = m.get(n) || {};
        for (const r of b.rooms) day[r] = b;
        m.set(n, day);
      }
    }
    return m;
  }, [bookings]);

  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const days: string[] = [];
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) days.push(d);
  const title = new Date(`${first}T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shift = (n: number) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(d.toISOString().slice(0, 7));
  };

  // Short stays can share a room on the same day, so list every booking.
  const dayBookings = bookings.filter((b) => (b.status === 'pending' || b.status === 'approved') && (b.nights || []).includes(selected));
  const guestsIn = (r: RoomId) => dayBookings.filter((b) => b.rooms.includes(r)).map((b) => b.guestName).join(', ');
  const arrivals = bookings.filter((b) => b.status === 'approved' && b.checkInDate === selected);
  const departures = bookings.filter((b) => b.status === 'approved' && b.checkOutDate === selected);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <button type="button" className="btn-icon" onClick={() => shift(-1)} aria-label="Previous month">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <p className="font-semibold">{title}</p>
          <button type="button" className="btn-icon" onClick={() => shift(1)} aria-label="Next month">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase text-stone-400">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: lead }).map((_, i) => (
            <span key={i} />
          ))}
          {days.map((d) => {
            const info = byNight.get(d) || {};
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelected(d)}
                className={`flex aspect-square flex-col items-center justify-between rounded-lg border p-1 text-xs sm:aspect-auto sm:h-16 ${
                  d === selected ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-stone-100 hover:border-stone-300'
                } ${d === today ? 'font-bold text-brand-700' : 'text-stone-700'}`}
              >
                <span>{Number(d.slice(8))}</span>
                <span className="flex w-full gap-0.5">
                  {ROOM_IDS.map((r) => {
                    const b = info[r];
                    return <span key={r} className={`h-1.5 flex-1 rounded-full ${!b ? 'bg-stone-100' : b.status === 'approved' ? 'bg-emerald-500' : 'bg-amber-400'}`} />;
                  })}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-500">
          <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-emerald-500" /> Approved</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-amber-400" /> Waiting</span>
          <span>Left bar = {settings.roomNames.room1}, right bar = {settings.roomNames.room2}</span>
        </div>
      </div>

      <aside className="card p-4">
        <p className="font-semibold">{fmtDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <div className="mt-3 space-y-2 text-sm">
          {ROOM_IDS.map((r) => (
            <div key={r} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2">
              <span className="text-stone-600">{settings.roomNames[r]}</span>
              <span className="font-medium">{guestsIn(r) || <span className="text-emerald-700">Available</span>}</span>
            </div>
          ))}
        </div>
        {(arrivals.length > 0 || departures.length > 0) && (
          <div className="mt-4 space-y-1 text-sm">
            {arrivals.map((b) => (
              <p key={`a${b.id}`}>🟢 <strong>{b.guestName}</strong> arrives {fmtTime(b.checkInTime)}</p>
            ))}
            {departures.map((b) => (
              <p key={`d${b.id}`}>🔵 <strong>{b.guestName}</strong> leaves {fmtTime(b.checkOutTime)}</p>
            ))}
          </div>
        )}
        {dayBookings.length > 0 && (
          <ul className="mt-4 space-y-2">
            {dayBookings.map((b) => (
              <li key={b.id} className="rounded-lg border border-stone-200 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{b.guestName}</span>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-0.5 text-xs font-medium text-stone-700">
                  {allocationLabel(b, settings)}
                  {b.allocation && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-semibold uppercase text-amber-800">Override</span>}
                </p>
                <p className="text-xs text-stone-500">
                  {fmtStay(b)} · {b.guests} devotees · {b.mobile}
                </p>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
