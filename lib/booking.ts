import {
  collection,
  doc,
  getDoc,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { nightsOf, daysBetween, timeNowIST, todayIST, addDays } from './dates';
import { addMinutes, BUFFER_MINUTES, busyNights, checkSlot, fullDays, rangeOf, slotTakenMessage, type TimeRange } from './slots';
import { autoRoomsOf, holdKey, planReallocation, validateChoice, type AllocationChoice } from './allocation';
import { mergeSettings, PURPOSES, ROOM_IDS, type Booking, type Hold, type RoomId, type SiteSettings, type GuestResponse } from './types';

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export function subscribeSettings(cb: (s: SiteSettings) => void, onError?: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    doc(db(), 'settings', 'public'),
    (snap) => cb(mergeSettings(snap.exists() ? (snap.data() as Partial<SiteSettings>) : null)),
    (e) => onError?.(e)
  );
}

/* ------------------------------------------------------------------ */
/* Availability                                                        */
/* ------------------------------------------------------------------ */

export type TakenMap = Map<string, Set<RoomId>>;

/** Holds that can still affect a stay starting at `start` (buffer included). */
const holdsFrom = (start: string) => query(collection(db(), 'holds'), where('end', '>', addMinutes(start, -BUFFER_MINUTES)));

/** Live view of every hold between two dates. `taken` lists the days with no free time left. */
export function subscribeHolds(from: string, to: string, cb: (taken: TakenMap, holds: Hold[]) => void, onError?: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    holdsFrom(`${from}T00:00`),
    (snap) => {
      const holds = snap.docs.map((d) => d.data() as Hold).filter((h) => h.start < `${addDays(to, 1)}T00:00`);
      cb(fullDays(holds), holds);
    },
    (e) => onError?.(e)
  );
}

export function roomsNeeded(guests: number, s: SiteSettings): 1 | 2 {
  return guests > s.oneRoomMaxGuests ? 2 : 1;
}

export function freeRoomsOn(date: string, taken: TakenMap): RoomId[] {
  const t = taken.get(date);
  return ROOM_IDS.filter((r) => !t?.has(r));
}

/** Room sets that suit a request: the chosen bedroom, either bedroom, or the whole flat. */
export function roomOptions(guests: number, choice: RoomId | null, s: SiteSettings): RoomId[][] {
  if (roomsNeeded(guests, s) === 2) return [[...ROOM_IDS]];
  return choice ? [[choice]] : ROOM_IDS.map((r) => [r]);
}

/** Picks the room(s) for a stay automatically, or null if nothing fits. */
export function planRooms(guests: number, nights: string[], taken: TakenMap, s: SiteSettings): RoomId[] | null {
  const freeAll = (r: RoomId) => nights.every((n) => !taken.get(n)?.has(r));
  if (roomsNeeded(guests, s) === 2) return freeAll('room1') && freeAll('room2') ? ['room1', 'room2'] : null;
  if (freeAll('room1')) return ['room1'];
  if (freeAll('room2')) return ['room2'];
  return null;
}

export function roomsLabel(rooms: RoomId[], s: SiteSettings): string {
  if (rooms.length >= 2) return 'Whole flat (both bedrooms)';
  return s.roomNames[rooms[0]] || rooms[0];
}

/* ------------------------------------------------------------------ */
/* Guest: request a stay                                               */
/* ------------------------------------------------------------------ */

export interface RequestInput {
  guestName: string;
  purpose: string;
  mobile: string;
  email: string;
  guests: number;
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
  note: string;
}

export type FieldErrors = Partial<Record<keyof RequestInput, string>>;

export function normaliseMobile(v: string): string {
  return v.replace(/[\s\-().]/g, '');
}

