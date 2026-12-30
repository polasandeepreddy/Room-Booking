'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BedDouble,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Phone,
  RefreshCw,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import type { AdminStats } from '@/lib/types';
import { formatTime12H } from '@/lib/format';
import { Badge, EmptyState } from '@/components/ui';
import { api, StatCard, TabHeader, todayYMD, ymd } from './shared';
import type { AdminTab } from './AdminShell';

export type CalendarEvent = {
  id: number;
  bookingId: string;
  guestName: string;
  guestEmail?: string;
  guestMobile?: string;
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
  numberOfPersons: number;
  status: string;
  rooms: { id: number; room_name: string }[];
};

export function DashboardTab({ adminName, onNavigate }: { adminName: string; onNavigate: (t: AdminTab) => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, c] = await Promise.all([api('/api/admin/stats'), api('/api/admin/calendar')]);
      setStats(s.stats);
      setEvents(c.events || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const today = todayYMD();
  const { arrivals, departures, inHouse } = useMemo(() => {
    const active = events.filter((e) => e.status === 'confirmed');
    return {
      arrivals: active.filter((e) => ymd(e.checkInDate) === today),
      departures: active.filter((e) => ymd(e.checkOutDate) === today),
      inHouse: active.filter((e) => ymd(e.checkInDate) < today && ymd(e.checkOutDate) > today),
    };
  }, [events, today]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div>
      <TabHeader
        title={`${greeting}, ${adminName.split(' ')[0] || 'there'}`}
        description={`Here’s what’s happening today, ${dateLabel}.`}
        actions={
          <button type="button" className="btn btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      {error && <p className="mb-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">Couldn’t load the dashboard: {error}</p>}

      {/* Today */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <TodayList title="Arriving today" icon={ArrowDownToLine} items={arrivals} loading={loading} timeKey="in" empty="No check-ins today" />
        <TodayList title="Leaving today" icon={ArrowUpFromLine} items={departures} loading={loading} timeKey="out" empty="No check-outs today" />

        <div className="card card-pad">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <BedDouble className="h-4 w-4 text-brand-600" /> Rooms right now
          </h2>
          <div className="space-y-2.5">
            {(['room1', 'room2'] as const).map((key, i) => {
              const r = stats?.roomAvailability?.[key];
              const meta =
                r?.status === 'available'
                  ? { tone: 'green' as const, label: 'Free' }
                  : r?.status === 'occupied'
                  ? { tone: 'amber' as const, label: 'Occupied' }
                  : r?.status === 'maintenance'
                  ? { tone: 'red' as const, label: 'Maintenance' }
                  : null;
              return (
                <div key={key} className="rounded-xl border border-stone-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-stone-900">{r?.name || `Room ${i + 1}`}</span>
                    {loading || !meta ? <span className="skeleton h-5 w-16 rounded-full" /> : <Badge tone={meta.tone} dot>{meta.label}</Badge>}
                  </div>
                  {r?.currentBooking ? (
                    <p className="mt-1 text-xs text-stone-500">
                      {r.currentBooking.guestName} · until {r.currentBooking.checkOut.split(' ')[0]} {formatTime12H(r.currentBooking.checkOut.split(' ')[1])}
                    </p>
                  ) : (
                    !loading && r?.status === 'available' && <p className="mt-1 text-xs text-stone-500">Ready for the next guest</p>
                  )}
                </div>
              );
            })}
            {!loading && inHouse.length > 0 && (
              <p className="pt-1 text-xs text-stone-500">{inHouse.length} multi-day stay{inHouse.length === 1 ? '' : 's'} in progress</p>
            )}
          </div>
        </div>
      </div>

      {/* Totals */}
      <h2 className="mb-3 text-sm font-semibold text-stone-500">Bookings overview</h2>
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Upcoming" value={stats?.upcomingBookings ?? 0} icon={CalendarClock} tone="brand" loading={loading} onClick={() => onNavigate('bookings')} />
        <StatCard label="Booked today" value={stats?.todayBookings ?? 0} icon={CalendarDays} tone="amber" loading={loading} onClick={() => onNavigate('bookings')} />
        <StatCard label="Completed" value={stats?.completedBookings ?? 0} icon={CheckCircle2} tone="blue" loading={loading} />
        <StatCard label="Cancelled" value={stats?.cancelledBookings ?? 0} icon={XCircle} tone="red" loading={loading} />
        <StatCard label="Confirmed" value={stats?.confirmedBookings ?? 0} icon={CheckCircle2} tone="green" loading={loading} />
        <StatCard label="All bookings" value={stats?.totalBookings ?? 0} icon={CalendarRange} loading={loading} onClick={() => onNavigate('bookings')} />
        <StatCard label="Registered guests" value={stats?.totalUsers ?? 0} icon={Users} loading={loading} onClick={() => onNavigate('users')} />
        <StatCard label="Amenities" value="Edit" icon={Sparkles} tone="brand" onClick={() => onNavigate('facilities')} hint="Shown on the website" />
      </div>
    </div>
  );
}

function TodayList({
  title,
  icon: Icon,
  items,
  loading,
  timeKey,
  empty,
}: {
  title: string;
  icon: React.ElementType;
  items: CalendarEvent[];
  loading: boolean;
  timeKey: 'in' | 'out';
  empty: string;
}) {
  return (
    <div className="card card-pad">
      <h2 className="mb-3 flex items-center justify-between text-sm font-semibold text-stone-900">
        <span className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-brand-600" /> {title}
        </span>
        {!loading && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{items.length}</span>}
      </h2>
      {loading ? (
        <div className="space-y-2">
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Icon} title={empty} />
      ) : (
        <ul className="space-y-2">
          {items.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 p-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-stone-900">{e.guestName}</p>
                <p className="text-xs text-stone-500">
                  {formatTime12H(timeKey === 'in' ? e.checkInTime : e.checkOutTime)} · {e.rooms.map((r) => r.room_name).join(' + ')} · {e.numberOfPersons} guest{e.numberOfPersons === 1 ? '' : 's'}
                </p>
              </div>
              {e.guestMobile && (
                <a href={`tel:${e.guestMobile}`} className="btn-icon shrink-0 border border-stone-200" aria-label={`Call ${e.guestName}`}>
                  <Phone className="h-4 w-4" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
