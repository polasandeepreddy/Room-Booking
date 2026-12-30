'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { Alert, Field, Logo, PasswordInput, Spinner } from '@/components/ui';
import { adminResetPassword, adminSignIn, friendlyAuthError } from '@/lib/admin';

export function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email || !password) return setError('Enter your email and password.');
    setBusy(true);
    try {
      await adminSignIn(email, password);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setError('');
    setInfo('');
    if (!email) return setError('Type your email above first, then tap “Forgot password”.');
    try {
      await adminResetPassword(email);
      setInfo(`If ${email} has an admin login, a reset link is on its way. Check spam too.`);
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-sand-50 px-4 py-6">
      <Logo subtitle="Admin" />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <h1 className="font-display text-3xl font-semibold">Admin login</h1>
        <p className="mt-1 text-sm text-stone-500">For the owner and approved admins only.</p>
        <form onSubmit={submit} className="card card-pad mt-6 space-y-4" noValidate>
          <Field label="Email" htmlFor="a-email">
            <input id="a-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
          </Field>
          <Field label="Password" htmlFor="a-pass">
            <PasswordInput id="a-pass" value={password} onChange={setPassword} autoComplete="current-password" />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          {info && <Alert tone="success">{info}</Alert>}
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Spinner /> : <LogIn className="h-4 w-4" />} Log in
          </button>
          <button type="button" className="btn btn-ghost btn-sm w-full" onClick={reset}>
            Forgot password?
          </button>
        </form>
        <Link href="/" className="mt-6 text-center text-sm text-stone-500 hover:text-stone-800">
          ← Back to guest booking page
        </Link>
      </div>
    </div>
  );
}