export function validateRequest(f: RequestInput, s: SiteSettings): FieldErrors {
  const e: FieldErrors = {};
  const today = todayIST();
  if (f.guestName.trim().length < 2) e.guestName = 'Please enter your full name.';
  if (!PURPOSES.includes(f.purpose)) e.purpose = 'Choose the purpose of your visit.';
  const m = normaliseMobile(f.mobile);
  if (!/^(\+91)?[6-9]\d{9}$/.test(m) && !/^\+\d{8,15}$/.test(m)) e.mobile = 'Enter a 10-digit mobile number.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Enter a valid email, or leave it empty.';
  if (!f.guests || f.guests < 1) e.guests = 'At least 1 guest.';
  else if (f.guests > s.maxGuests) e.guests = `The flat sleeps up to ${s.maxGuests} people.`;
  if (!f.checkInDate) e.checkInDate = 'Choose your check-in date.';
  else if (f.checkInDate < today) e.checkInDate = 'Check-in can’t be in the past.';
  else if (daysBetween(today, f.checkInDate) > s.bookingWindowDays) e.checkInDate = `You can book up to ${s.bookingWindowDays} days ahead.`;
  if (!f.checkOutDate) e.checkOutDate = 'Choose your check-out date.';
  else if (f.checkInDate && f.checkOutDate < f.checkInDate) e.checkOutDate = 'Check-out must be after check-in.';
  else if (f.checkInDate && f.checkOutDate === f.checkInDate && f.checkOutTime <= f.checkInTime) e.checkOutTime = 'Check-out time must be after check-in time.';
  else if (f.checkInDate && daysBetween(f.checkInDate, f.checkOutDate) > s.maxNights) e.checkOutDate = `Stays are limited to ${s.maxNights} nights.`;
  if (f.checkInDate === today && f.checkInTime && f.checkInTime < timeNowIST()) e.checkInTime = 'This time has already passed.';
  if (!f.checkInTime) e.checkInTime = 'Choose a time.';
  if (!f.checkOutTime) e.checkOutTime = 'Choose a time.';
  return e;
}

function randomToken(bytes = 24): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export class DatesTakenError extends Error {
  constructor() {
    super('Sorry — someone has just requested some of these dates. Please pick other dates.');
  }
}

/** The exact times clash with another booking; the message says when the room is next free. */
export class SlotTakenError extends DatesTakenError {
  constructor(message: string) {
    super();
    this.message = message;
  }
}

/**
 * Reads the rooms' lock documents, then all current holds. The locks are read
 * FIRST: if another booking claims one of these rooms before this transaction
 * commits, its lock has changed, so Firestore discards this attempt and runs it
 * again with the new hold visible. That is what prevents double bookings.
 */
async function lockAndReadHolds(tx: Transaction, rooms: RoomId[], range: TimeRange): Promise<Hold[]> {
  await Promise.all(rooms.map((r) => tx.get(doc(db(), 'locks', r))));
  const snap = await getDocsFromServer(holdsFrom(range.start));
  return snap.docs.map((d) => d.data() as Hold);
}

/** Holds a room for a booking. Always call lockAndReadHolds first in the same transaction. */
function writeHold(tx: Transaction, bookingId: string, room: RoomId, range: TimeRange) {
  tx.set(doc(db(), 'holds', `${room}_${bookingId}`), { bookingId, room, start: range.start, end: range.end });
  tx.set(doc(db(), 'locks', room), { bookingId, at: serverTimestamp() });
}

/**
 * Creates a pending request and holds its rooms in ONE transaction, after
 * checking the exact times (plus cleaning buffer) against every other booking.
 */
export async function createBookingRequest(f: RequestInput, rooms: RoomId[]): Promise<{ id: string; ref: string }> {
  const ref = doc(collection(db(), 'bookings'));
  const nights = nightsOf(f.checkInDate, f.checkOutDate);
  const code = ref.id.slice(0, 6).toUpperCase();
  const range = rangeOf(f);
  const token = randomToken();
  await runTransaction(db(), async (tx) => {
    const slot = checkSlot(range, [rooms], await lockAndReadHolds(tx, rooms, range));
    if (!slot.rooms) throw new SlotTakenError(slotTakenMessage(slot.next));
    for (const room of rooms) writeHold(tx, ref.id, room, range);
    tx.set(ref, {
      ref: code,
      guestName: f.guestName.trim(),
      purpose: f.purpose,
      mobile: normaliseMobile(f.mobile),
      email: f.email.trim().toLowerCase(),
      guests: Number(f.guests),
      checkInDate: f.checkInDate,
      checkInTime: f.checkInTime,
      checkOutDate: f.checkOutDate,
      checkOutTime: f.checkOutTime,
      nights,
      rooms,
      note: f.note.trim().slice(0, 500),
      status: 'pending',
      token,
      guestResponse: null,
      createdAt: serverTimestamp(),
    });
  });
  return { id: ref.id, ref: code };
}

