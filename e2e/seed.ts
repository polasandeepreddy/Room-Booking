/**
 * Playwright global setup: fills the Firebase EMULATORS with a known starting
 * state. It refuses to run unless the emulator hosts are set, so it can never
 * write to the live project.
 *
 * Test login (emulator only, not a real account):
 *   email    owner@e2e.test
 *   password e2e-owner-pass-123
 */
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { DEFAULT_SETTINGS } from '../lib/types';

export const PROJECT_ID = 'demo-tirupati';
export const OWNER = { email: 'owner@e2e.test', password: 'e2e-owner-pass-123', name: 'E2E Owner' };

export default async function seed() {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Refusing to seed: run the tests through `firebase emulators:exec` so they use the emulators.');
  }
  const app = getApps()[0] ?? initializeApp({ projectId: PROJECT_ID });
  const auth = getAuth(app);
  const db = getFirestore(app);

  // Start clean: wipe the emulator's Firestore data.
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, { method: 'DELETE' });

  const existing = await auth.getUserByEmail(OWNER.email).catch(() => null);
  const user = existing ?? (await auth.createUser({ email: OWNER.email, password: OWNER.password, displayName: OWNER.name }));

  await db.doc(`admins/${user.uid}`).set({ name: OWNER.name, email: OWNER.email, role: 'owner', notify: true });
  await db.doc('settings/public').set(DEFAULT_SETTINGS);
}
