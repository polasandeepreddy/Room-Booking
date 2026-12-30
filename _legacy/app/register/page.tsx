'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Alert, AuthShell, Field, PasswordInput, Spinner } from '@/components/ui';

type Errors = Partial<Record<'fullName' | 'email' | 'mobileNumber' | 'password' | 'confirmPassword', string>>;

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!fullName.trim()) e.fullName = 'Please enter your name.';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Please enter a valid email address.';
    if (!mobileNumber.trim() || mobileNumber.replace(/\D/g, '').length < 8) e.mobileNumber = 'Please enter a valid phone number (at least 8 digits).';
    if (password.length < 6) e.password = 'Use at least 6 characters.';
    if (confirmPassword !== password) e.confirmPassword = 'Passwords don’t match.';
    return e;
  };

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setServerError('');
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setLoading(true);
    const result = await register({
      fullName: fullName.trim(),
      email: email.trim(),
      mobileNumber: mobileNumber.trim(),
      password,
      confirmPassword,
    });
    setLoading(false);

    if (!result.success) {
      setServerError(result.error || 'We couldn’t create your account. Please try again.');
      return;
    }
    router.push('/login?registered=true');
  };

  const strength = password.length === 0 ? 0 : password.length < 6 ? 1 : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 8 ? 3 : 2;

  return (
    <AuthShell
      title="Create your account"
      subtitle="Save your details for faster booking and manage your stays in one place."
      image="https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1400&q=80"
      quote="Having everything in one place made planning our family trip so easy."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert tone="error">{serverError}</Alert>}

        <Field label="Full name" htmlFor="name" error={errors.fullName}>
          <input id="name" className={`input ${errors.fullName ? 'input-invalid' : ''}`} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Priya Sharma" autoComplete="name" autoFocus />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" type="email" className={`input ${errors.email ? 'input-invalid' : ''}`} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </Field>
        <Field label="Mobile number" htmlFor="phone" error={errors.mobileNumber}>
          <input id="phone" type="tel" className={`input ${errors.mobileNumber ? 'input-invalid' : ''}`} value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} placeholder="+91 98765 43210" autoComplete="tel" />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput id="password" value={password} onChange={setPassword} placeholder="At least 6 characters" autoComplete="new-password" invalid={!!errors.password} />
          {password && (
            <div className="mt-2 flex items-center gap-2" aria-hidden>
              {[1, 2, 3].map((n) => (
                <span key={n} className={`h-1 flex-1 rounded-full ${strength >= n ? (strength === 1 ? 'bg-rose-400' : strength === 2 ? 'bg-amber-400' : 'bg-emerald-500') : 'bg-stone-200'}`} />
              ))}
              <span className="w-12 text-right text-xs text-stone-500">{['', 'Weak', 'OK', 'Strong'][strength]}</span>
            </div>
          )}
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirmPassword}>
          <PasswordInput id="confirm" value={confirmPassword} onChange={setConfirmPassword} placeholder="Type it again" autoComplete="new-password" invalid={!!errors.confirmPassword} />
        </Field>

        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? (
            <>
              <Spinner /> Creating account…
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>
    </AuthShell>
  );
}
