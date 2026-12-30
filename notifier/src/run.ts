/**
 * Notifier job — run every few minutes by GitHub Actions (free).
 *
 * 1. Reads active bookings from Firestore.
 * 2. Works out which emails are due (see plan.ts) and sends them.
 * 3. Records each sent message on the booking (booking.notify) so nothing is
 *    ever sent twice, and anything that failed is retried on the next run.
 * 4. Frees any held dates left behind by rejected/cancelled bookings.
 *
 * Env: FIREBASE_SERVICE_ACCOUNT (JSON) or GOOGLE_APPLICATION_CREDENTIALS,
 *      SMTP_USER, SMTP_PASS, SITE_URL, optional DRY_RUN=1.
 */
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { mergeSettings, type AdminProfile, type Booking } from '../../lib/types';
import { addDays, todayIST, TZ } from '../../lib/dates';
import { deliver, DRY_RUN } from './channels';
import { planFor } from './plan';
import type { Recipient } from './channels/types';

function init() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const credential = raw ? cert(JSON.parse(raw)) : applicationDefault();
  const app = initializeApp({ credential });
  return { db: getFirestore(app), projectId: raw ? JSON.parse(raw).project_id : process.env.GCLOUD_PROJECT };
}

function hourIST(): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date())) % 24;
}

async function main() {
  const { db, projectId } = init();
  const siteUrl = (process.env.SITE_URL || `https://${projectId}.web.app`).replace(/\/+$/, '');
  const today = todayIST();
  const hour = hourIST();

  const settings = mergeSettings((await db.doc('settings/public').get()).data() as any);
  const admins: Recipient[] = (await db.collection('admins').get()).docs
    .map((d) => d.data() as AdminProfile)
    .filter((a) => a.notify !== false && a.email)
    .map((a) => ({ name: a.name, email: a.email }));
  if (!admins.length) console.warn('No admins with email notifications turned on — admin emails will wait.');

  const ctx = { s: settings, siteUrl };
  const snap = await db.collection('bookings').where('checkOutDate', '>=', addDays(today, -2)).get();

  let sent = 0;
  let failed = 0;
  for (const doc of snap.docs) {
    const b = { id: doc.id, ...(doc.data() as Omit<Booking, 'id'>) } as Booking;

    for (const step of planFor(b, ctx, admins, today, hour)) {
      try {
        if (step.message) await deliver(step.message);
        if (!DRY_RUN) {
          const update: Record<string, unknown> = { 'notify.lastError': FieldValue.delete() };
          for (const [k, v] of Object.entries(step.patch)) update[`notify.${k}`] = v;
          await doc.ref.update(update);
        }
        b.notify = { ...(b.notify || {}), ...step.patch };
        if (step.message) sent++;
        console.log(`✔ ${b.ref} ${step.key}`);
      } catch (e: any) {
        failed++;
        console.error(`✘ ${b.ref} ${step.key}: ${e.message}`);
        if (!DRY_RUN) await doc.ref.update({ 'notify.lastError': `${today} ${step.key}: ${e.message}`.slice(0, 300) }).catch(() => {});
        break; // keep order; retry this booking next run
      }
    }

    // Safety net: make sure closed bookings never keep dates blocked.
    if ((b.status === 'cancelled' || b.status === 'rejected') && !(b.notify as any)?.holdsCleaned && !DRY_RUN) {
      const holds = await db.collection('holds').where('bookingId', '==', b.id).get();
      if (!holds.empty) {
        const batch = db.batch();
        holds.forEach((h) => batch.delete(h.ref));
        await batch.commit();
        console.log(`✔ ${b.ref} freed ${holds.size} held night(s)`);
      }
      await doc.ref.update({ 'notify.holdsCleaned': true });
    }
  }

  console.log(`Done: ${snap.size} active booking(s), ${sent} message(s) sent, ${failed} failed. (IST ${today} ${hour}:00${DRY_RUN ? ', dry run' : ''})`);
  if (failed) process.exitCode = 1; // shows as a red run in GitHub so failures are visible
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
