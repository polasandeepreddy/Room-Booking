'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Clock,
  Home,
  Minus,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Booking, RoomSelectionOption } from '@/lib/types';
import { formatTime12H, getTimeOptions } from '@/lib/format';
import { Alert, Field, Spinner } from '@/components/ui';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** YYYY-MM-DD in the visitor's local time zone (toISOString() would use UTC). */
function localDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** '2026-12-29' -> 'Tue, 29 Dec 2026' */
export function friendlyDate(dateStr?: string | null) {
  if (!dateStr) return '';
  const clean = String(dateStr).split('T')[0].split(' ')[0];
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return String(dateStr);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function stayLength(inDate: string, inTime: string, outDate: string, outTime: string) {
  const start = new Date(`${inDate}T${inTime}`);
  const end = new Date(`${outDate}T${outTime}`);
  const ms = end.getTime() - start.getTime();
  if (!isFinite(ms) || ms <= 0) return null;
  const hours = Math.round(ms / 36e5);
  const [y1, m1, d1] = inDate.split('-').map(Number);
  const [y2, m2, d2] = outDate.split('-').map(Number);
  const nights = Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 864e5);
  if (nights <= 0) return `${hours} hour${hours === 1 ? '' : 's'} (same day)`;
  return `${nights} night${nights === 1 ? '' : 's'}`;
}

const ROOM_LABEL: Record<RoomSelectionOption, string> = {
  auto: 'Any available room',
  room1: 'Room 1',
  room2: 'Room 2',
  both: 'Whole flat (both rooms)',
};

type Availability = {
  isAvailable: boolean;
  message: string;
  room1Available?: boolean;
  room2Available?: boolean;
  bothAvailable?: boolean;
  existingBookingsOnDates?: {
    booking_id: string;
    room_name: string;
    check_in_date: string;
    check_in_time: string;
    check_out_date: string;
    check_out_time: string;
  }[];
};

