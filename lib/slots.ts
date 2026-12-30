/**
 * Time-based room availability (no Firebase imports, so it is unit-tested in
 * notifier/src/slots.test.ts and reused by lib/booking.ts and the guest page).
 *
 * A moment is a "YYYY-MM-DDTHH:mm" string in India time. These sort correctly
 * as plain text, so they can be compared with < and > and queried in Firestore.
 */
import { addDays, fmtTime } from './dates';
import { ROOM_IDS, type Hold, type RoomId } from './types';

/** Time kept free after every check-out for cleaning and preparation. */
export const BUFFER_MINUTES = 60;

export const SLOT_TAKEN = 'This slot is already booked.';

export interface TimeRange {
  start: string;
  end: string;
}

type Stay = { checkInDate: string; checkInTime: string; checkOutDate: string; checkOutTime: string };

export function rangeOf(b: Stay): TimeRange {
  return { start: `${b.checkInDate}T${b.checkInTime}`, end: `${b.checkOutDate}T${b.checkOutTime}` };
}

export function addMinutes(at: string, n: number): string {
  return new Date(Date.parse(`${at}:00Z`) + n * 60000).toISOString().slice(0, 16);
}

/** When the room is ready again after a stay that ends at `end`. */
export const readyAt = (end: string) => addMinutes(end, BUFFER_MINUTES);

/** Two stays clash if either one starts before the other has ended and been cleaned up. */
export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.start < readyAt(b.end) && readyAt(a.end) > b.start;
}

const clashes = (range: TimeRange, rooms: RoomId[], holds: Hold[]) => holds.filter((h) => rooms.includes(h.room) && overlaps(range, h));

export interface NextFree {
  /** Check-out of the booking just before the free time. */
  checkOut: string;
  /** Earliest check-in at which a stay of the same length fits. */
  from: string;
}

/** Earliest later check-in at which the whole stay fits in ALL the given rooms. */
export function nextFree(range: TimeRange, rooms: RoomId[], holds: Hold[]): NextFree | null {
  const minutes = (Date.parse(`${range.end}:00Z`) - Date.parse(`${range.start}:00Z`)) / 60000;
  const ends = holds
    .filter((h) => rooms.includes(h.room))
    .map((h) => h.end)
    .sort();
  for (const checkOut of ends) {
    const from = readyAt(checkOut);
    if (from > range.start && !clashes({ start: from, end: addMinutes(from, minutes) }, rooms, holds).length) return { checkOut, from };
  }
  return null;
}

export type SlotResult = { rooms: RoomId[]; next?: undefined } | { rooms: null; next: NextFree | null };

/**
 * Checks each acceptable set of rooms in order and returns the first that is
 * free for the exact times, otherwise the soonest time any of them is free.
 */
export function checkSlot(range: TimeRange, options: RoomId[][], holds: Hold[]): SlotResult {
  for (const rooms of options) if (!clashes(range, rooms, holds).length) return { rooms };
  const next = options
    .map((rooms) => nextFree(range, rooms, holds))
    .filter((n): n is NextFree => !!n)
    .sort((a, b) => a.from.localeCompare(b.from))[0];
  return { rooms: null, next: next ?? null };
}

function longDate(at: string): string {
  return new Date(`${at}:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/** Guest-facing text. Shows times only, never who the other guest is. */
export function slotTakenMessage(next: NextFree | null): string {
  if (!next) return SLOT_TAKEN;
  const sameDay = next.checkOut.slice(0, 10) === next.from.slice(0, 10);
  const from = `${sameDay ? '' : `${longDate(next.from)} at `}${fmtTime(next.from.slice(11))}`;
  return `${SLOT_TAKEN} The other guest checks out on ${longDate(next.checkOut)} at ${fmtTime(next.checkOut.slice(11))}. You can check in from ${from}.`;
}

/** Days on which a room has no free time at all — these are struck out on the calendar. */
export function fullDays(holds: Hold[]): Map<string, Set<RoomId>> {
  const out = new Map<string, Set<RoomId>>();
  for (const room of ROOM_IDS) {
    let free = ''; // the room is busy without a gap from `since` until `free`
    let since = '';
    const flush = () => {
      if (!free) return;
      let d = since.slice(11) === '00:00' ? since.slice(0, 10) : addDays(since.slice(0, 10), 1);
      for (; `${addDays(d, 1)}T00:00` <= free; d = addDays(d, 1)) {
        if (!out.has(d)) out.set(d, new Set());
        out.get(d)!.add(room);
      }
    };
    for (const h of holds.filter((x) => x.room === room).sort((a, b) => a.start.localeCompare(b.start))) {
      if (h.start > free) {
        flush();
        since = h.start;
        free = readyAt(h.end);
      } else if (readyAt(h.end) > free) free = readyAt(h.end);
    }
    flush();
  }
  return out;
}

/** Nights of a stay on which `room` clashes with another booking (for admins). */
export function busyNights(b: Stay & { id: string; nights: string[] }, room: RoomId, holds: Hold[]): string[] {
  const others = clashes(rangeOf(b), [room], holds).filter((h) => h.bookingId !== b.id);
  if (!others.length) return [];
  const hit = b.nights.filter((d) => others.some((h) => h.start < `${addDays(d, 1)}T00:00` && readyAt(h.end) > `${d}T00:00`));
  return hit.length ? hit : b.nights.slice(-1); // clash is only on the check-out day
}
