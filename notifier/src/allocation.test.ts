import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdKey, planReallocation, targetRooms } from '../../lib/allocation';
import { allocationLabel, DEFAULT_SETTINGS, type Booking } from '../../lib/types';

const NIGHTS = ['2027-01-14', '2027-01-15'];
const s = DEFAULT_SETTINGS;

/** A 12-devotee booking that the automatic logic gave the entire flat. */
const big = (over: Partial<Booking> = {}) => ({ id: 'B1', rooms: ['room1', 'room2'] as Booking['rooms'], nights: NIGHTS, ...over });
/** Hold map: room-night key → bookingId. */
const holds = (entries: [string, string][]) => {
  const m = new Map(entries);
  return (k: string) => m.get(k);
};
const own = (id: string, rooms: string[]) => rooms.flatMap((r) => NIGHTS.map((d) => [`${r}_${d}`, id] as [string, string]));

test('automatic stays the default: no override keeps the devotee-count rooms', () => {
  assert.deepEqual(targetRooms(big(), { mode: 'auto', rooms: [] }), ['room1', 'room2']);
  const p = planReallocation(big(), { mode: 'auto', rooms: [] }, holds(own('B1', ['room1', 'room2'])));
  assert.deepEqual([p.create, p.release, p.conflicts], [[], [], []]);
});

test('VIP override: 12 devotees can be given only one room', () => {
  const p = planReallocation(big(), { mode: 'one', rooms: ['room2'] }, holds(own('B1', ['room1', 'room2'])));
  assert.deepEqual(p.target, ['room2']);
  assert.deepEqual(p.conflicts, []);
  assert.deepEqual(p.create, []);
  assert.deepEqual(p.release.map((h) => holdKey(h.room, h.date)), NIGHTS.map((d) => `room1_${d}`)); // room 1 freed for others
});

test('override is refused when a room is held by another booking', () => {
  const taken = holds([...own('B1', ['room1']), [`room2_${NIGHTS[1]}`, 'OTHER']]);
  const p = planReallocation(big({ rooms: ['room1'] }), { mode: 'flat', rooms: [] }, taken);
  assert.deepEqual(p.conflicts, [{ room: 'room2', date: NIGHTS[1] }]);
});

test('entire flat / specific rooms create only the missing holds', () => {
  const p = planReallocation(big({ rooms: ['room1'] }), { mode: 'rooms', rooms: ['room1', 'room2', 'room1'] }, holds(own('B1', ['room1'])));
  assert.deepEqual(p.target, ['room1', 'room2']);
  assert.deepEqual(p.create.map((h) => h.room), ['room2', 'room2']);
  assert.deepEqual(p.release, []);
});

test('custom area needs a name and may block no bedroom', () => {
  assert.equal(planReallocation(big(), { mode: 'custom', rooms: [], label: '  ' }, holds([])).error, 'Give the custom area a name.');
  const p = planReallocation(big(), { mode: 'custom', rooms: [], label: 'Hall' }, holds(own('B1', ['room1', 'room2'])));
  assert.equal(p.error, undefined);
  assert.equal(p.release.length, 4);
  assert.equal(allocationLabel({ rooms: [], allocation: { mode: 'custom', label: 'Hall' } }, s), 'Hall');
  assert.equal(allocationLabel({ rooms: ['room1'], allocation: { mode: 'custom', label: 'Hall + Bedroom 1' } }, s), 'Hall + Bedroom 1 (Bedroom 1)');
});

test('validation: one room needs exactly one, specific rooms needs at least one', () => {
  assert.ok(planReallocation(big(), { mode: 'one', rooms: [] }, holds([])).error);
  assert.ok(planReallocation(big(), { mode: 'one', rooms: ['room1', 'room2'] }, holds([])).error);
  assert.ok(planReallocation(big(), { mode: 'rooms', rooms: [] }, holds([])).error);
});

test('back to automatic restores what the devotee count chose', () => {
  const overridden = big({ rooms: ['room2'], autoRooms: ['room1', 'room2'] });
  assert.deepEqual(targetRooms(overridden, { mode: 'auto', rooms: [] }), ['room1', 'room2']);
  const p = planReallocation(overridden, { mode: 'auto', rooms: [] }, holds(own('B1', ['room2'])));
  assert.deepEqual(p.create.map((h) => h.room), ['room1', 'room1']);
});

test('final allocation labels', () => {
  assert.equal(allocationLabel({ rooms: ['room1', 'room2'], allocation: null }, s), 'Entire flat (both bedrooms)');
  assert.equal(allocationLabel({ rooms: ['room2'], allocation: { mode: 'one' } }, s), 'Bedroom 2');
});
