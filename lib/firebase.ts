import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';

const config: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

let app: FirebaseApp | null = null;

export function firebaseApp(): FirebaseApp {
  if (!firebaseConfigured) {
    throw new Error('Firebase is not configured. Copy .env.example to .env.local and add your Firebase web config.');
  }
  if (!app) app = getApps().length ? getApp() : initializeApp(config);
  return app;
}

/**
 * End-to-end tests build the site with NEXT_PUBLIC_USE_EMULATORS=1 so it talks
 * to the local Firebase emulators instead of the live project. Production
 * builds never set it.
 */
const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === '1';
const wired = new WeakSet<object>();

function emulate<T extends object>(service: T, connect: (s: T) => void): T {
  if (useEmulators && !wired.has(service)) {
    wired.add(service);
    connect(service);
  }
  return service;
}

export const db = (): Firestore =>
  emulate(getFirestore(firebaseApp()), (s) => connectFirestoreEmulator(s, '127.0.0.1', 8080));
export const auth = (): Auth =>
  emulate(getAuth(firebaseApp()), (s) => connectAuthEmulator(s, 'http://127.0.0.1:9099', { disableWarnings: true }));

/**
 * A second Firebase app, used only by the owner to create logins for new
 * admins without signing themselves out (createUser signs in as the new user).
 */
export function secondaryAuth(): Auth {
  const name = 'admin-creator';
  const existing = getApps().find((a) => a.name === name);
  const a = getAuth(existing || initializeApp(config, name));
  return emulate(a, (s) => connectAuthEmulator(s, 'http://127.0.0.1:9099', { disableWarnings: true }));
}