/* ------------------------------------------------------------------ */
/* Guest: answer a reminder ("I'm coming" / "I can't come")            */
/* ------------------------------------------------------------------ */

export async function guestRespond(bookingId: string, token: string, answer: GuestResponse): Promise<void> {
  const bRef = doc(db(), 'bookings', bookingId);
  const batch = writeBatch(db());
  const update: Record<string, unknown> = { guestResponse: answer, respondedAt: serverTimestamp(), proof: token };
  if (answer === 'cant_come') {
    update.status = 'cancelled';
    update.cancelledBy = 'guest';
    update.cancelledAt = serverTimestamp();
    // Free the dates straight away so other guests can book them.
    // Looked up by exact id: only admins may list holds.
    const holds = await Promise.all(ROOM_IDS.map((room) => getDoc(doc(db(), 'holds', `${room}_${bookingId}`))));
    holds.forEach((h) => h.exists() && batch.delete(h.ref));
  }
  batch.update(bRef, update);
  await batch.commit();
}

/* ------------------------------------------------------------------ */
/* Admin: review requests                                              */
/* ------------------------------------------------------------------ */

export function subscribeBookings(cb: (rows: Booking[]) => void, onError?: (e: Error) => void): Unsubscribe {
  const q = query(collection(db(), 'bookings'), orderBy('createdAt', 'desc'), limit(500));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))),
    (e) => onError?.(e)
  );
}

export class AlreadyHandledError extends Error {}

type Actor = { uid: string; name: string };

function holdRefs(b: Pick<Booking, 'id' | 'rooms'>) {
  return b.rooms.map((room) => ({ room, ref: doc(db(), 'holds', `${room}_${b.id}`) }));
}

function handledMessage(b: Booking): string {
  const who = b.decidedBy?.name ? ` by ${b.decidedBy.name}` : '';
  return `This request was already ${b.status}${who}.`;
}

/**
 * Approve inside a transaction: only succeeds while the request is still
 * pending, so when two admins click at once exactly one wins and the other
 * sees who handled it.
 */
export async function approveBooking(id: string, actor: Actor): Promise<void> {
  const bRef = doc(db(), 'bookings', id);
  await runTransaction(db(), async (tx) => {
    const snap = await tx.get(bRef);
    if (!snap.exists()) throw new AlreadyHandledError('This request no longer exists.');
    const b = { id, ...(snap.data() as Omit<Booking, 'id'>) };
    if (b.status !== 'pending') throw new AlreadyHandledError(handledMessage(b));
    const range = rangeOf(b);
    const holds = b.rooms.length ? await lockAndReadHolds(tx, b.rooms, range) : [];
    if (b.rooms.length && !checkSlot(range, [b.rooms], holds.filter((h) => h.bookingId !== id)).rooms) {
      throw new AlreadyHandledError('These times overlap another booking. Reject this request or ask the guest for other times.');
    }
    for (const room of b.rooms) if (!holds.some((h) => h.bookingId === id && h.room === room)) writeHold(tx, id, room, range);
    tx.update(bRef, { status: 'approved', decidedBy: actor, decidedAt: serverTimestamp() });
  });
}

export async function rejectBooking(id: string, actor: Actor, reason: string): Promise<void> {
  await closeBooking(id, 'pending', { status: 'rejected', rejectReason: reason.trim(), decidedBy: actor, decidedAt: serverTimestamp() });
}

