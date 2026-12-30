import type { Booking } from '../../lib/types';
import { daysBetween } from '../../lib/dates';
import type { Message, Recipient } from './channels/types';
import * as T from './templates';

/** Reminders go out once a day, after this hour (India time). */
export const REMINDER_HOUR_IST = 8;
/** Daily reminders start this many days before check-in. */
export const REMINDER_DAYS = 4;

export interface Step {
  key: string;
  /** null = nothing to send, just record the flag. */
  message: Message | null;
  /** Fields merged into booking.notify once the message is sent. */
  patch: Record<string, unknown>;
}

/**
 * Pure function: given a booking's current state and what has already been
 * sent (booking.notify), returns the messages still due right now. Every step
 * is idempotent, so a crashed or repeated run never double-sends.
 */
export function planFor(b: Booking, ctx: T.Ctx, admins: Recipient[], today: string, hourIST: number): Step[] {
  const n = (b.notify || {}) as Record<string, any>;
  const steps: Step[] = [];
  const daysToGo = daysBetween(today, b.checkInDate);

  // 1. Every new request → all admins (only while it is still pending).
  if (!n.adminNew) {
    if (b.status !== 'pending') steps.push({ key: 'adminNew', message: null, patch: { adminNew: 'skipped' } });
    else if (admins.length) steps.push({ key: 'adminNew', message: T.adminNewRequest(ctx, b, admins), patch: { adminNew: true } });
  }

  // 2. Decisions → guest.
  if (b.status === 'approved' && !n.confirmed) {
    const patch: Record<string, unknown> = { confirmed: true };
    // The confirmation already carries the reply buttons, so it counts as today's reminder.
    if (daysToGo <= REMINDER_DAYS) patch.lastReminderDay = today;
    steps.push({ key: 'confirmed', message: T.guestConfirmed(ctx, b), patch });
  }
  if (b.status === 'rejected' && !n.rejected) {
    steps.push({ key: 'rejected', message: T.guestRejected(ctx, b), patch: { rejected: true } });
  }
  if (b.status === 'cancelled' && b.cancelledBy === 'admin' && !n.adminCancelled) {
    steps.push({ key: 'adminCancelled', message: T.guestCancelledByAdmin(ctx, b), patch: { adminCancelled: true } });
  }
  if (b.status === 'cancelled' && b.cancelledBy === 'guest') {
    if (!n.guestCancelledAdmins && admins.length) {
      steps.push({ key: 'guestCancelledAdmins', message: T.adminGuestCancelled(ctx, b, admins), patch: { guestCancelledAdmins: true } });
    }
    if (!n.guestCancelAck) steps.push({ key: 'guestCancelAck', message: T.guestCancelAck(ctx, b), patch: { guestCancelAck: true } });
  }

  // 3. Reminders for approved stays, from 4 days before until check-in day.
  const confirmedSent = n.confirmed || steps.some((s) => s.key === 'confirmed');
  if (b.status === 'approved' && confirmedSent && daysToGo >= 0 && daysToGo <= REMINDER_DAYS && hourIST >= REMINDER_HOUR_IST) {
    const alreadyToday = n.lastReminderDay === today || steps.some((s) => s.patch.lastReminderDay === today);
    if (b.guestResponse === 'coming') {
      // Guest said "I'm coming": no more daily reminders, one final note the day before.
      if (daysToGo <= 1 && !n.finalAlert) {
        steps.push({ key: 'finalAlert', message: T.guestFinalAlert(ctx, b, daysToGo), patch: { finalAlert: true } });
      }
    } else if (!alreadyToday) {
      steps.push({
        key: `reminder-${today}`,
        message: T.guestReminder(ctx, b, daysToGo),
        patch: { lastReminderDay: today, reminders: (Number(n.reminders) || 0) + 1 },
      });
    }
  }

  return steps;
}
