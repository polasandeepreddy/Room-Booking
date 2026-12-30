'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarSearch, Check, ChevronLeft, ChevronRight, Clock, Eye, RefreshCw, Search, Trash2, X } from 'lucide-react';
import type { Booking } from '@/lib/types';
import { formatTime12H } from '@/lib/format';
import { friendlyDate } from '@/components/BookingWizard';
import { Alert, ConfirmDialog, DetailRow, EmptyState, Modal, Spinner, StatusBadge, useToast } from '@/components/ui';
import { api, Segmented, TabHeader, useDebounced } from './shared';

type StatusFilter = 'all' | 'confirmed' | 'completed' | 'cancelled' | 'pending';

const DEFAULT_REASON = 'Admin canceled your room booking';

export function BookingsTab({ initialSearch = '', onChanged }: { initialSearch?: string; onChanged?: () => void }) {
  const toast = useToast();

  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounced(search);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [room, setRoom] = useState('all');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [viewing, setViewing] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Booking | null>(null);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => setSearch(initialSearch), [initialSearch]);
  useEffect(() => setPage(1), [debouncedSearch, status, room, date]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        search: debouncedSearch.trim(),
        status,
        roomId: room,
        date,
      });
      const data = await api(`/api/admin/bookings?${params}`);
      setBookings(data.bookings || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (e: any) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, room, date]);

  useEffect(() => {
    load();
  }, [load]);

  const afterChange = () => {
    load();
    onChanged?.();
  };

  const updateStatus = async (b: Booking, next: string, reason?: string) => {
    setBusy(`${b.id}:${next}`);
    try {
      const data = await api(`/api/admin/bookings/${b.id}`, {
        method: 'PATCH',
        json: { status: next, ...(next === 'cancelled' ? { cancellationReason: reason?.trim() || DEFAULT_REASON } : {}) },
      });
      const label = next === 'completed' ? 'marked as completed' : next === 'cancelled' ? 'cancelled' : 're-confirmed';
      toast.success(`${b.booking_id} ${label}.`);
      if (viewing?.id === b.id) setViewing(data.booking || null);
      setCancelTarget(null);
      afterChange();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  const deleteBooking = async () => {
    if (!deleteTarget) return;
    setBusy(`${deleteTarget.id}:delete`);
    try {
      const data = await api(`/api/admin/bookings/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(data.message || `${deleteTarget.booking_id} deleted.`);
      if (viewing?.id === deleteTarget.id) setViewing(null);
      setDeleteTarget(null);
      afterChange();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  const purge = async () => {
    setBusy('purge');
    try {
      const data = await api('/api/admin/bookings/cleanup', { method: 'POST', json: { days: 30 } });
      toast.success(data.message || 'Old bookings removed.');
      setPurgeOpen(false);
      afterChange();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  };

  const filtersActive = !!(search || status !== 'all' || room !== 'all' || date);

  return (
    <div>
      <TabHeader
        title="Bookings"
        description="Search, review and update every reservation."
        actions={
          <button type="button" className="btn btn-secondary" onClick={() => setPurgeOpen(true)}>
            <Clock className="h-4 w-4" /> Clean up old records
          </button>
        }
      />

      {/* Filters */}
      <div className="card mb-4 space-y-3 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_160px_170px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              className="input pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, phone or reference"
              aria-label="Search bookings"
            />
          </div>
          <select className="input" value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Filter by room">
            <option value="all">All rooms</option>
            <option value="1">Room 1</option>
            <option value="2">Room 2</option>
          </select>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Filter by date" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented<StatusFilter>
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
          {filtersActive && (
            <button
              type="button"
              className="text-sm font-medium text-brand-700 hover:underline"
              onClick={() => {
                setSearch('');
                setStatus('all');
                setRoom('all');
                setDate('');
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {loadError && <Alert tone="error" className="mb-4">Couldn’t load bookings: {loadError}</Alert>}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-14" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarSearch}
            title={filtersActive ? 'No bookings match these filters' : 'No bookings yet'}
            description={filtersActive ? 'Try clearing a filter or searching for something else.' : 'New reservations from the website will appear here automatically.'}
            action={
              filtersActive ? undefined : (
                <a href="/" target="_blank" rel="noreferrer" className="btn btn-secondary">
                  Open the booking website
                </a>
              )
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Room</th>
                    <th>Stay</th>
                    <th>Guests</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className="cursor-pointer hover:bg-stone-50" onClick={() => setViewing(b)}>
                      <td>
                        <p className="font-medium text-stone-900">{b.full_name}</p>
                        <p className="text-xs text-stone-500">
                          <span className="font-mono">{b.booking_id}</span> · {b.mobile_number || b.user_email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-stone-700">{b.rooms_display}</td>
                      <td className="whitespace-nowrap text-stone-700">
                        <p>{friendlyDate(b.check_in_date)} <span className="text-stone-400">{formatTime12H(b.check_in_time)}</span></p>
                        <p className="text-xs text-stone-500">→ {friendlyDate(b.check_out_date)} {formatTime12H(b.check_out_time)}</p>
                      </td>
                      <td className="text-stone-700">{b.number_of_persons}</td>
                      <td><StatusBadge status={b.status} cancelledBy={b.cancelled_by} /></td>
                      <td className="text-right" onClick={(e) => e.stopPropagation()}>
                        <RowActions
                          booking={b}
                          busy={busy}
                          onView={() => setViewing(b)}
                          onComplete={() => updateStatus(b, 'completed')}
                          onCancel={() => {
                            setCancelReason('');
                            setCancelTarget(b);
                          }}
                          onReconfirm={() => updateStatus(b, 'confirmed')}
                          onDelete={() => setDeleteTarget(b)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-stone-100 md:hidden">
              {bookings.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => setViewing(b)} className="w-full p-4 text-left hover:bg-stone-50">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-stone-900">{b.full_name}</p>
                      <StatusBadge status={b.status} cancelledBy={b.cancelled_by} />
                    </div>
                    <p className="mt-1 text-sm text-stone-600">
                      {b.rooms_display} · {friendlyDate(b.check_in_date)} → {friendlyDate(b.check_out_date)}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-stone-400">{b.booking_id}</p>
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3 text-sm text-stone-500">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-1">
                <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Details */}
      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.full_name}
        description={viewing ? `Booking ${viewing.booking_id} · made ${friendlyDate(viewing.created_at)}` : ''}
        footer={
          viewing && (
            <>
              <button type="button" className="btn btn-ghost text-rose-600 hover:bg-rose-50 sm:mr-auto" onClick={() => setDeleteTarget(viewing)}>
                <Trash2 className="h-4 w-4" /> Delete
              </button>
              {viewing.status === 'confirmed' && (
                <>
                  <button
                    type="button"
                    className="btn btn-danger-soft"
                    onClick={() => {
                      setCancelReason('');
                      setCancelTarget(viewing);
                    }}
                  >
                    Cancel booking
                  </button>
                  <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => updateStatus(viewing, 'completed')}>
                    {busy === `${viewing.id}:completed` ? <Spinner /> : <Check className="h-4 w-4" />} Mark completed
                  </button>
                </>
              )}
              {viewing.status === 'cancelled' && (
                <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => updateStatus(viewing, 'confirmed')}>
                  {busy === `${viewing.id}:confirmed` ? <Spinner /> : <RefreshCw className="h-4 w-4" />} Re-confirm
                </button>
              )}
            </>
          )
        }
      >
        {viewing && (
          <div className="space-y-4">
            <StatusBadge status={viewing.status} cancelledBy={viewing.cancelled_by} />
            {viewing.status === 'cancelled' && (
              <Alert tone="warning" title={`Cancelled by ${viewing.cancelled_by === 'admin' ? 'host' : 'guest'}`}>
                {viewing.cancellation_reason && <p>Reason: {viewing.cancellation_reason}</p>}
                {viewing.cancelled_at && <p className="text-xs opacity-80">On {friendlyDate(viewing.cancelled_at)}</p>}
              </Alert>
            )}
            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-4">
              <DetailRow label="Room">{viewing.rooms_display}</DetailRow>
              <DetailRow label="Check-in">{friendlyDate(viewing.check_in_date)}, {formatTime12H(viewing.check_in_time)}</DetailRow>
              <DetailRow label="Check-out">{friendlyDate(viewing.check_out_date)}, {formatTime12H(viewing.check_out_time)}</DetailRow>
              <DetailRow label="Guests">{viewing.number_of_persons}</DetailRow>
            </div>
            <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 px-4">
              <DetailRow label="Email">
                <a className="text-brand-700 hover:underline" href={`mailto:${viewing.user_email}`}>{viewing.user_email}</a>
              </DetailRow>
              <DetailRow label="Mobile">
                {viewing.mobile_number ? (
                  <a className="text-brand-700 hover:underline" href={`tel:${viewing.mobile_number}`}>{viewing.mobile_number}</a>
                ) : (
                  '—'
                )}
              </DetailRow>
            </div>
            {viewing.special_requests && (
              <div className="rounded-xl bg-sand-100 px-4 py-3 text-sm">
                <p className="font-medium text-stone-700">Guest notes</p>
                <p className="mt-0.5 text-stone-600">{viewing.special_requests}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Cancel with reason */}
      <Modal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel this booking?"
        size="sm"
        footer={
          cancelTarget && (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setCancelTarget(null)} disabled={!!busy}>
                Keep booking
              </button>
              <button type="button" className="btn btn-danger" disabled={!!busy} onClick={() => updateStatus(cancelTarget, 'cancelled', cancelReason)}>
                {busy === `${cancelTarget.id}:cancelled` && <Spinner />} Cancel booking
              </button>
            </>
          )
        }
      >
        {cancelTarget && (
          <div className="space-y-4 text-sm text-stone-600">
            <p>
              <strong className="text-stone-900">{cancelTarget.full_name}</strong>’s stay in {cancelTarget.rooms_display} ({friendlyDate(cancelTarget.check_in_date)} →{' '}
              {friendlyDate(cancelTarget.check_out_date)}) will be cancelled and the room released.
            </p>
            <div>
              <label htmlFor="cancel-reason" className="label">
                Message to the guest <span className="font-normal text-stone-400">(optional)</span>
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                className="input resize-none"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Sorry — we have urgent maintenance that day."
              />
              <p className="hint">The guest sees this in their “My bookings” page.</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteBooking}
        busy={!!busy && busy.endsWith(':delete')}
        title="Delete this booking permanently?"
        confirmLabel="Delete permanently"
      >
        {deleteTarget && (
          <>
            <p>
              Booking <strong className="font-mono text-stone-900">{deleteTarget.booking_id}</strong> for <strong className="text-stone-900">{deleteTarget.full_name}</strong> will be
              erased from the system.
            </p>
            <p className="font-medium text-rose-700">This can’t be undone. To keep a record, cancel the booking instead.</p>
          </>
        )}
      </ConfirmDialog>

      {/* Purge */}
      <ConfirmDialog
        open={purgeOpen}
        onClose={() => setPurgeOpen(false)}
        onConfirm={purge}
        busy={busy === 'purge'}
        title="Remove bookings older than 30 days?"
        confirmLabel="Remove old records"
      >
        <p>Every booking whose check-out was more than 30 days ago will be permanently deleted. Current and upcoming bookings are not affected.</p>
        <p className="font-medium text-rose-700">This can’t be undone. Export a report first if you want to keep a copy.</p>
      </ConfirmDialog>
    </div>
  );
}

function RowActions({
  booking: b,
  busy,
  onView,
  onComplete,
  onCancel,
  onReconfirm,
  onDelete,
}: {
  booking: Booking;
  busy: string | null;
  onView: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onReconfirm: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button type="button" className="btn-icon" title="View details" aria-label="View details" onClick={onView}>
        <Eye className="h-4 w-4" />
      </button>
      {b.status === 'confirmed' && (
        <>
          <button type="button" className="btn-icon hover:bg-emerald-50 hover:text-emerald-700" title="Mark completed" aria-label="Mark completed" onClick={onComplete} disabled={!!busy}>
            {busy === `${b.id}:completed` ? <Spinner /> : <Check className="h-4 w-4" />}
          </button>
          <button type="button" className="btn-icon hover:bg-rose-50 hover:text-rose-700" title="Cancel booking" aria-label="Cancel booking" onClick={onCancel}>
            <X className="h-4 w-4" />
          </button>
        </>
      )}
      {b.status === 'cancelled' && (
        <button type="button" className="btn-icon hover:bg-brand-50 hover:text-brand-700" title="Re-confirm" aria-label="Re-confirm" onClick={onReconfirm} disabled={!!busy}>
          {busy === `${b.id}:confirmed` ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
        </button>
      )}
      <button type="button" className="btn-icon hover:bg-rose-50 hover:text-rose-700" title="Delete" aria-label="Delete booking" onClick={onDelete}>
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