export async function cancelBookingAsAdmin(id: string, actor: Actor, reason: string): Promise<void> {
  await closeBooking(id, 'approved', {
    status: 'cancelled',
    cancelledBy: 'admin',
    cancelReason: reason.trim(),
    cancelledAt: serverTimestamp(),
    decidedBy: actor,
  });
}

/* ------------------------------------------------------------------ */
/* Admin: override the automatic room allocation                       */
/* ------------------------------------------------------------------ */

export class RoomConflictError extends Error {}

export { autoRoomsOf } from './allocation';

/**
 * Re-allocates a pending or approved booking in ONE transaction: holds for
 * newly added room-nights are created, holds no longer needed are released.
 * If any new room-night already belongs to another booking the whole change is
 * refused, so an override can never cause a double booking.
 * mode 'auto' restores the automatic (devotee-count) allocation.
 */
export async function reallocateBooking(id: string, choice: AllocationChoice, actor: Actor, roomNames: Record<RoomId, string>): Promise<void> {
  const invalid = validateChoice(choice);
  if (invalid) throw new RoomConflictError(invalid);
  const bRef = doc(db(), 'bookings', id);

  await runTransaction(db(), async (tx) => {
    const snap = await tx.get(bRef);
    if (!snap.exists()) throw new AlreadyHandledError('This booking no longer exists.');
    const b = { id, ...(snap.data() as Omit<Booking, 'id'>) };
    if (b.status !== 'pending' && b.status !== 'approved') throw new AlreadyHandledError(`This booking is ${b.status} and can’t be re-allocated.`);

    // Read both rooms inside the transaction and note who holds each night.
    const range = rangeOf(b);
    const holds = await lockAndReadHolds(tx, ROOM_IDS, range);
    const holder = new Map<string, string>();
    for (const room of ROOM_IDS) {
      if (holds.some((h) => h.bookingId === id && h.room === room)) b.nights.forEach((d) => holder.set(holdKey(room, d), id));
      else busyNights(b, room, holds).forEach((d) => holder.set(holdKey(room, d), 'another booking'));
    }

    const plan = planReallocation(b, choice, (k) => holder.get(k));
    if (plan.error) throw new RoomConflictError(plan.error);
    if (plan.conflicts.length) {
      throw new RoomConflictError(`Already booked by someone else: ${plan.conflicts.map((c) => `${roomNames[c.room] || c.room} on ${c.date}`).join(', ')}.`);
    }

    for (const room of Array.from(new Set(plan.create.map((h) => h.room)))) writeHold(tx, id, room, range);
    for (const room of Array.from(new Set(plan.release.map((h) => h.room)))) tx.delete(doc(db(), 'holds', `${room}_${id}`));
    tx.update(bRef, {
      rooms: plan.target,
      autoRooms: autoRoomsOf(b),
      allocation:
        choice.mode === 'auto'
          ? null
          : { mode: choice.mode, label: choice.mode === 'custom' ? (choice.label || '').trim() : null, by: actor, at: serverTimestamp() },
    });
  });
}

async function closeBooking(id: string, mustBe: Booking['status'], update: Record<string, unknown>) {
  const bRef = doc(db(), 'bookings', id);
  await runTransaction(db(), async (tx) => {
    const snap = await tx.get(bRef);
    if (!snap.exists()) throw new AlreadyHandledError('This request no longer exists.');
    const b = { id, ...(snap.data() as Omit<Booking, 'id'>) };
    if (b.status !== mustBe) throw new AlreadyHandledError(handledMessage(b));
    const refs = holdRefs(b);
    const snaps = await Promise.all(refs.map((h) => tx.get(h.ref)));
    snaps.forEach((s, i) => {
      if (s.exists() && (s.data() as Hold).bookingId === id) tx.delete(refs[i].ref);
    });
    tx.update(bRef, update);
  });
}

/** Window the guest calendar loads: today → booking window. */
export function availabilityWindow(s: SiteSettings): { from: string; to: string } {
  const from = todayIST();
  return { from, to: addDays(from, s.bookingWindowDays + s.maxNights) };
}
