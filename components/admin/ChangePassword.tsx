'use client';

import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Alert, Field, Logo, PasswordInput, Spinner, useToast } from '@/components/ui';
import { adminSignOut, changeOwnPassword, finishPasswordChange, friendlyAuthError, MIN_NEW_PASSWORD } from '@/lib/admin';
import type { AdminProfile } from '@/lib/types';

/** Shown at first login, until the admin replaces the temporary password they were given. */
export function ChangePassword({ me }: { me: AdminProfile }) {
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!changed) {
      if (!f.current) return setError('Enter your current (temporary) password.');
      if (f.next.length < MIN_NEW_PASSWORD) return setError(`The new password needs at least ${MIN_NEW_PASSWORD} characters.`);
      if (f.next === f.current) return setError('The new password must be different from the current one.');
      if (f.next !== f.again) return setError('The two new passwords don’t match.');
    }
    setBusy(true);
    let passwordSaved = changed;
    try {
      if (!passwordSaved) {
        await changeOwnPassword(f.current, f.next);
        passwordSaved = true;
        setChanged(true);
      }
      await finishPasswordChange(me.uid);
      toast.success('Your new password is saved.');
    } catch (err: any) {
      const code: string = err?.code || '';
      if (passwordSaved) setError('Your new password is saved, but we couldn’t finish. Check your internet and press the button again.');
      else if (code.includes('invalid-credential') || code.includes('wrong-password')) setError('The current password is incorrect.');
      else if (code.includes('weak-password')) setError('Please choose a stronger password.');
      else setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-sand-50 px-4 py-6">
      <Logo subtitle="Admin" />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <h1 className="font-display text-3xl font-semibold">Create a new password</h1>
        <p className="mt-1 text-sm text-stone-500">Welcome, {me.name}. Replace your temporary password to continue.</p>
        <form onSubmit={submit} className="card card-pad mt-6 space-y-4" noValidate>
          <input type="text" value={me.email} autoComplete="username" readOnly hidden />
          <Field label="Current password" htmlFor="c-current" hint="The temporary password you just logged in with.">
            <PasswordInput id="c-current" value={f.current} onChange={(v) => setF({ ...f, current: v })} autoComplete="current-password" />
          </Field>
          <Field label="New password" htmlFor="c-next" hint={`At least ${MIN_NEW_PASSWORD} characters.`}>
            <PasswordInput id="c-next" value={f.next} onChange={(v) => setF({ ...f, next: v })} autoComplete="new-password" />
          </Field>
          <Field label="New password again" htmlFor="c-again">
            <PasswordInput id="c-again" value={f.again} onChange={(v) => setF({ ...f, again: v })} autoComplete="new-password" />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Spinner /> : <KeyRound className="h-4 w-4" />} Save new password
          </button>
          <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => adminSignOut()} disabled={busy}>
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}
