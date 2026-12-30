'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Alert, AuthShell, Field, PasswordInput, Spinner } from '@/components/ui';

/** Turn ?redirect=my-bookings or ?redirect=/profile into a safe in-app path. */
function safeRedirect(raw: string | null) {
  if (!raw) return '/';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return path.startsWith('//') ? '/' : path;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirectTo = safeRedirect(params.get('redirect'));
  const justRegistered = params.get('registered') === 'true';
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    const result = await login(email.trim(), password);
    setLoading(false);
    if (!result.success) {
      setError(result.error || 'That email and password don’t match. Please try again.');
      return;
    }
    router.push(result.user?.role === 'admin' && redirectTo === '/' ? '/admin' : redirectTo);
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see and manage your bookings."
      footer={
        <>
          New here?{' '}
          <Link href="/register" className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
          <span className="mx-2 text-stone-300">·</span>
          <Link href="/booking" className="font-semibold text-brand-700 hover:underline">
            Book without an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {justRegistered && <Alert tone="success">Your account is ready. Log in to continue.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}

        <Field label="Email" htmlFor="email">
          <input
            id="email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            autoFocus
          />
        </Field>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium text-stone-700">
              Password
            </label>
            <button type="button" className="text-xs font-medium text-brand-700 hover:underline" onClick={() => setShowReset((s) => !s)}>
              Forgot password?
            </button>
          </div>
          <PasswordInput id="password" value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" />
        </div>

        {showReset && (
          <Alert tone="info" onClose={() => setShowReset(false)}>
            Please contact the host at <a className="font-semibold underline" href="tel:+919876543210">+91 98765 43210</a> or{' '}
            <a className="font-semibold underline" href="mailto:contact@hotel.com">contact@hotel.com</a> and we&apos;ll reset it for you.
          </Alert>
        )}

        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? (
            <>
              <Spinner /> Logging in…
            </>
          ) : (
            'Log in'
          )}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <LoginForm />
    </Suspense>
  );
}