const STEPS = ['Dates & room', 'Your details', 'Review'];

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function BookingWizard({
  initialRoomSelection = 'auto',
  variant = 'page',
  onClose,
  resetKey,
}: {
  initialRoomSelection?: RoomSelectionOption;
  variant?: 'page' | 'modal';
  onClose?: () => void;
  /** Change this value to reset the wizard (e.g. when a modal re-opens). */
  resetKey?: unknown;
}) {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const timeOptions = useMemo(() => getTimeOptions(), []);
  const todayStr = useMemo(() => localDateStr(0), []);

  const [step, setStep] = useState(1);

  // Stay
  const [checkInDate, setCheckInDate] = useState(todayStr);
  const [checkInTime, setCheckInTime] = useState('14:00');
  const [checkOutDate, setCheckOutDate] = useState(localDateStr(1));
  const [checkOutTime, setCheckOutTime] = useState('11:00');
  const [roomOption, setRoomOption] = useState<RoomSelectionOption>(initialRoomSelection);
  const [guests, setGuests] = useState(2);

  // Guest
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Availability & submit
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  // Reset when (re)opened
  useEffect(() => {
    setStep(1);
    setRoomOption(initialRoomSelection);
    setError('');
    setFieldErrors({});
    setConfirmed(null);
  }, [resetKey, initialRoomSelection]);

  // Prefill from the logged-in account
  useEffect(() => {
    if (user) {
      setFullName((v) => v || user.fullName || user.full_name || '');
      setEmail((v) => v || user.email || '');
      setMobileNumber((v) => v || user.mobileNumber || user.mobile_number || '');
    }
  }, [user]);

  const maxGuests = roomOption === 'both' ? 10 : 5;

  useEffect(() => {
    if (guests > maxGuests) setGuests(maxGuests);
  }, [maxGuests, guests]);

  // Keep check-out after check-in when the check-in date moves forward
  useEffect(() => {
    if (checkOutDate < checkInDate) setCheckOutDate(checkInDate);
  }, [checkInDate, checkOutDate]);

  // Live availability
  useEffect(() => {
    if (!checkInDate || !checkInTime || !checkOutDate || !checkOutTime) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await fetch('/api/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ flatId: 1, roomOption, checkInDate, checkInTime, checkOutDate, checkOutTime }),
        });
        const data = await res.json();
        if (!cancelled) {
          setAvailability({
            isAvailable: !!data.isAvailable,
            message: data.message || '',
            room1Available: data.room1Available,
            room2Available: data.room2Available,
            bothAvailable: data.bothAvailable,
            existingBookingsOnDates: data.existingBookingsOnDates || [],
          });
        }
      } catch {
        if (!cancelled) setAvailability({ isAvailable: false, message: 'We could not check availability right now. Please try again.' });
      } finally {
        if (!cancelled) setChecking(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkInDate, checkInTime, checkOutDate, checkOutTime, roomOption]);

  const room1Free = availability?.room1Available ?? true;
  const room2Free = availability?.room2Available ?? true;
  const flatFree = room1Free && room2Free;
  const noneFree = !room1Free && !room2Free;

  const optionFree: Record<RoomSelectionOption, boolean> = {
    auto: room1Free || room2Free,
    room1: room1Free,
    room2: room2Free,
    both: flatFree,
  };
  const selectionBlocked = !optionFree[roomOption];
  const autoRoomName = room1Free ? 'Room 1' : 'Room 2';

  const datesInvalid = new Date(`${checkOutDate}T${checkOutTime}`) <= new Date(`${checkInDate}T${checkInTime}`);
  const length = stayLength(checkInDate, checkInTime, checkOutDate, checkOutTime);

  // If the chosen option becomes unavailable, nudge to one that works
  const suggestion: RoomSelectionOption | null = selectionBlocked
    ? (['auto', 'room1', 'room2', 'both'] as RoomSelectionOption[]).find((o) => optionFree[o] && (o === 'both' || guests <= 5)) || null
    : null;

  /* ---------------- Navigation ---------------- */

  const goNext = () => {
    setError('');
    if (step === 1) {
      if (datesInvalid) return setError('Check-out must be after check-in. Please adjust your dates or times.');
      if (noneFree) return setError('Both rooms are taken for these times. Try different dates or times.');
      if (selectionBlocked) return setError('Your chosen room is taken for these times. Pick another option below.');
      if (guests < 1 || guests > 10) return setError('Guests must be between 1 and 10.');
      if (roomOption !== 'both' && guests > 5) return setError('A single room fits up to 5 guests. Choose "Whole flat" for more.');
      setStep(2);
    } else if (step === 2) {
      const errs: Record<string, string> = {};
      if (!fullName.trim()) errs.fullName = 'Please enter your full name.';
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Please enter a valid email address.';
      if (!mobileNumber.trim() || mobileNumber.replace(/\D/g, '').length < 8) errs.mobileNumber = 'Please enter a valid phone number (at least 8 digits).';
      setFieldErrors(errs);
      if (Object.keys(errs).length) return;
      setStep(3);
    }
  };

  const confirmBooking = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flatId: 1,
          roomOption,
          fullName: fullName.trim(),
          email: email.trim(),
          mobileNumber: mobileNumber.trim(),
          checkInDate,
          checkInTime,
          checkOutDate,
          checkOutTime,
          numberOfPersons: Number(guests),
          specialRequests: specialRequests.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Those times were just taken. Please go back and pick different dates or times.');
        return;
      }
      setConfirmed(data.booking);
      setStep(4);
      refreshUser?.().catch(() => {});
      import('canvas-confetti')
        .then((m) => m.default({ particleCount: 90, spread: 70, origin: { y: 0.6 }, colors: ['#25584C', '#5DA391', '#F2B84B'] }))
        .catch(() => {});
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------------- Render ---------------- */

  const isModal = variant === 'modal';

  if (step === 4 && confirmed) {
    return (
      <div className="animate-slide-up py-2 text-center">
        <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
          <CheckCircle2 className="h-8 w-8" />
        </span>
        <h2 className="font-display text-2xl font-semibold">You&apos;re booked!</h2>
        <p className="mt-1 text-sm text-stone-500">
          We&apos;ve saved your reservation{email ? <> for <strong className="text-stone-700">{email}</strong></> : null}.
        </p>

        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-stone-200 bg-sand-50 p-5 text-left">
          <div className="mb-3 flex items-center justify-between border-b border-stone-200 pb-3">
            <span className="text-sm text-stone-500">Booking reference</span>
            <span className="font-mono text-base font-bold tracking-wide text-brand-700">{confirmed.booking_id}</span>
          </div>
          <SummaryList
            items={[
              ['Room', confirmed.rooms_display || ROOM_LABEL[roomOption]],
              ['Check-in', `${friendlyDate(confirmed.check_in_date)}, ${formatTime12H(confirmed.check_in_time)}`],
              ['Check-out', `${friendlyDate(confirmed.check_out_date)}, ${formatTime12H(confirmed.check_out_time)}`],
              ['Guests', `${confirmed.number_of_persons}`],
            ]}
          />
        </div>
        <p className="mt-3 text-xs text-stone-400">Keep your reference handy — you&apos;ll need it if you contact us.</p>

        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose?.();
              router.push('/my-bookings');
            }}
          >
            View my bookings
          </button>
          {isModal ? (
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Done
            </button>
          ) : (
            <Link href="/" className="btn btn-secondary">
              Back to home
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Stepper */}
      <ol className="mb-6 flex items-center gap-2" aria-label="Booking steps">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = step > n;
          const current = step === n;
          return (
            <li key={label} className="flex flex-1 items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  done ? 'bg-brand-700 text-white' : current ? 'bg-brand-100 text-brand-800 ring-2 ring-brand-600' : 'bg-stone-100 text-stone-400'
                }`}
                aria-current={current ? 'step' : undefined}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : n}
              </span>
              <span className={`hidden text-sm font-medium sm:inline ${current ? 'text-stone-900' : 'text-stone-400'}`}>{label}</span>
              {n < STEPS.length && <span className={`h-px flex-1 ${done ? 'bg-brand-600' : 'bg-stone-200'}`} />}
            </li>
          );
        })}
      </ol>

      {error && (
        <Alert tone="error" className="mb-5" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* STEP 1 — dates, guests, room */}
      {step === 1 && (
        <div className="space-y-6">
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
              <CalendarDays className="h-4 w-4 text-brand-600" /> When are you staying?
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <DateTimeBox
                label="Check-in"
                date={checkInDate}
                time={checkInTime}
                minDate={todayStr}
                onDate={setCheckInDate}
                onTime={setCheckInTime}
                timeOptions={timeOptions}
              />
              <DateTimeBox
                label="Check-out"
                date={checkOutDate}
                time={checkOutTime}
                minDate={checkInDate || todayStr}
                onDate={setCheckOutDate}
                onTime={setCheckOutTime}
                timeOptions={timeOptions}
                invalid={datesInvalid}
              />
            </div>
            <p className={`mt-2 text-sm ${datesInvalid ? 'font-medium text-rose-600' : 'text-stone-500'}`}>
              {datesInvalid ? 'Check-out must be after check-in.' : length ? <>Length of stay: <strong className="text-stone-700">{length}</strong></> : null}
            </p>
          </section>

          <section className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200 p-4">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <Users className="h-4 w-4 text-brand-600" /> Guests
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                {roomOption === 'both' ? 'Up to 10 in the whole flat' : 'Up to 5 per room'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" className="btn-icon border border-stone-300" onClick={() => setGuests((g) => Math.max(1, g - 1))} disabled={guests <= 1} aria-label="Fewer guests">
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-6 text-center text-lg font-semibold tabular-nums" aria-live="polite">{guests}</span>
              <button
                type="button"
                className="btn-icon border border-stone-300"
                onClick={() => setGuests((g) => Math.min(maxGuests, g + 1))}
                disabled={guests >= maxGuests}
                aria-label="More guests"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </section>
          {roomOption !== 'both' && guests >= 5 && (
            <p className="-mt-3 text-xs text-stone-500">
              Bringing more than 5 people?{' '}
              <button type="button" className="font-semibold text-brand-700 underline-offset-2 hover:underline" onClick={() => setRoomOption('both')} disabled={!flatFree}>
                Book the whole flat
              </button>
              {!flatFree && ' (not available for these times)'}
            </p>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                <BedDouble className="h-4 w-4 text-brand-600" /> Choose your room
              </h3>
              {checking && (
                <span className="flex items-center gap-1.5 text-xs text-stone-500">
                  <Spinner className="h-3 w-3" /> Checking availability…
                </span>
              )}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Room options">
              <RoomOptionCard
                selected={roomOption === 'auto'}
                available={optionFree.auto}
                onSelect={() => setRoomOption('auto')}
                icon={Sparkles}
                title="Any available room"
                subtitle={optionFree.auto ? `We'll give you ${room1Free && room2Free ? 'Room 1 or 2' : autoRoomName}` : 'Both rooms are taken'}
                meta="Up to 5 guests"
              />
              <RoomOptionCard
                selected={roomOption === 'room1'}
                available={room1Free}
                onSelect={() => setRoomOption('room1')}
                icon={BedDouble}
                title="Room 1"
                subtitle="Master double bedroom, ensuite"
                meta="Up to 5 guests"
              />
              <RoomOptionCard
                selected={roomOption === 'room2'}
                available={room2Free}
                onSelect={() => setRoomOption('room2')}
                icon={BedDouble}
                title="Room 2"
                subtitle="Double bedroom with smart TV"
                meta="Up to 5 guests"
              />
              <RoomOptionCard
                selected={roomOption === 'both'}
                available={flatFree}
                onSelect={() => setRoomOption('both')}
                icon={Home}
                title="Whole flat"
                subtitle="Both rooms, kitchen & lounge"
                meta="Up to 10 guests"
              />
            </div>

            {selectionBlocked && !noneFree && suggestion && (
              <Alert tone="warning" className="mt-3">
                {ROOM_LABEL[roomOption]} is taken for these times.{' '}
                <button type="button" className="font-semibold underline underline-offset-2" onClick={() => setRoomOption(suggestion)}>
                  Switch to {ROOM_LABEL[suggestion]}
                </button>
              </Alert>
            )}
            {noneFree && (
              <Alert tone="error" className="mt-3" title="No rooms free for these times">
                Try moving your check-in later or your check-out earlier — only the exact booked hours are blocked.
              </Alert>
            )}

            {availability?.existingBookingsOnDates && availability.existingBookingsOnDates.length > 0 && (
              <details className="mt-3 rounded-xl border border-stone-200 bg-sand-50 px-4 py-3 text-sm">
                <summary className="cursor-pointer select-none font-medium text-stone-700">
                  <Clock className="mr-1.5 inline h-4 w-4 text-stone-400" />
                  {availability.existingBookingsOnDates.length} existing booking{availability.existingBookingsOnDates.length === 1 ? '' : 's'} around these dates
                </summary>
                <ul className="mt-2 space-y-1.5 text-stone-600">
                  {availability.existingBookingsOnDates.map((b, i) => (
                    <li key={`${b.booking_id}-${i}`} className="flex flex-wrap items-center gap-x-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                      <strong className="font-semibold text-stone-800">{b.room_name}</strong>
                      <span>
                        {friendlyDate(b.check_in_date)} {formatTime12H(b.check_in_time)} → {friendlyDate(b.check_out_date)} {formatTime12H(b.check_out_time)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-stone-500">Hours before and after these bookings are still free to book.</p>
              </details>
            )}
          </section>
        </div>
      )}

      {/* STEP 2 — guest details */}
      {step === 2 && (
        <div className="space-y-4">
          {!user && (
            <Alert tone="info">
              Booked before?{' '}
              <Link href="/login?redirect=booking" className="font-semibold underline underline-offset-2">
                Log in
              </Link>{' '}
              to fill this in automatically. No account? We&apos;ll create one for you with this email.
            </Alert>
          )}
          <Field label="Full name" htmlFor="bw-name" error={fieldErrors.fullName}>
            <input
              id="bw-name"
              className={`input ${fieldErrors.fullName ? 'input-invalid' : ''}`}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              autoComplete="name"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" htmlFor="bw-email" error={fieldErrors.email} hint="We'll send your confirmation here.">
              <input
                id="bw-email"
                type="email"
                className={`input ${fieldErrors.email ? 'input-invalid' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </Field>
            <Field label="Mobile number" htmlFor="bw-phone" error={fieldErrors.mobileNumber} hint="So we can reach you on arrival day.">
              <input
                id="bw-phone"
                type="tel"
                className={`input ${fieldErrors.mobileNumber ? 'input-invalid' : ''}`}
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="tel"
              />
            </Field>
          </div>
          <Field label="Anything we should know?" htmlFor="bw-notes" optional>
            <textarea
              id="bw-notes"
              rows={3}
              className="input resize-none"
              value={specialRequests}
              onChange={(e) => setSpecialRequests(e.target.value)}
              placeholder="Late arrival, extra bedding, travelling with kids…"
            />
          </Field>
        </div>
      )}

      {/* STEP 3 — review */}
      {step === 3 && (
        <div className="space-y-4">
          <p className="text-sm text-stone-500">Please check everything looks right before confirming.</p>
          <ReviewBlock title="Your stay" onEdit={() => setStep(1)}>
            <SummaryList
              items={[
                ['Room', roomOption === 'auto' ? `Any available room (likely ${autoRoomName})` : ROOM_LABEL[roomOption]],
                ['Check-in', `${friendlyDate(checkInDate)}, ${formatTime12H(checkInTime)}`],
                ['Check-out', `${friendlyDate(checkOutDate)}, ${formatTime12H(checkOutTime)}`],
                ['Length', length || '—'],
                ['Guests', String(guests)],
              ]}
            />
          </ReviewBlock>
          <ReviewBlock title="Your details" onEdit={() => setStep(2)}>
            <SummaryList
              items={[
                ['Name', fullName],
                ['Email', email],
                ['Mobile', mobileNumber],
                ...(specialRequests.trim() ? [['Notes', specialRequests.trim()] as [string, string]] : []),
              ]}
            />
          </ReviewBlock>
        </div>
      )}

      {/* Footer actions */}
      <div className={`mt-6 flex items-center justify-between gap-3 border-t border-stone-100 pt-5 ${isModal ? 'sticky bottom-0 -mx-5 -mb-5 bg-white px-5 pb-5 sm:-mx-6 sm:px-6' : ''}`}>
        {step > 1 ? (
          <button type="button" className="btn btn-ghost" onClick={() => { setError(''); setStep(step - 1); }}>
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        ) : (
          <span className="hidden text-sm text-stone-500 sm:block">
            {length && !datesInvalid ? `${length} · ${guests} guest${guests === 1 ? '' : 's'}` : ''}
          </span>
        )}

        {step < 3 ? (
          <button
            type="button"
            className="btn btn-primary ml-auto min-w-[140px]"
            onClick={goNext}
            disabled={step === 1 && (datesInvalid || selectionBlocked || checking)}
          >
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" className="btn btn-primary ml-auto min-w-[160px]" onClick={confirmBooking} disabled={submitting}>
            {submitting ? (
              <>
                <Spinner /> Booking…
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" /> Confirm booking
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function DateTimeBox({
  label,
  date,
  time,
  minDate,
  onDate,
  onTime,
  timeOptions,
  invalid,
}: {
  label: string;
  date: string;
  time: string;
  minDate: string;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
  timeOptions: { value: string; label: string }[];
  invalid?: boolean;
}) {
  const id = label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className={`rounded-2xl border p-4 transition-colors ${invalid ? 'border-rose-300 bg-rose-50/40' : 'border-stone-200'}`}>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</span>
        <span className="text-xs text-stone-500">{friendlyDate(date)}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input
          id={`${id}-date`}
          type="date"
          aria-label={`${label} date`}
          className="input"
          min={minDate}
          value={date}
          onChange={(e) => e.target.value && onDate(e.target.value)}
        />
        <select id={`${id}-time`} aria-label={`${label} time`} className="input w-[118px] pr-2" value={time} onChange={(e) => onTime(e.target.value)}>
          {timeOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {formatTime12H(o.value)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function RoomOptionCard({
  selected,
  available,
  onSelect,
  icon: Icon,
  title,
  subtitle,
  meta,
}: {
  selected: boolean;
  available: boolean;
  onSelect: () => void;
  icon: React.ElementType;
  title: string;
  subtitle: string;
  meta: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={!available}
      onClick={onSelect}
      className={`group relative flex items-start gap-3 rounded-2xl border p-4 text-left transition-all
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
        ${selected ? 'border-brand-600 bg-brand-50/60 ring-1 ring-brand-600' : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50'}
        ${!available ? 'cursor-not-allowed opacity-55 hover:bg-transparent' : ''}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${selected ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-500'}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold text-stone-900">{title}</span>
          <span className={`text-[11px] font-semibold ${available ? 'text-emerald-700' : 'text-rose-600'}`}>
            {available ? 'Available' : 'Taken'}
          </span>
        </span>
        <span className="mt-0.5 block text-xs text-stone-500">{subtitle}</span>
        <span className="mt-1 block text-[11px] text-stone-400">{meta}</span>
      </span>
    </button>
  );
}

function ReviewBlock({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-stone-200 p-4">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        <button type="button" className="text-sm font-medium text-brand-700 hover:underline" onClick={onEdit}>
          Edit
        </button>
      </div>
      {children}
    </div>
  );
}

function SummaryList({ items }: { items: [string, string][] }) {
  return (
    <dl className="divide-y divide-stone-100">
      {items.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-4 py-2 text-sm">
          <dt className="shrink-0 text-stone-500">{k}</dt>
          <dd className="text-right font-medium text-stone-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default BookingWizard;
