/**
 * Pure logic for the admin allocation override (no Firebase imports, so it is
 * unit-tested in notifier/src/allocation.test.ts and reused by lib/booking.ts).
 */
import { ROOM_IDS, type AllocationMode, type Booking, type RoomId } from './types';

export interface AllocationChoice {
  mode: AllocationMode;
  rooms: RoomId[];
  label?: string;
}

export interface ReallocationPlan {
  target: RoomId[];
  /** Room-nights to block for this booking. */
  create: { room: RoomId; date: string }[];
  /** Room-nights this booking no longer needs. */
  release: { room: RoomId; date: string }[];
  /** Room-nights already held by ANOTHER booking — any of these blocks the change. */
  conflicts: { room: RoomId; date: string }[];
  error?: string;
}

export const holdKey = (room: RoomId, date: string) => `${room}_${date}`;

/** Automatic (devotee-count) result, remembered at the first override. */
export function autoRoomsOf(b: Pick<Booking, 'rooms' | 'autoRooms'>): RoomId[] {
  return b.autoRooms ?? b.rooms;
}

export function targetRooms(b: Pick<Booking, 'rooms' | 'autoRooms'>, c: AllocationChoice): RoomId[] {
  if (c.mode === 'auto') return autoRoomsOf(b);
  if (c.mode === 'flat') return [...ROOM_IDS];
  return ROOM_IDS.filter((r) => c.rooms.includes(r)); // de-duplicated, stable order
}

export function validateChoice(c: AllocationChoice): string | undefined {
  const n = ROOM_IDS.filter((r) => c.rooms.includes(r)).length;
  if (c.mode === 'one' && n !== 1) return 'Choose exactly one room.';
  if (c.mode === 'rooms' && n === 0) return 'Choose at least one room.';
  if (c.mode === 'custom' && !(c.label || '').trim()) return 'Give the custom area a name.';
  return undefined;
}

/**
 * Works out what must change. `holderOf(key)` returns the bookingId that
 * currently holds a room-night (or undefined if it's open).
 */
export function planReallocation(
  b: Pick<Booking, 'id' | 'rooms' | 'autoRooms' | 'nights'>,
  c: AllocationChoice,
  holderOf: (key: string) => string | undefined
): ReallocationPlan {
  const error = validateChoice(c);
  const target = targetRooms(b, c);
  const plan: ReallocationPlan = { target, create: [], release: [], conflicts: [], error };
  if (error) return plan;

  const wanted = new Set(target.flatMap((r) => b.nights.map((d) => holdKey(r, d))));
  for (const room of ROOM_IDS) {
    for (const date of b.nights) {
      const k = holdKey(room, date);
      const holder = holderOf(k);
      if (wanted.has(k)) {
        if (holder && holder !== b.id) plan.conflicts.push({ room, date });
        else if (!holder) plan.create.push({ room, date });
      } else if (holder === b.id) {
        plan.release.push({ room, date });
      }
    }
  }
  return plan;
}

/** Every hold key a reallocation needs to read (current + any possible target). */
export function keysToCheck(b: Pick<Booking, 'nights'>): string[] {
  return ROOM_IDS.flatMap((r) => b.nights.map((d) => holdKey(r, d)));
}
