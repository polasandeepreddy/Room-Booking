'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Alert, AuthShell, Field, PasswordInput, Spinner } from '@/components/ui';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
      setError(result.error || 'That email and password don’t match.');
      return;
    }
    if (result.user?.role !== 'admin') {
      setError('This account doesn’t have host access. Use the guest login instead.');
      return;
    }
    router.push('/admin');
  };

  return (
    <AuthShell
      title="Host dashboard"
      subtitle="Manage bookings, rooms and amenities."
      quote="Every booking, room and guest — in one simple place."
      footer={
        <Link href="/" className="font-semibold text-brand-700 hover:underline">
          ← Back to the website
        </Link>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs font-medium text-brand-800">
          <ShieldCheck className="h-4 w-4" /> Restricted to property administrators
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Email" htmlFor="admin-email">
          <input id="admin-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="host@example.com" autoComplete="username" autoFocus />
        </Field>
        <Field label="Password" htmlFor="admin-password">
          <PasswordInput id="admin-password" value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" />
        </Field>
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? (
            <>
              <Spinner /> Signing in…
            </>
          ) : (
            'Sign in to dashboard'
          )}
        </button>
      </form>
    </AuthShell>
  );
}
