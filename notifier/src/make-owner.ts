/**
 * One-time setup: gives an existing Firebase login the "owner" role and
 * creates the default site settings.
 *
 *   1. Firebase console → Authentication → Add user (your email + password)
 *   2. cd notifier && npx tsx src/make-owner.ts you@example.com "Your Name"
 *
 * Needs GOOGLE_APPLICATION_CREDENTIALS pointing at the service-account JSON,
 * or FIREBASE_SERVICE_ACCOUNT containing it.
 */
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { DEFAULT_SETTINGS } from '../../lib/types';

async function main() {
  const [email, ...nameParts] = process.argv.slice(2);
  if (!email) {
    console.error('Usage: npx tsx src/make-owner.ts <email> "<name>"');
    process.exit(1);
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const app = initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault() });
  const user = await getAuth(app).getUserByEmail(email).catch(() => null);
  if (!user) {
    console.error(`No login for ${email}. Create it first in Firebase console → Authentication → Add user.`);
    process.exit(1);
  }
  const db = getFirestore(app);
  await db.doc(`admins/${user.uid}`).set({ name: nameParts.join(' ') || user.displayName || email.split('@')[0], email: email.toLowerCase(), role: 'owner', notify: true }, { merge: true });
  const settings = db.doc('settings/public');
  if (!(await settings.get()).exists) await settings.set(DEFAULT_SETTINGS);
  console.log(`✔ ${email} is now the owner. Log in at /admin and add your other admins from the Team tab.`);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
