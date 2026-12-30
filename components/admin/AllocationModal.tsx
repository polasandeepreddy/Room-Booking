'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BedDouble, Building2, CheckCircle2, Home, LayoutGrid, Sparkles, XCircle } from 'lucide-react';
import { Alert, Field, Modal, Spinner, useToast } from '@/components/ui';
import { AlreadyHandledError, autoRoomsOf, reallocateBooking, RoomConflictError, subscribeHolds } from '@/lib/booking';
import { fmtDate } from '@/lib/dates';
import { targetRooms } from '@/lib/allocation';
import { busyNights as busyNightsOf } from '@/lib/slots';
import { allocationLabel, ROOM_IDS, roomsText, type AllocationMode, type Booking, type Hold, type RoomId, type SiteSettings } from '@/lib/types';

/**
 * Admin override for the devotee-based automatic allocation.
 * Automatic stays the default; any other choice takes priority once saved.
 */
export function AllocationModal({
  open,
  onClose,
  booking: b,
  settings: s,
  actor,
}: {
  open: boolean;
  onClose: () => void;
  booking: Booking;
  settings: SiteSettings;
  actor: { uid: string; name: string };
}) {
  const toast = useToast();
  const auto = autoRoomsOf(b);
  const initialMode: AllocationMode = b.allocation?.mode || 'auto';

  const [mode, setMode] = useState<AllocationMode>(initialMode);
  const [oneRoom, setOneRoom] = useState<RoomId>(b.rooms.length === 1 ? b.rooms[0] : 'room1');
  const [picked, setPicked] = useState<RoomId[]>(b.rooms);
  const [label, setLabel] = useState(b.allocation?.label || '');
  const [busyNights, setBusyNights] = useState<Record<RoomId, string[]>>({ room1: [], room2: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Reset when reopened for a (possibly updated) booking.
  useEffect(() => {
    if (!open) return;
    setMode(b.allocation?.mode || 'auto');
    setOneRoom(b.rooms.length === 1 ? b.rooms[0] : 'room1');
    setPicked(b.rooms);
    setLabel(b.allocation?.label || '');
    setError('');
  }, [open, b]);

  // Live: which rooms are taken by OTHER bookings on this stay's nights.
  useEffect(() => {
    if (!open || !b.nights?.length) return;
    return subscribeHolds(b.checkInDate, b.checkOutDate, (_t, holds: Hold[]) => {
      setBusyNights({ room1: busyNightsOf(b, 'room1', holds), room2: busyNightsOf(b, 'room2', holds) });
    });
  }, [open, b]);

  const target: RoomId[] = useMemo(() => targetRooms(b, { mode, rooms: mode === 'one' ? [oneRoom] : picked }), [b, mode, oneRoom, picked]);

  const conflicts = target.filter((r) => busyNights[r].length > 0);
  const overCapacity = target.length === 1 && b.guests > s.oneRoomMaxGuests;
  const finalLabel = allocationLabel({ rooms: target, allocation: mode === 'custom' ? { mode, label } : null }, s);

  const invalid =
    mode === 'custom' && !label.trim()
      ? 'Give the custom area a name.'
      : mode === 'rooms' && target.length === 0
        ? 'Choose at least one room.'
        : conflicts.length
          ? `${conflicts.map((r) => s.roomNames[r]).join(' and ')} ${conflicts.length > 1 ? 'are' : 'is'} already booked on ${Array.from(new Set(conflicts.flatMap((r) => busyNights[r])))
              .sort()
              .map((d) => fmtDate(d))
              .join(', ')}.`
          : '';
  const unchanged = mode === initialMode && target.join() === b.rooms.join() && (mode !== 'custom' || label.trim() === (b.allocation?.label || ''));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await reallocateBooking(b.id, { mode, rooms: mode === 'one' ? [oneRoom] : picked, label }, actor, s.roomNames);
      toast.success(mode === 'auto' ? 'Back to automatic allocation.' : `Allocation changed: ${finalLabel}.`);
      onClose();
    } catch (e: any) {
      setError(e instanceof RoomConflictError || e instanceof AlreadyHandledError ? e.message : `Couldn’t save: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const options: { id: AllocationMode; icon: React.ElementType; title: string; text: string }[] = [
    { id: 'auto', icon: Sparkles, title: 'Automatic', text: `Based on ${b.guests} devotee${b.guests > 1 ? 's' : ''}: ${roomsText(auto, s)}` },
    { id: 'flat', icon: Home, title: 'Entire flat', text: 'Both bedrooms' },
    { id: 'one', icon: BedDouble, title: 'Only one room', text: 'e.g. a VIP visit, whatever the group size' },
    { id: 'rooms', icon: LayoutGrid, title: 'Specific rooms', text: 'Pick exactly which bedrooms' },
    { id: 'custom', icon: Building2, title: 'Custom area', text: 'Name an area, e.g. “Hall + Bedroom 1”' },
  ];

  return (
    <Modal
      open={open}
      onClose={saving ? () => {} : onClose}
      size="lg"
      title="Room allocation"
      description={`${b.guestName} · ${b.guests} devotee${b.guests > 1 ? 's' : ''} · ${fmtDate(b.checkInDate)} → ${fmtDate(b.checkOutDate)}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving || !!invalid || unchanged}>
            {saving && <Spinner />} Save allocation
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setMode(o.id)}
              aria-pressed={mode === o.id}
              className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition-colors ${
                mode === o.id ? 'border-brand-600 bg-brand-50' : 'border-stone-200 hover:border-stone-300'
              } ${o.id === 'auto' ? 'sm:col-span-2' : ''}`}
            >
              <o.icon className={`mt-0.5 h-5 w-5 shrink-0 ${mode === o.id ? 'text-brand-700' : 'text-stone-400'}`} />
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-semibold text-stone-900">
                  {o.title}
                  {o.id === 'auto' && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-stone-500">Default</span>}
                </span>
                <span className="block text-sm text-stone-500">{o.text}</span>
              </span>
            </button>
          ))}
        </div>

        {mode === 'one' && (
          <Field label="Which room?">
            <div className="grid grid-cols-2 gap-2">
              {ROOM_IDS.map((r) => (
                <RoomPick key={r} name={s.roomNames[r]} busy={busyNights[r]} selected={oneRoom === r} onClick={() => setOneRoom(r)} />
              ))}
            </div>
          </Field>
        )}

        {(mode === 'rooms' || mode === 'custom') && (
          <>
            {mode === 'custom' && (
              <Field label="Area name" htmlFor="alloc-label" hint="Shown to admins and in the guest’s emails.">
                <input id="alloc-label" className="input" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Hall + Bedroom 1" />
              </Field>
            )}
            <Field label={mode === 'custom' ? 'Bedrooms this area blocks' : 'Rooms'} hint={mode === 'custom' ? 'Leave both unticked if the area doesn’t use a bedroom — then no dates are blocked.' : undefined}>
              <div className="grid grid-cols-2 gap-2">
                {ROOM_IDS.map((r) => (
                  <RoomPick
                    key={r}
                    name={s.roomNames[r]}
                    busy={busyNights[r]}
                    multi
                    selected={picked.includes(r)}
                    onClick={() => setPicked((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]))}
                  />
                ))}
              </div>
            </Field>
          </>
        )}

        {/* Final result */}
        <div className="rounded-2xl bg-stone-900 p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Final allocation</p>
          <p className="mt-1 font-display text-xl font-semibold">{finalLabel}</p>
          <p className="mt-1 text-xs text-white/60">
            {mode === 'auto' ? 'Automatic — follows the number of devotees.' : 'Admin override — takes priority over the automatic allocation.'}
            {b.allocation?.by?.name && ` Last changed by ${b.allocation.by.name}.`}
          </p>
        </div>

        {overCapacity && !invalid && (
          <Alert tone="warning">
            {b.guests} devotees is more than the usual {s.oneRoomMaxGuests} per bedroom. That’s fine for a special visit — just make sure everyone is expected.
          </Alert>
        )}
        {mode === 'custom' && target.length === 0 && label.trim() && (
          <Alert tone="info">This area doesn’t block any bedroom, so the same dates stay open for other guests.</Alert>
        )}
        {invalid && !unchanged && <Alert tone="error">{invalid}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        {b.status === 'approved' && !unchanged && !invalid && (
          <p className="text-xs text-stone-500">This stay is already confirmed. The new allocation appears in the guest’s next reminder email; call them if the change matters for their arrival.</p>
        )}
      </div>
    </Modal>
  );
}

function RoomPick({ name, busy, selected, onClick, multi }: { name: string; busy: string[]; selected: boolean; onClick: () => void; multi?: boolean }) {
  const taken = busy.length > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left text-sm transition-colors ${
        selected ? (taken ? 'border-rose-400 bg-rose-50' : 'border-brand-600 bg-brand-50') : 'border-stone-200 hover:border-stone-300'
      }`}
    >
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${multi ? 'rounded-md' : 'rounded-full'} ${selected ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-300'}`}>
        {selected && <CheckCircle2 className="h-3.5 w-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block font-medium text-stone-900">{name}</span>
        <span className={`flex items-center gap-1 text-xs ${taken ? 'text-rose-700' : 'text-emerald-700'}`}>
          {taken ? <XCircle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
          {taken ? `Booked on ${busy.length} night${busy.length > 1 ? 's' : ''}` : 'Available'}
        </span>
      </span>
      {taken && selected && <AlertTriangle className="ml-auto h-4 w-4 text-rose-500" />}
    </button>
  );
}
