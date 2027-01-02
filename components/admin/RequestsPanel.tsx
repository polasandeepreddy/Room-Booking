'use client';

import React, { useMemo, useState } from 'react';
import { Check, Inbox, Mail, MessageCircle, Phone, X, Ban, Search, MailCheck, MailWarning, BedDouble, ShieldCheck } from 'lucide-react';
import { Alert, Badge, EmptyState, Field, Modal, Spinner, StatusBadge, useToast } from '@/components/ui';
import { AlreadyHandledError, approveBooking, autoRoomsOf, cancelBookingAsAdmin, rejectBooking } from '@/lib/booking';
import { AllocationModal } from './AllocationModal';
import { daysBetween, fmtDate, fmtTime, todayIST } from '@/lib/dates';
import { allocationLabel, roomsText, type AdminProfile, type Booking, type SiteSettings } from '@/lib/types';

type Filter = 'pending' | 'upcoming' | 'past' | 'closed';

export function filterBookings(rows: Booking[], f: Filter, today = todayIST()): Booking[] {
  switch (f) {
    case 'pending':
      return rows.filter((b) => b.status === 'pending').sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
    case 'upcoming':
      return rows.filter((b) => b.status === 'approved' && b.checkOutDate >= today).sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
    case 'past':
      return rows.filter((b) => b.status === 'approved' && b.checkOutDate < today).sort((a, b) => b.checkInDate.localeCompare(a.checkInDate));
    case 'closed':
      return rows.filter((b) => b.status === 'rejected' || b.status === 'cancelled').sort((a, b) => b.checkInDate.localeCompare(a.checkInDate));
  }
}

export function RequestsPanel({ bookings, me, settings }: { bookings: Booking[]; me: AdminProfile; settings: SiteSettings }) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [search, setSearch] = useState('');
  const today = todayIST();

  const counts = useMemo(
    () => ({
      pending: filterBookings(bookings, 'pending', today).length,
      upcoming: filterBookings(bookings, 'upcoming', today).length,
      past: filterBookings(bookings, 'past', today).length,
      closed: filterBookings(bookings, 'closed', today).length,
    }),
    [bookings, today]
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = filterBookings(bookings, filter, today);
    if (!q) return list;
    return list.filter((b) => [b.guestName, b.mobile, b.email, b.ref].some((v) => (v || '').toLowerCase().includes(q)));
  }, [bookings, filter, search, today]);

  const tabs: { id: Filter; label: string }[] = [
    { id: 'pending', label: 'Waiting' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'past', label: 'Past' },
    { id: 'closed', label: 'Rejected / cancelled' },
  ];

  return (
    <div>
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              filter === t.id ? 'bg-brand-700 text-white' : 'bg-white text-stone-600 shadow-soft hover:text-stone-900'
            }`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-xs ${filter === t.id ? 'bg-white/20' : t.id === 'pending' && counts.pending ? 'bg-amber-100 text-amber-800' : 'bg-stone-100'}`}>{counts[t.id]}</span>
          </button>
        ))}
      </div>

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input className="input pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, email or request number" aria-label="Search bookings" />
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState icon={Inbox} title={filter === 'pending' ? 'No requests waiting' : 'Nothing here'} description={filter === 'pending' ? 'New requests appear here instantly, and every admin gets an email.' : undefined} />
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((b) => (
            <BookingCard key={b.id} b={b} me={me} settings={settings} today={today} />
          ))}
        </ul>
      )}
    </div>
  );
}

