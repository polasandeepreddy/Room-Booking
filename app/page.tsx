'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  BedDouble,
  BellRing,
  CalendarDays,
  Car,
  CheckCircle2,
  Clock,
  CookingPot,
  Droplets,
  Flame,
  LayoutDashboard,
  LogOut,
  MailCheck,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
  Wind,
  Zap,
} from 'lucide-react';
import { TempleScene, Toran } from '@/components/TempleBanner';
import { Alert, Field, Spinner, TempleMark } from '@/components/ui';
import { DateRangePicker } from '@/components/DateRangePicker';
import { DonationCard } from '@/components/DonationCard';
import { InstallButton } from '@/components/Pwa';
import { AdminGate } from '@/components/admin/AdminGate';
import { adminSignOut } from '@/lib/admin';
import { firebaseConfigured } from '@/lib/firebase';
import { addDays, daysBetween, fmtDate, fmtTime, nightsOf, timeNowIST, todayIST } from '@/lib/dates';
import { checkSlot, rangeOf, slotTakenMessage } from '@/lib/slots';
import {
  availabilityWindow,
  createBookingRequest,
  DatesTakenError,
  freeRoomsOn,
  planRooms,
  roomOptions,
  roomsLabel,
  roomsNeeded,
  subscribeHolds,
  subscribeSettings,
  validateRequest,
  type FieldErrors,
  type RequestInput,
  type TakenMap,
} from '@/lib/booking';
import { DEFAULT_SETTINGS, PURPOSES, ROOM_IDS, type Hold, type RoomId, type SiteSettings } from '@/lib/types';

const EMPTY: RequestInput = {
  guestName: '',
  purpose: '',
  mobile: '',
  email: '',
  guests: 2,
  checkInDate: '',
  checkInTime: DEFAULT_SETTINGS.defaultCheckInTime,
  checkOutDate: '',
  checkOutTime: DEFAULT_SETTINGS.defaultCheckOutTime,
  note: '',
};

type Sent = { ref: string; rooms: RoomId[]; form: RequestInput };

/** Admins enter every booking themselves, so this page needs an admin login. */
export default function BookingPage() {
  return <AdminGate>{() => <BookingForm />}</AdminGate>;
}

