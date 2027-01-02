import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFor } from './plan';
import { DEFAULT_SETTINGS, type Booking } from '../../lib/types';
import { addDays } from '../../lib/dates';

const ctx = { s: DEFAULT_SETTINGS, siteUrl: 'https://example.web.app' };
const admins = [{ name: 'A', email: 'a@example.com' }];
const TODAY = '2027-01-10';

function booking(over: Partial<Booking> = {}): Booking {
  return {
    id: 'abc123xyz',
    ref: 'ABC123',
    guestName: 'Ravi',
    mobile: '9876543210',
    email: 'ravi@example.com',
    guests: 3,
    checkInDate: addDays(TODAY, 10),
    checkInTime: '12:00',
    checkOutDate: addDays(TODAY, 12),
    checkOutTime: '11:00',
    nights: [],
    rooms: ['room1'],
    status: 'pending',
    token: 'x'.repeat(48),
    guestResponse: null,
    notify: {},
    ...over,
  };
}
const keys = (b: Booking, hour = 9, today = TODAY) => planFor(b, ctx, admins, today, hour).map((s) => s.key);

test('a booking without an email still tells the admins, and guest messages have no email address', () => {
  const pending = planFor(booking({ email: '' }), ctx, admins, TODAY, 9);
  assert.deepEqual(pending.map((s) => s.key), ['adminNew']);
  assert.match(pending[0].message!.text, /Email: Not given/);
  const approved = planFor(booking({ email: '', status: 'approved', notify: { adminNew: true } }), ctx, admins, TODAY, 9);
  assert.equal(approved[0].message!.to.filter((r) => r.email).length, 0); // the email channel skips it
});

test('new pending request emails admins once', () => {
  assert.deepEqual(keys(booking()), ['adminNew']);
  assert.deepEqual(keys(booking({ notify: { adminNew: true } })), []);
});

test('request decided before the job ran is not announced', () => {
  const steps = planFor(booking({ status: 'approved' }), ctx, admins, TODAY, 9);
  assert.equal(steps[0].key, 'adminNew');
  assert.equal(steps[0].message, null);
  assert.equal(steps[1].key, 'confirmed');
});

test('approval sends confirmation; no reminder before the 4-day window', () => {
  assert.deepEqual(keys(booking({ status: 'approved', notify: { adminNew: true } })), ['confirmed']);
  assert.deepEqual(keys(booking({ status: 'approved', notify: { adminNew: true, confirmed: true } })), []);
});

test('daily reminders from 4 days before, once per day, after 8am IST', () => {
  const b = booking({ status: 'approved', checkInDate: addDays(TODAY, 4), notify: { adminNew: true, confirmed: true } });
  assert.deepEqual(keys(b, 7), []); // too early in the day
  assert.deepEqual(keys(b, 9), [`reminder-${TODAY}`]);
  assert.deepEqual(keys({ ...b, notify: { ...b.notify, lastReminderDay: TODAY } }), []);
  assert.deepEqual(keys(b, 9, addDays(TODAY, 1)), [`reminder-${addDays(TODAY, 1)}`]);
  assert.deepEqual(keys(b, 9, addDays(TODAY, 4)), [`reminder-${addDays(TODAY, 4)}`]); // check-in day
  assert.deepEqual(keys(b, 9, addDays(TODAY, 5)), []); // after check-in
});

test("\"I'm coming\" stops reminders and sends one final alert the day before", () => {
  const b = booking({ status: 'approved', checkInDate: addDays(TODAY, 3), guestResponse: 'coming', notify: { adminNew: true, confirmed: true } });
  assert.deepEqual(keys(b), []);
  assert.deepEqual(keys(b, 9, addDays(TODAY, 2)), ['finalAlert']);
  assert.deepEqual(keys({ ...b, notify: { ...b.notify, finalAlert: true } }, 9, addDays(TODAY, 2)), []);
});

test('approval inside the window does not also send a reminder the same day', () => {
  const b = booking({ status: 'approved', checkInDate: addDays(TODAY, 2), notify: { adminNew: true } });
  const steps = planFor(b, ctx, admins, TODAY, 9);
  assert.deepEqual(steps.map((s) => s.key), ['confirmed']);
  assert.equal(steps[0].patch.lastReminderDay, TODAY);
});

test("\"I can't come\" tells admins and the guest", () => {
  const b = booking({ status: 'cancelled', cancelledBy: 'guest', guestResponse: 'cant_come', notify: { adminNew: true, confirmed: true } });
  assert.deepEqual(keys(b), ['guestCancelledAdmins', 'guestCancelAck']);
});

test('rejections and host cancellations email the guest', () => {
  assert.deepEqual(keys(booking({ status: 'rejected', notify: { adminNew: true } })), ['rejected']);
  assert.deepEqual(keys(booking({ status: 'cancelled', cancelledBy: 'admin', notify: { adminNew: true, confirmed: true } })), ['adminCancelled']);
});

test('reply links carry booking id and token', () => {
  const b = booking({ status: 'approved', notify: { adminNew: true } });
  const m = planFor(b, ctx, admins, TODAY, 9)[0].message!;
  assert.match(m.html, /respond\/\?b=abc123xyz&amp;t=x{48}&amp;a=coming/);
  assert.match(m.html, /a=cancel/);
});