function BookingCard({ b, me, settings, today }: { b: Booking; me: AdminProfile; settings: SiteSettings; today: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState<'approve' | null>(null);
  const [closing, setClosing] = useState<null | 'reject' | 'cancel'>(null);
  const [allocating, setAllocating] = useState(false);
  const actor = { uid: me.uid, name: me.name };
  const daysToGo = daysBetween(today, b.checkInDate);
  const expired = b.status === 'pending' && b.checkOutDate < today;

  const approve = async () => {
    setBusy('approve');
    try {
      await approveBooking(b.id, actor);
      toast.success(b.email ? `Approved — ${b.guestName} will get a confirmation email.` : `Approved — ${b.guestName} has no email, so please tell them yourself.`);
    } catch (e: any) {
      toast.error(e instanceof AlreadyHandledError ? e.message : `Couldn’t approve: ${e.message}`);
    } finally {
      setBusy(null);
    }
  };

  const n = (b.notify || {}) as Record<string, any>;
  const wa = `https://wa.me/${b.mobile.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`;

  return (
    <li className="card overflow-hidden">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-base font-semibold text-stone-900">{b.guestName}</p>
            <p className="text-xs text-stone-500">
              #{b.ref} · {b.guests} devotee{b.guests > 1 ? 's' : ''}
              {b.purpose ? ` · ${b.purpose}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {expired ? <Badge tone="gray">Expired</Badge> : <StatusBadge status={b.status} cancelledBy={b.cancelledBy} />}
            {b.status === 'approved' && b.checkOutDate >= today && <ResponseBadge b={b} daysToGo={daysToGo} />}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-sm">
          <div>
            <p className="text-[11px] font-semibold uppercase text-stone-500">Check-in</p>
            <p className="font-medium text-stone-900">{fmtDate(b.checkInDate)}</p>
            <p className="text-stone-500">{fmtTime(b.checkInTime)}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase text-stone-500">Check-out</p>
            <p className="font-medium text-stone-900">{fmtDate(b.checkOutDate)}</p>
            <p className="text-stone-500">{fmtTime(b.checkOutTime)}</p>
          </div>
        </div>
        {/* Final allocated room / area */}
        <div className={`mt-2 flex items-start gap-3 rounded-xl px-3 py-2.5 ${b.allocation ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-brand-50/70'}`}>
          <BedDouble className={`mt-0.5 h-4 w-4 shrink-0 ${b.allocation ? 'text-amber-700' : 'text-brand-700'}`} />
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Allocated</p>
            <p className="font-semibold text-stone-900">{allocationLabel(b, settings)}</p>
            {b.allocation ? (
              <p className="flex flex-wrap items-center gap-1 text-xs text-amber-800">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin override{b.allocation.by?.name ? ` by ${b.allocation.by.name}` : ''} · automatic would be {roomsText(autoRoomsOf(b), settings)}
              </p>
            ) : (
              <p className="text-xs text-stone-500">Automatic, based on {b.guests} devotee{b.guests > 1 ? 's' : ''}</p>
            )}
          </div>
        </div>
        {b.status !== 'rejected' && b.status !== 'cancelled' && daysToGo >= 0 && (
          <p className="mt-2 text-xs font-medium text-stone-500">{daysToGo === 0 ? 'Arriving today' : daysToGo === 1 ? 'Arriving tomorrow' : `In ${daysToGo} days`}</p>
        )}

        {b.note && <p className="mt-3 rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-700">“{b.note}”</p>}

        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn btn-secondary btn-sm" href={`tel:${b.mobile}`}>
            <Phone className="h-4 w-4" /> {b.mobile}
          </a>
          <a className="btn btn-secondary btn-sm" href={wa} target="_blank" rel="noreferrer">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          {b.email && (
            <a className="btn btn-secondary btn-sm max-w-full" href={`mailto:${b.email}`}>
              <Mail className="h-4 w-4 shrink-0" /> <span className="truncate">{b.email}</span>
            </a>
          )}
        </div>

        <div className="mt-3 space-y-0.5 text-xs text-stone-500">
          {b.decidedBy?.name && b.status !== 'pending' && (
            <p>
              {b.status === 'approved' ? 'Approved' : b.status === 'rejected' ? 'Rejected' : 'Handled'} by <strong className="text-stone-700">{b.decidedBy.name}</strong>
              {b.rejectReason ? ` — “${b.rejectReason}”` : ''}
              {b.cancelReason ? ` — “${b.cancelReason}”` : ''}
            </p>
          )}
          <EmailTrail b={b} n={n} />
        </div>
      </div>

      {(b.status === 'pending' || (b.status === 'approved' && b.checkOutDate >= today)) && (
        <div className="flex flex-wrap gap-2 border-t border-stone-100 bg-stone-50/60 px-4 py-3 sm:px-5">
          <button type="button" className="btn btn-secondary" onClick={() => setAllocating(true)} disabled={!!busy}>
            <BedDouble className="h-4 w-4" /> Allocation
          </button>
          {b.status === 'pending' ? (
            <>
              <button type="button" className="btn btn-primary flex-1" onClick={approve} disabled={!!busy || expired}>
                {busy === 'approve' ? <Spinner /> : <Check className="h-4 w-4" />} Approve
              </button>
              <button type="button" className="btn btn-secondary flex-1" onClick={() => setClosing('reject')} disabled={!!busy}>
                <X className="h-4 w-4" /> Reject
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-danger-soft ml-auto" onClick={() => setClosing('cancel')}>
              <Ban className="h-4 w-4" /> Cancel booking
            </button>
          )}
        </div>
      )}

      <CloseModal open={!!closing} mode={closing || 'reject'} b={b} onClose={() => setClosing(null)} actor={actor} />
      <AllocationModal open={allocating} onClose={() => setAllocating(false)} booking={b} settings={settings} actor={actor} />
    </li>
  );
}

function ResponseBadge({ b, daysToGo }: { b: Booking; daysToGo: number }) {
  if (b.guestResponse === 'coming') return <Badge tone="green">Guest: coming</Badge>;
  if (daysToGo <= 4) return <Badge tone="amber">No reply yet</Badge>;
  return null;
}

function EmailTrail({ b, n }: { b: Booking; n: Record<string, any> }) {
  const items: { ok: boolean; label: string }[] = [];
  items.push({ ok: !!n.adminNew, label: n.adminNew ? 'Admins emailed' : 'Admin email queued' });
  // The notifier records guest messages as done even when there is no address to send to.
  if (!b.email) items.push({ ok: false, label: 'No guest email — contact them by phone' });
  else if (b.status === 'approved') items.push({ ok: !!n.confirmed, label: n.confirmed ? 'Confirmation sent' : 'Confirmation queued' });
  if (b.email && n.reminders) items.push({ ok: true, label: `${n.reminders} reminder${n.reminders > 1 ? 's' : ''} sent` });
  if (b.email && n.finalAlert) items.push({ ok: true, label: 'Final note sent' });
  if (n.lastError) items.push({ ok: false, label: `Last email error: ${String(n.lastError).slice(0, 80)}` });
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-0.5">
      {items.map((i) => (
        <span key={i.label} className={`flex items-center gap-1 ${i.ok ? '' : 'text-amber-700'}`}>
          {i.ok ? <MailCheck className="h-3.5 w-3.5" /> : <MailWarning className="h-3.5 w-3.5" />} {i.label}
        </span>
      ))}
    </p>
  );
}

function CloseModal({ open, mode, b, onClose, actor }: { open: boolean; mode: 'reject' | 'cancel'; b: Booking; onClose: () => void; actor: { uid: string; name: string } }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const go = async () => {
    setBusy(true);
    setError('');
    try {
      if (mode === 'reject') await rejectBooking(b.id, actor, reason);
      else await cancelBookingAsAdmin(b.id, actor, reason);
      toast.success(mode === 'reject' ? 'Request rejected — the dates are open again.' : 'Booking cancelled — the dates are open again.');
      onClose();
    } catch (e: any) {
      setError(e instanceof AlreadyHandledError ? e.message : e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      size="sm"
      title={mode === 'reject' ? `Reject ${b.guestName}’s request?` : `Cancel ${b.guestName}’s booking?`}
      description={`${fmtDate(b.checkInDate)} → ${fmtDate(b.checkOutDate)}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={go} disabled={busy}>
            {busy && <Spinner />} {mode === 'reject' ? 'Reject request' : 'Cancel booking'}
          </button>
        </>
      }
    >
      <Field label="Message to the guest" htmlFor="close-reason" optional hint={b.email ? 'Included in the email we send them.' : 'This guest has no email, so please tell them yourself.'}>
        <textarea id="close-reason" rows={3} className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={mode === 'reject' ? 'e.g. The flat is under maintenance on these dates.' : 'e.g. Sorry, a family emergency at the flat.'} />
      </Field>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
    </Modal>
  );
}
