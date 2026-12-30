import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busyNights, checkSlot, fullDays, overlaps, slotTakenMessage } from '../../lib/slots';
import type { Hold, RoomId } from '../../lib/types';

const hold = (room: RoomId, start: string, end: string, bookingId = 'A'): Hold => ({ bookingId, room, start, end });
const r = (start: string, end: string) => ({ start, end });
const A = hold('room1', '2027-01-20T14:00', '2027-01-21T08:00');

test('overlap includes the 1-hour buffer, exact to the minute, on both sides', () => {
  assert.equal(overlaps(r('2027-01-21T08:59', '2027-01-21T12:00'), A), true);
  assert.equal(overlaps(r('2027-01-21T09:00', '2027-01-21T12:00'), A), false);
  assert.equal(overlaps(r('2027-01-20T10:00', '2027-01-20T13:00'), A), false);
  assert.equal(overlaps(r('2027-01-20T10:00', '2027-01-20T13:01'), A), true);
  assert.equal(overlaps(r('2027-01-20T16:00', '2027-01-20T18:00'), A), true); // inside
  assert.equal(overlaps(r('2027-01-19T10:00', '2027-01-25T10:00'), A), true); // around
});

test('blocked slot shows the check-out and next check-in time, without a name', () => {
  const s = checkSlot(r('2027-01-20T18:00', '2027-01-21T10:00'), [['room1']], [A]);
  assert.equal(s.rooms, null);
  assert.equal(slotTakenMessage(s.next!), 'This slot is already booked. The other guest checks out on January 21 at 8:00 AM. You can check in from 9:00 AM.');
});

test('next time skips gaps too short for the stay', () => {
  const B = hold('room1', '2027-01-21T12:00', '2027-01-22T23:30', 'B');
  const s = checkSlot(r('2027-01-20T18:00', '2027-01-21T10:00'), [['room1']], [B, A]);
  assert.equal(s.next!.from, '2027-01-23T00:30');
  assert.match(slotTakenMessage(s.next!), /January 22 at 11:30 PM\. You can check in from January 23 at 12:30 AM\./);
});

test('any bedroom falls back to the other; the whole flat needs both', () => {
  const want = r('2027-01-20T18:00', '2027-01-21T10:00');
  assert.deepEqual(checkSlot(want, [['room1'], ['room2']], [A]).rooms, ['room2']);
  assert.equal(checkSlot(want, [['room1', 'room2']], [A]).next!.from, '2027-01-21T09:00');
});

test('two short stays can share a day; a month-long stay blocks throughout', () => {
  const morning = hold('room1', '2027-01-20T08:00', '2027-01-20T11:00');
  assert.deepEqual(checkSlot(r('2027-01-20T12:00', '2027-01-20T15:00'), [['room1']], [morning]).rooms, ['room1']);
  const month = hold('room1', '2027-01-20T14:00', '2027-02-20T08:00');
  assert.equal(checkSlot(r('2027-02-05T10:00', '2027-02-05T12:00'), [['room1']], [month]).next!.from, '2027-02-20T09:00');
});

test('calendar strikes out only days with no free time', () => {
  assert.equal(fullDays([A]).size, 0);
  const days = fullDays([hold('room1', '2027-01-20T14:00', '2027-01-22T11:00'), hold('room1', '2027-01-22T12:00', '2027-01-24T08:00', 'B')]);
  assert.deepEqual([...days.keys()], ['2027-01-21', '2027-01-22', '2027-01-23']);
});

test('admin check ignores the booking itself and catches a check-out-day clash', () => {
  const b = { id: 'A', nights: ['2027-01-20'], checkInDate: '2027-01-20', checkInTime: '14:00', checkOutDate: '2027-01-21', checkOutTime: '11:00' };
  assert.deepEqual(busyNights(b, 'room1', [A]), []);
  assert.deepEqual(busyNights(b, 'room1', [hold('room1', '2027-01-21T10:00', '2027-01-21T18:00', 'B')]), ['2027-01-20']);
});
