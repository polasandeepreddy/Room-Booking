import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, orderBy, query, setDoc, updateDoc, type Unsubscribe } from 'firebase/firestore';
import { auth, db, secondaryAuth } from './firebase';
import type { AdminProfile, SiteSettings } from './types';

export type AdminSession =
  | { state: 'loading' }
  | { state: 'signed-out' }
  | { state: 'not-admin'; user: User }
  | { state: 'admin'; user: User; profile: AdminProfile };

/** Signed-in user + their admins/{uid} profile (live). */
export function watchAdminSession(cb: (s: AdminSession) => void): Unsubscribe {
  let stopProfile: Unsubscribe | null = null;
  const stopAuth = onAuthStateChanged(auth(), (user) => {
    stopProfile?.();
    stopProfile = null;
    if (!user) return cb({ state: 'signed-out' });
    stopProfile = onSnapshot(
      doc(db(), 'admins', user.uid),
      (snap) => {
        if (!snap.exists()) return cb({ state: 'not-admin', user });
        cb({ state: 'admin', user, profile: { uid: user.uid, ...(snap.data() as Omit<AdminProfile, 'uid'>) } });
      },
      () => cb({ state: 'not-admin', user })
    );
  });
  return () => {
    stopProfile?.();
    stopAuth();
  };
}

export function friendlyAuthError(e: any): string {
  const code: string = e?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Email or password is incorrect.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Wait a few minutes or reset your password.';
  if (code.includes('email-already-in-use')) return 'That email already has a login.';
  if (code.includes('weak-password')) return 'Use at least 6 characters for the password.';
  if (code.includes('invalid-email')) return 'That email address doesn’t look right.';
  if (code.includes('network')) return 'No internet connection. Check your network and try again.';
  return e?.message || 'Something went wrong.';
}

export const adminSignIn = (email: string, password: string) => signInWithEmailAndPassword(auth(), email.trim(), password);
export const adminSignOut = () => signOut(auth());
export const adminResetPassword = (email: string) => sendPasswordResetEmail(auth(), email.trim());

export const MIN_NEW_PASSWORD = 8;

/** Checks the current password, then replaces it. */
export async function changeOwnPassword(current: string, next: string): Promise<void> {
  const user = auth().currentUser;
  if (!user?.email) throw new Error('Please log in again.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
  await updatePassword(user, next);
}

/** The temporary password has been replaced: let this admin in. */
export const finishPasswordChange = (uid: string) => updateDoc(doc(db(), 'admins', uid), { mustChangePassword: false });

/* ------------------------------------------------------------------ */
/* Team                                                                */
/* ------------------------------------------------------------------ */

/** Most people who can have admin access at once, owner included. */
export const MAX_ADMINS = 5;

export function subscribeAdmins(cb: (rows: AdminProfile[]) => void): Unsubscribe {
  return onSnapshot(query(collection(db(), 'admins'), orderBy('name')), (snap) =>
    cb(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<AdminProfile, 'uid'>) })))
  );
}

/** Owner only: creates a login for a new admin and gives them access. */
export async function addAdmin(input: { name: string; email: string; password: string; role: AdminProfile['role'] }): Promise<void> {
  // Check first, so a full team doesn't leave behind a login with no access.
  if ((await getDocs(collection(db(), 'admins'))).size >= MAX_ADMINS) {
    throw new Error(`Only ${MAX_ADMINS} admins are allowed. Remove one before adding another.`);
  }
  const sec = secondaryAuth();
  const email = input.email.trim().toLowerCase();
  let uid: string;
  try {
    const cred = await createUserWithEmailAndPassword(sec, email, input.password);
    uid = cred.user.uid;
  } finally {
    await signOut(sec).catch(() => {});
  }
  await setDoc(doc(db(), 'admins', uid), { name: input.name.trim(), email, role: input.role, notify: true, mustChangePassword: true });
}

export const updateAdmin = (uid: string, patch: Partial<Pick<AdminProfile, 'name' | 'notify' | 'role'>>) => updateDoc(doc(db(), 'admins', uid), patch);

/** Removes dashboard access. (The login itself can be deleted in the Firebase console.) */
export const removeAdmin = (uid: string) => deleteDoc(doc(db(), 'admins', uid));

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export async function saveSettings(s: SiteSettings): Promise<void> {
  await setDoc(doc(db(), 'settings', 'public'), s);
}

export async function settingsExist(): Promise<boolean> {
  return (await getDoc(doc(db(), 'settings', 'public'))).exists();
}