function BookingForm() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [taken, setTaken] = useState<TakenMap>(new Map());
  const [holds, setHolds] = useState<Hold[]>([]);
  const [roomChoice, setRoomChoice] = useState<RoomId | null>(null); // null = any free bedroom
  const [loadError, setLoadError] = useState('');
  const [slow, setSlow] = useState(false);
  const [form, setForm] = useState<RequestInput>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState<Sent | null>(null);
  const timesTouched = useRef(false);
  const bookRef = useRef<HTMLDivElement>(null);

  const s = settings || DEFAULT_SETTINGS;
  // Without Firebase (local preview) the page still renders fully with defaults.
  const ready = !!settings || !firebaseConfigured;

  // Firestore retries silently when it can't connect, so tell the guest after a while.
  useEffect(() => {
    if (ready) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(t);
  }, [ready]);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return subscribeSettings(setSettings, (e) => setLoadError(e.message));
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !settings) return;
    const { from, to } = availabilityWindow(settings);
    return subscribeHolds(from, to, (t, h) => { setTaken(t); setHolds(h); }, (e) => setLoadError(e.message));
  }, [settings]);

  useEffect(() => {
    if (settings && !timesTouched.current) {
      setForm((f) => ({ ...f, checkInTime: settings.defaultCheckInTime, checkOutTime: settings.defaultCheckOutTime }));
    }
  }, [settings]);

  const set = <K extends keyof RequestInput>(k: K, v: RequestInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const today = todayIST();
  const lastDay = addDays(today, s.bookingWindowDays);
  const needed = roomsNeeded(form.guests, s);

  const canStart = (d: string) => d >= today && d <= lastDay && freeRoomsOn(d, taken).length >= needed;
  const canEnd = (start: string, d: string) =>
    d >= start && daysBetween(start, d) <= s.maxNights && planRooms(form.guests, nightsOf(start, d), taken, s) !== null;

  const plan = useMemo(() => {
    if (!form.checkInDate || !form.checkOutDate) return null;
    return planRooms(form.guests, nightsOf(form.checkInDate, form.checkOutDate), taken, s);
  }, [form.checkInDate, form.checkOutDate, form.guests, taken, s]);

  // Exact check-in/check-out times (plus cleaning buffer) against every other booking.
  const slot = useMemo(() => {
    if (!form.checkInDate || !form.checkOutDate || !form.checkInTime || !form.checkOutTime) return null;
    const range = rangeOf(form);
    if (range.end <= range.start || range.start < `${todayIST()}T${timeNowIST()}`) return null; // validateRequest explains these
    return checkSlot(range, roomOptions(form.guests, roomChoice, s), holds);
  }, [form, roomChoice, holds, s]);

  // If the group size or live availability changes, drop dates that no longer fit.
  useEffect(() => {
    if (sent || submitting) return;
    if (form.checkInDate && form.checkOutDate && !plan) {
      setForm((f) => ({ ...f, checkOutDate: '', checkInDate: canStart(f.checkInDate) ? f.checkInDate : '' }));
      setNotice(`Those dates aren’t available for ${form.guests} guest${form.guests > 1 ? 's' : ''} any more. Please choose again.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  const scrollToBook = () => bookRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const errs = validateRequest(form, s);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!plan || !slot) return setSubmitError('These dates are no longer available. Please choose other dates.');
    if (!slot.rooms) return setSubmitError(slotTakenMessage(slot.next));
    setSubmitting(true);
    try {
      const res = await createBookingRequest(form, slot.rooms);
      setSent({ ref: res.ref, rooms: slot.rooms, form });
      setTimeout(scrollToBook, 50);
    } catch (err: any) {
      setSubmitError(err instanceof DatesTakenError ? err.message : `Couldn’t send your request: ${err?.message || 'please try again.'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const nights = form.checkInDate && form.checkOutDate ? daysBetween(form.checkInDate, form.checkOutDate) : 0;
  const gallery = s.photos;

  return (
    <div className="min-h-screen bg-sand-50">
      {/* ------------------------------------------------ Hero */}
      <section className="relative isolate overflow-hidden bg-brand-950 text-white">
        <TempleScene />

        <p className="bg-brand-950/70 px-5 pb-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-sun-300">॥ Om Namo Venkatesaya ॥</p>
        <header className="border-y border-sun-400/50 bg-brand-800/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-2.5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-950 ring-2 ring-sun-400">
                <TempleMark className="h-8 w-8 text-sun-300" doorClass="fill-brand-950" />
              </span>
              <span className="font-display text-xl font-semibold leading-tight">{s.propertyName}</span>
            </div>
            <nav aria-label="Page sections" className="ml-auto mr-3 hidden items-center gap-6 text-sm font-medium text-white/85 md:flex">
              <a href="#photos" className="hover:text-sun-300">Photos</a>
              <a href="#comforts" className="hover:text-sun-300">Comforts</a>
              <a href="#how" className="hover:text-sun-300">How it works</a>
              <a href="#house-rules" className="hover:text-sun-300">House rules</a>
            </nav>
            <div className="flex shrink-0 items-center gap-2 [&_.btn-secondary]:border-sun-400/50 [&_.btn-secondary]:bg-white/10 [&_.btn-secondary]:text-white">
              <div className="hidden sm:block">
                <InstallButton />
              </div>
              <Link href="/admin/" className="btn btn-secondary btn-sm" aria-label="Dashboard" title="Dashboard">
                <LayoutDashboard className="h-4 w-4" /> <span className="hidden sm:inline">Dashboard</span>
              </Link>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => adminSignOut()}>
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          </div>
        </header>
        <Toran className="block" />

        <div className="mx-auto max-w-6xl px-5 pb-[460px] pt-8 md:pb-72 md:pt-16">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-sun-300">Welcome, devotees</p>
          <h1 className="mt-4 max-w-xl font-display text-[34px] font-semibold text-white leading-[1.1] sm:text-5xl lg:text-[56px]">{s.tagline}</h1>
          <p className="mt-4 max-w-lg text-base text-white/85 sm:text-lg">
            A clean, quiet two-bedroom home for families and friends visiting the Lord — offered with love and devotion.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <HeroChip icon={Sparkles}>Clean &amp; peaceful</HeroChip>
            <HeroChip icon={BedDouble}>2 bedrooms · up to {s.maxGuests} guests</HeroChip>
            <HeroChip icon={MapPin}>{s.address.split(',')[0]}</HeroChip>
          </div>
          <button type="button" onClick={scrollToBook} className="btn btn-lg mt-8 bg-sun-400 font-semibold text-brand-950 shadow-lg shadow-black/20 hover:bg-sun-300">
            Check available dates <ArrowDown className="h-5 w-5" />
          </button>
        </div>
      </section>

      {/* ------------------------------------------------ Content */}
      <main className="relative z-10 mx-auto -mt-28 grid max-w-6xl gap-8 px-4 pb-16 sm:-mt-32 lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-10">
        {/* Booking card (first on mobile, right column on desktop) */}
        <div ref={bookRef} className="scroll-mt-4 lg:order-2">
          <div className="lg:sticky lg:top-6">
            {!firebaseConfigured && (
              <div className="mb-3 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-soft ring-1 ring-amber-200">
                Preview mode — connect Firebase (SETUP.md) to take real bookings.
              </div>
            )}
            {(loadError || slow) && (
              <Alert tone="error" title="Couldn’t load availability" className="mb-3">
                Check your internet connection and refresh.
              </Alert>
            )}
            {sent ? (
              <SentPanel sent={sent} settings={s} onAgain={() => { setSent(null); setForm((f) => ({ ...EMPTY, checkInTime: f.checkInTime, checkOutTime: f.checkOutTime })); }} />
            ) : (
              <form onSubmit={submit} noValidate className="overflow-hidden rounded-[28px] bg-white shadow-[0_24px_60px_-20px_rgba(43,11,10,0.35)] ring-1 ring-stone-900/5">
                <div className="h-1.5 bg-gradient-to-r from-sun-400 via-sun-300 to-brand-500" />
                <div className="px-5 pb-2 pt-5 sm:px-7 sm:pt-6">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-600">Request your stay</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-stone-900">When are you coming?</h2>
                </div>

                <Step n={1} icon={CalendarDays} title="Choose your dates and time">
                  {notice && (
                    <Alert tone="info" className="mb-3" onClose={() => setNotice('')}>
                      {notice}
                    </Alert>
                  )}
                  <div id="f-checkInDate">
                    {ready ? (
                      <DateRangePicker
                        start={form.checkInDate}
                        end={form.checkOutDate}
                        minDate={today}
                        maxDate={lastDay}
                        canStart={canStart}
                        canEnd={canEnd}
                        onChange={(a, b) => {
                          setNotice('');
                          setForm((f) => ({ ...f, checkInDate: a, checkOutDate: b }));
                          setErrors((e) => ({ ...e, checkInDate: undefined, checkOutDate: undefined, checkOutTime: undefined }));
                        }}
                      />
                    ) : loadError || slow ? (
                      <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-2xl bg-stone-50 px-6 text-center text-sm text-stone-600 ring-1 ring-stone-200">
                        <p>The calendar couldn’t be loaded.</p>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
                          Try again
                        </button>
                      </div>
                    ) : (
                      <div className="skeleton h-72 rounded-2xl" />
                    )}
                  </div>
                  {(errors.checkInDate || errors.checkOutDate) && <p className="error-text">{errors.checkInDate || errors.checkOutDate}</p>}

                  <div className="mt-4 grid grid-cols-2 gap-3" id="f-checkOutDate">
                    <TimeBox label="Check-in" date={form.checkInDate} time={form.checkInTime} onTime={(v) => { timesTouched.current = true; set('checkInTime', v); }} error={errors.checkInTime} id="f-checkInTime" />
                    <TimeBox label="Check-out" date={form.checkOutDate} time={form.checkOutTime} onTime={(v) => { timesTouched.current = true; set('checkOutTime', v); }} error={errors.checkOutTime} id="f-checkOutTime" />
                  </div>
                  {slot && !slot.rooms && (
                    <Alert tone="error" className="mt-3">
                      {slotTakenMessage(slot.next)}
                    </Alert>
                  )}
                  {slot?.rooms && (
                    <p className="mt-3 flex animate-fade-in items-center gap-2 rounded-2xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-900">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
                      {nights === 0 ? 'Same-day visit' : `${nights} night${nights > 1 ? 's' : ''}`} · {roomsLabel(slot.rooms, s)} is available
                    </p>
                  )}
                </Step>

                <Step n={2} icon={Users} title="How many people?">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center rounded-2xl bg-stone-100 p-1">
                      <StepBtn onClick={() => set('guests', Math.max(1, form.guests - 1))} disabled={form.guests <= 1} label="Fewer guests">
                        <Minus className="h-5 w-5" />
                      </StepBtn>
                      <span id="f-guests" className="w-12 text-center font-display text-2xl font-semibold tabular-nums" aria-live="polite">
                        {form.guests}
                      </span>
                      <StepBtn onClick={() => set('guests', Math.min(s.maxGuests, form.guests + 1))} disabled={form.guests >= s.maxGuests} label="More guests">
                        <Plus className="h-5 w-5" />
                      </StepBtn>
                    </div>
                    {needed === 2 && (
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold text-stone-900">Whole flat</p>
                        <p className="text-stone-500">Both bedrooms for groups over {s.oneRoomMaxGuests}</p>
                      </div>
                    )}
                  </div>
                  {errors.guests && <p className="error-text">{errors.guests}</p>}
                  {needed === 1 && (
                    <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Which bedroom?">
                      {[null, ...ROOM_IDS].map((r) => (
                        <button
                          key={r ?? 'any'}
                          type="button"
                          aria-pressed={roomChoice === r}
                          onClick={() => setRoomChoice(r)}
                          className={`rounded-xl border-2 px-2 py-2.5 text-sm font-medium transition-colors ${roomChoice === r ? 'border-brand-600 bg-brand-50 text-brand-900' : 'border-stone-200 text-stone-600 hover:border-stone-300'}`}
                        >
                          {r ? s.roomNames[r] : 'Any bedroom'}
                        </button>
                      ))}
                    </div>
                  )}
                </Step>

                <Step n={3} icon={MailCheck} title="Your details" last>
                  <div className="grid gap-4">
                    <Field label="Full name" htmlFor="f-guestName" required error={errors.guestName}>
                      <input id="f-guestName" aria-required="true" className={`input h-12 ${errors.guestName ? 'input-invalid' : ''}`} value={form.guestName} onChange={(e) => set('guestName', e.target.value)} autoComplete="name" placeholder="As on your ID" />
                    </Field>
                    <Field label="Purpose" htmlFor="f-purpose" required error={errors.purpose}>
                      <select id="f-purpose" aria-required="true" className={`input h-12 ${errors.purpose ? 'input-invalid' : ''}`} value={form.purpose} onChange={(e) => set('purpose', e.target.value)}>
                        <option value="" disabled>
                          Select purpose of visit
                        </option>
                        {PURPOSES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                      <Field label="Mobile number" htmlFor="f-mobile" required error={errors.mobile}>
                        <input id="f-mobile" aria-required="true" type="tel" inputMode="tel" className={`input h-12 ${errors.mobile ? 'input-invalid' : ''}`} value={form.mobile} onChange={(e) => set('mobile', e.target.value)} autoComplete="tel" placeholder="98765 43210" />
                      </Field>
                      <Field label="Email" htmlFor="f-email" optional error={errors.email} hint="Without it, the guest gets no confirmation or reminders.">
                        <input id="f-email" type="email" inputMode="email" className={`input h-12 ${errors.email ? 'input-invalid' : ''}`} value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" placeholder="you@example.com" />
                      </Field>
                    </div>
                    <Field label="Message for the host" htmlFor="f-note" optional>
                      <textarea id="f-note" rows={2} className="input" value={form.note} onChange={(e) => set('note', e.target.value)} maxLength={500} placeholder="Darshan time, arriving by train, elderly parents…" />
                    </Field>
                  </div>

                  {submitError && (
                    <Alert tone="error" className="mt-4">
                      {submitError}
                    </Alert>
                  )}

                  <button type="submit" className="btn btn-primary btn-lg mt-5 h-14 w-full rounded-2xl text-base shadow-lg shadow-brand-900/20" disabled={submitting || !ready}>
                    {submitting ? <Spinner /> : <Send className="h-5 w-5" />}
                    {submitting ? 'Sending…' : 'Send booking request'}
                  </button>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-stone-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-brand-600" /> Your details are only seen by the hosts
                  </p>
                </Step>
              </form>
            )}
          </div>
        </div>

        {/* Story column */}
        <div className="space-y-12 lg:order-1 lg:pt-40">
          {/* Gallery */}
          {gallery.length > 0 && (
            <section id="photos" aria-label="Photos" className="scroll-mt-6">
              <SectionTitle eyebrow="The flat" title="Your home in Tirupati" />
              <div className="-mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
                {gallery.slice(0, 5).map((src, i) => (
                  <img key={src} src={src} alt={`The flat, photo ${i + 1}`} loading="lazy" className="aspect-[4/3] w-[80%] shrink-0 snap-center rounded-2xl border-4 border-white object-cover shadow-soft ring-1 ring-sun-400/60 sm:w-full sm:first:col-span-2 sm:first:aspect-[16/9]" />
                ))}
              </div>
            </section>
          )}

          {/* Amenities */}
          <section id="comforts" className="scroll-mt-6">
            <SectionTitle eyebrow="Inside the flat" title="Simple comforts, kept with care" />
            <ul className="mt-5 grid grid-cols-2 gap-3">
              {s.amenities.map((a) => {
                const Icon = amenityIcon(a);
                return (
                  <li key={a} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-soft ring-1 ring-stone-900/[0.03]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-sm font-medium leading-snug text-stone-800">{a}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* How it works */}
          <section id="how" className="scroll-mt-6">
            <SectionTitle eyebrow="How it works" title="Three simple steps" />
            <ol className="relative ml-4 mt-6 space-y-6 border-l-2 border-dashed border-brand-200 pl-8">
              {[
                { icon: Send, t: 'Send a request', d: 'Choose your dates. They are held for you while the hosts review it.' },
                { icon: ShieldCheck, t: 'Get approved', d: 'An admin approves your stay and you receive a confirmation email with the address.' },
                { icon: BellRing, t: 'Confirm you’re coming', d: 'From 4 days before, we email a reminder. One tap: “I’m coming” or “I can’t come”.' },
              ].map((x, i) => (
                <li key={x.t} className="relative">
                  <span className="absolute -left-[49px] flex h-8 w-8 items-center justify-center rounded-full bg-sun-400 font-display text-sm font-bold text-brand-950 ring-4 ring-sand-50">{i + 1}</span>
                  <p className="font-semibold text-stone-900">{x.t}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{x.d}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Good to know */}
          <section id="house-rules" className="scroll-mt-6 rounded-3xl bg-white p-6 shadow-soft ring-1 ring-sun-400/40">
            <SectionTitle eyebrow="Good to know" title="A few gentle requests" />
            <ul className="mt-4 space-y-3 text-sm text-stone-700">
              <li className="flex gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> Usual check-in {fmtTime(s.defaultCheckInTime)} · check-out {fmtTime(s.defaultCheckOutTime)}
              </li>
              {s.houseRules.map((r) => (
                <li key={r} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> {r}
                </li>
              ))}
            </ul>
            {(s.contactPhone || s.mapUrl) && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-stone-100 pt-5">
                {s.contactPhone && (
                  <>
                    <a href={`tel:${s.contactPhone}`} className="btn btn-secondary btn-sm">
                      <Phone className="h-4 w-4" /> Call host
                    </a>
                    <a href={`https://wa.me/${s.contactPhone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  </>
                )}
                {s.mapUrl && (
                  <a href={s.mapUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                    <MapPin className="h-4 w-4" /> Directions
                  </a>
                )}
              </div>
            )}
          </section>

          <DonationCard settings={s} />
        </div>
      </main>

      <footer className="border-t-4 border-sun-400 bg-brand-950 text-white/70">
        <Toran className="block" />
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg font-semibold text-white">{s.propertyName}</p>
            <p className="mt-1 text-white/50">{s.address}</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span>A humble service for devotees 🙏</span>
            <Link href="/admin/" className="text-white/40 underline-offset-2 hover:text-white hover:underline">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function amenityIcon(label: string): React.ElementType {
  const l = label.toLowerCase();
  if (l.includes('bed') || l.includes('linen') || l.includes('pillow')) return BedDouble;
  if (l.includes('wifi') || l.includes('wi-fi') || l.includes('internet')) return Wifi;
  if (l.includes('hot') || l.includes('geyser')) return Flame;
  if (l.includes('water')) return Droplets;
  if (l.includes('kitchen') || l.includes('cook')) return CookingPot;
  if (/\bac\b|fan|cool/.test(l)) return Wind;
  if (l.includes('power') || l.includes('inverter')) return Zap;
  if (l.includes('park')) return Car;
  return Sparkles;
}

function HeroChip({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 ring-1 ring-white/15 backdrop-blur">
      <Icon className="h-3.5 w-3.5 text-sun-300" /> {children}
    </span>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-600">{eyebrow}</p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-stone-900 sm:text-[28px]">{title}</h2>
      <span className="mt-2 flex items-center gap-2 text-sun-500" aria-hidden="true">
        <span className="h-px w-10 bg-sun-400" />
        <TempleMark className="h-5 w-5" doorClass="fill-sand-50" />
        <span className="h-px w-10 bg-sun-400" />
      </span>
    </div>
  );
}

function Step({ n, icon: Icon, title, children, last }: { n: number; icon: React.ElementType; title: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`px-5 py-5 sm:px-7 ${last ? 'pb-6' : 'border-b border-stone-100'}`}>
      <h3 className="mb-3.5 flex items-center gap-2.5 text-[15px] font-semibold text-stone-900">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{n}</span>
        {title}
        <Icon className="ml-auto h-5 w-5 text-stone-300" />
      </h3>
      {children}
    </div>
  );
}

function StepBtn({ onClick, disabled, label, children }: { onClick: () => void; disabled: boolean; label: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-stone-800 shadow-sm transition active:scale-95 disabled:opacity-30">
      {children}
    </button>
  );
}

function TimeBox({ label, date, time, onTime, error, id }: { label: string; date: string; time: string; onTime: (v: string) => void; error?: string; id: string }) {
  return (
    <div className={`min-w-0 rounded-2xl p-3 ring-1 ${error ? 'bg-rose-50/50 ring-rose-300' : date ? 'bg-brand-50/50 ring-brand-200' : 'bg-stone-50 ring-stone-200'}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">{label}</p>
      <p className={`mt-0.5 text-sm font-semibold ${date ? 'text-stone-900' : 'text-stone-400'}`}>{date ? `${fmtDate(date)}${time ? `, ${fmtTime(time)}` : ''}` : 'Tap a date'}</p>
      <label htmlFor={id} className="sr-only">
        {label} time
      </label>
      <input id={id} type="time" className="input mt-2 h-10 bg-white py-1.5" value={time} onChange={(e) => onTime(e.target.value)} />
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

function SentPanel({ sent, settings, onAgain }: { sent: Sent; settings: SiteSettings; onAgain: () => void }) {
  const f = sent.form;
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[28px] bg-white text-center shadow-[0_24px_60px_-20px_rgba(43,11,10,0.35)] ring-1 ring-stone-900/5">
        <div className="h-1.5 bg-gradient-to-r from-sun-400 via-sun-300 to-brand-500" />
        <div className="p-6 sm:p-8">
          <span className="mx-auto flex h-16 w-16 animate-slide-up items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
            <CheckCircle2 className="h-9 w-9" />
          </span>
          <h2 className="mt-5 font-display text-3xl font-semibold">Request sent 🙏</h2>
          <p className="mt-2 text-sm text-stone-500">
            {f.email.trim() ? (
              <>Your dates are held. We’ll email <strong className="text-stone-800">{f.email}</strong> as soon as an admin approves.</>
            ) : (
              <>The dates are held. No email was given, so please tell the guest yourself once it’s approved.</>
            )}
          </p>
          <div className="mx-auto mt-5 inline-flex flex-col rounded-2xl bg-stone-50 px-6 py-3 ring-1 ring-stone-200">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-stone-400">Request number</span>
            <span className="font-mono text-xl font-bold tracking-[0.2em] text-stone-900">{sent.ref}</span>
          </div>
          <dl className="mt-5 divide-y divide-stone-100 rounded-2xl text-left text-sm ring-1 ring-stone-200">
            <Row k="Check-in" v={`${fmtDate(f.checkInDate)}, ${fmtTime(f.checkInTime)}`} />
            <Row k="Check-out" v={`${fmtDate(f.checkOutDate)}, ${fmtTime(f.checkOutTime)}`} />
            <Row k="Guests" v={String(f.guests)} />
            <Row k="Purpose" v={f.purpose} />
            <Row k="Room" v={roomsLabel(sent.rooms, settings)} />
          </dl>
          {f.email.trim() && <p className="mt-4 text-xs text-stone-500">No email within a day? Check spam, or contact the host{settings.contactPhone ? ` on ${settings.contactPhone}` : ''}.</p>}
          <button type="button" onClick={onAgain} className="btn btn-ghost btn-sm mt-2">
            Make another request
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 px-4 py-3">
      <dt className="text-stone-500">{k}</dt>
      <dd className="text-right font-medium text-stone-900">{v}</dd>
    </div>
  );
}
