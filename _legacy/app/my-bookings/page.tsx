'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BedDouble, CalendarCheck, CalendarPlus, ChevronRight, Info, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { friendlyDate } from '@/components/BookingWizard';
import { Alert, ConfirmDialog, DetailRow, EmptyState, Modal, StatusBadge, useToast } from '@/components/ui';
import type { Booking } from '@/lib/types';
import { formatTime12H } from '@/lib/format';

type TabKey = 'upcoming' | 'past' | 'cancelled';

function endsAt(b: Booking) {
  return new Date(`${String(b.check_out_date).split('T')[0]}T${b.check_out_time || '00:00'}`);
}

export default function MyBookingsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<TabKey>('upcoming');
  const [selected, setSelected] = useState<Booking | null>(null);
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    setLoadError('');
    try {
      const res = await fetch('/api/bookings');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setBookings(data.bookings || []);
    } catch {
      setLoadError('We couldn’t load your bookings. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.push('/login?redirect=/my-bookings');
    else fetchBookings();
  }, [user, isLoading, router, fetchBookings]);

  const groups = useMemo(() => {
    const now = new Date();
    const g: Record<TabKey, Booking[]> = { upcoming: [], past: [], cancelled: [] };
    for (const b of bookings) {
      if (b.status === 'cancelled') g.cancelled.push(b);
      else if (b.status === 'completed' || endsAt(b) < now) g.past.push(b);
      else g.upcoming.push(b);
    }
    g.upcoming.sort((a, b) => +new Date(a.check_in_date) - +new Date(b.check_in_date));
    return g;
  }, [bookings]);

  // Open the tab that actually has something in it
  useEffect(() => {
    if (!loading && groups.upcoming.length === 0) {
      if (groups.past.length) setTab('past');
      else if (groups.cancelled.length) setTab('cancelled');
    }
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const cancelBooking = async () => {
    if (!toCancel) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${toCancel.booking_id}/cancel`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'We couldn’t cancel this booking. Please try again.');
        return;
      }
      toast.success(`Booking ${toCancel.booking_id} was cancelled.`);
      if (selected?.booking_id === toCancel.booking_id) setSelected(null);
      setToCancel(null);
      await fetchBookings();
    } catch (err: any) {
      toast.error(err?.message || 'Something went wrong.');
    } finally {
      setCancelling(false);
    }
  };

  const list = groups[tab];

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="container-page flex-1 py-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl font-semibold">My bookings</h1>
            <p className="mt-1 text-sm text-stone-500">See your upcoming stays, past visits and cancellations.</p>
          </div>
          <Link href="/booking" className="btn btn-primary self-start sm:self-auto">
            <CalendarPlus className="h-4 w-4" /> New booking
          </Link>
        </div>

        {loadError && <Alert tone="error" className="mb-6">{loadError}</Alert>}

        {/* Tabs */}
        <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-stone-100 p-1 sm:inline-flex" role="tablist">
          {(['upcoming', 'past', 'cancelled'] as TabKey[]).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold capitalize transition sm:flex-none ${
                tab === k ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              {k}
              <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[11px] ${tab === k ? 'bg-brand-100 text-brand-800' : 'bg-stone-200 text-stone-500'}`}>
                {groups[k].length}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-32 rounded-2xl" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={CalendarCheck}
              title={tab === 'upcoming' ? 'No upcoming stays' : tab === 'past' ? 'No past stays yet' : 'No cancelled bookings'}
              description={tab === 'upcoming' ? 'When you book, your stay will show up here.' : undefined}
              action={
                tab === 'upcoming' ? (
                  <Link href="/booking" className="btn btn-primary">
                    Book a stay
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((b) => (
              <li key={b.id}>
                <BookingCard booking={b} onOpen={() => setSelected(b)} onCancel={() => setToCancel(b)} />
              </li>
            ))}
          </ul>
        )}
      </main>

      <Footer />

      {/* Details */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Booking ${selected.booking_id}` : ''}
        description={selected ? `Made on ${friendlyDate(selected.created_at)}` : ''}
        footer={
          selected && (
            <>
              {selected.status === 'confirmed' && endsAt(selected) > new Date() && (
                <button type="button" className="btn btn-danger-soft" onClick={() => setToCancel(selected)}>
                  Cancel booking
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
                Close
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge status={selected.status} cancelledBy={selected.cancelled_by} />
            </div>
            <CancellationNote booking={selected} />
            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-4">
              <DetailRow label="Room">{selected.rooms_display || '—'}</DetailRow>
              <DetailRow label="Check-in">{friendlyDate(selected.check_in_date)}, {formatTime12H(selected.check_in_time)}</DetailRow>
              <DetailRow label="Check-out">{friendlyDate(selected.check_out_date)}, {formatTime12H(selected.check_out_time)}</DetailRow>
              <DetailRow label="Guests">{selected.number_of_persons}</DetailRow>
            </div>
            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-4">
              <DetailRow label="Name">{selected.full_name || user?.fullName || user?.full_name}</DetailRow>
              <DetailRow label="Email">{selected.user_email || user?.email}</DetailRow>
              <DetailRow label="Mobile">{selected.mobile_number || user?.mobileNumber || user?.mobile_number || '—'}</DetailRow>
            </div>
            {selected.special_requests && (
              <div className="rounded-xl bg-sand-100 px-4 py-3 text-sm">
                <p className="font-medium text-stone-700">Your notes</p>
                <p className="mt-0.5 text-stone-600">{selected.special_requests}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Cancel confirm */}
      <ConfirmDialog
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        onConfirm={cancelBooking}
        busy={cancelling}
        title="Cancel this booking?"
        confirmLabel="Yes, cancel it"
        cancelLabel="Keep booking"
      >
        {toCancel && (
          <>
            <p>
              Your stay in <strong className="text-stone-900">{toCancel.rooms_display}</strong> from{' '}
              <strong className="text-stone-900">{friendlyDate(toCancel.check_in_date)}</strong> to{' '}
              <strong className="text-stone-900">{friendlyDate(toCancel.check_out_date)}</strong> will be released.
            </p>
            <p>This can&apos;t be undone — you&apos;ll need to book again if you change your mind.</p>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}

function BookingCard({ booking: b, onOpen, onCancel }: { booking: Booking; onOpen: () => void; onCancel: () => void }) {
  const canCancel = b.status === 'confirmed' && endsAt(b) > new Date();
  const inDate = String(b.check_in_date).split('T')[0];
  return (
    <div className="card group flex flex-col gap-4 p-5 transition hover:border-stone-300 sm:flex-row sm:items-center">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-4 text-left">
        <div className="hidden w-16 shrink-0 flex-col items-center rounded-xl bg-brand-50 py-2 text-brand-800 sm:flex">
          <span className="text-[11px] font-semibold uppercase">
            {new Date(`${inDate}T00:00`).toLocaleDateString('en-GB', { month: 'short' })}
          </span>
          <span className="text-2xl font-bold leading-none">{inDate.split('-')[2]}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-stone-900">{b.rooms_display || 'Booking'}</h3>
            <StatusBadge status={b.status} cancelledBy={b.cancelled_by} />
          </div>
          <p className="mt-1 text-sm text-stone-600">
            {friendlyDate(b.check_in_date)}, {formatTime12H(b.check_in_time)} → {friendlyDate(b.check_out_date)}, {formatTime12H(b.check_out_time)}
          </p>
          <p className="mt-1 flex items-center gap-3 text-xs text-stone-500">
            <span className="font-mono">{b.booking_id}</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {b.number_of_persons}</span>
            <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" /> 1 flat</span>
          </p>
          {b.status === 'cancelled' && b.cancelled_by === 'admin' && (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-rose-700">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              The host cancelled this booking{b.cancellation_reason ? `: “${b.cancellation_reason}”` : '.'}
            </p>
          )}
        </div>
        <ChevronRight className="mt-1 hidden h-5 w-5 shrink-0 text-stone-300 group-hover:text-stone-500 sm:block" />
      </button>
      {canCancel && (
        <div className="flex gap-2 border-t border-stone-100 pt-3 sm:border-0 sm:pt-0">
          <button type="button" className="btn btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={onCancel}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

function CancellationNote({ booking: b }: { booking: Booking }) {
  if (b.status !== 'cancelled') return null;
  const when = b.cancelled_at ? ` on ${friendlyDate(b.cancelled_at)} at ${formatTime12H(String(b.cancelled_at).split(/[T ]/)[1])}` : '';
  if (b.cancelled_by === 'admin') {
    return (
      <Alert tone="error" title="Cancelled by the host">
        {b.cancellation_reason && <p>Reason: {b.cancellation_reason}</p>}
        {when && <p className="text-xs opacity-80">Cancelled{when}.</p>}
        <p className="mt-1 text-xs">Questions? Call +91 98765 43210.</p>
      </Alert>
    );
  }
  return <Alert tone="info">You cancelled this booking{when}.</Alert>;
}
