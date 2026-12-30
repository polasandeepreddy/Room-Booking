'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarCheck, KeyRound, UserRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Avatar, Badge, Field, PageLoader, PasswordInput, Spinner, useToast } from '@/components/ui';

export default function ProfilePage() {
  const { user, isLoading, refreshUser } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savingDetails, setSavingDetails] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.push('/login?redirect=/profile');
    else {
      setFullName(user.fullName || user.full_name || '');
      setMobileNumber(user.mobileNumber || user.mobile_number || '');
    }
  }, [user, isLoading, router]);

  const save = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'We couldn’t save your changes.');
  };

  const onSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = 'Please enter your name.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingDetails(true);
    try {
      await save({ fullName: fullName.trim(), mobileNumber: mobileNumber.trim() });
      await refreshUser();
      toast.success('Your details were saved.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingDetails(false);
    }
  };

  const onSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!currentPassword) errs.currentPassword = 'Enter your current password.';
    if (newPassword.length < 6) errs.newPassword = 'Use at least 6 characters.';
    if (confirmPassword !== newPassword) errs.confirmPassword = 'Passwords don’t match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingPassword(true);
    try {
      await save({ fullName: fullName.trim(), mobileNumber: mobileNumber.trim(), currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Your password was changed.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <PageLoader />
      </div>
    );
  }

  const name = user.fullName || user.full_name;
  const joined = user.createdAt || user.created_at;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="container-page flex-1 py-10">
        <h1 className="font-display text-3xl font-semibold">Your profile</h1>
        <p className="mt-1 text-sm text-stone-500">Keep your contact details up to date so the host can reach you.</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="card card-pad h-fit text-center lg:text-left">
            <div className="flex flex-col items-center gap-3 lg:items-start">
              <Avatar name={name} size="lg" />
              <div>
                <p className="font-semibold text-stone-900">{name}</p>
                <p className="text-sm text-stone-500">{user.email}</p>
              </div>
              <div className="flex gap-2">
                <Badge tone="brand">{user.role === 'admin' ? 'Host' : 'Guest'}</Badge>
                {user.status && <Badge tone={user.status === 'active' ? 'green' : 'gray'}>{user.status}</Badge>}
              </div>
              {joined && <p className="text-xs text-stone-400">Member since {new Date(joined).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>}
            </div>
            <Link href="/my-bookings" className="btn btn-secondary mt-5 w-full">
              <CalendarCheck className="h-4 w-4" /> My bookings
            </Link>
          </aside>

          <div className="space-y-6">
            <form onSubmit={onSaveDetails} className="card card-pad space-y-4" noValidate>
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <UserRound className="h-5 w-5 text-brand-600" /> Personal details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="p-name" error={errors.fullName}>
                  <input id="p-name" className={`input ${errors.fullName ? 'input-invalid' : ''}`} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
                </Field>
                <Field label="Mobile number" htmlFor="p-phone">
                  <input id="p-phone" type="tel" className="input" value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} placeholder="+91 98765 43210" autoComplete="tel" />
                </Field>
              </div>
              <Field label="Email" htmlFor="p-email" hint="Your email is your login and can’t be changed here.">
                <input id="p-email" className="input" value={user.email} disabled />
              </Field>
              <div className="flex justify-end">
                <button type="submit" className="btn btn-primary" disabled={savingDetails}>
                  {savingDetails && <Spinner />} Save details
                </button>
              </div>
            </form>

            <form onSubmit={onSavePassword} className="card card-pad space-y-4" noValidate>
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <KeyRound className="h-5 w-5 text-brand-600" /> Change password
              </h2>
              <Field label="Current password" htmlFor="p-cur" error={errors.currentPassword}>
                <PasswordInput id="p-cur" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" invalid={!!errors.currentPassword} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" htmlFor="p-new" error={errors.newPassword}>
                  <PasswordInput id="p-new" value={newPassword} onChange={setNewPassword} placeholder="At least 6 characters" autoComplete="new-password" invalid={!!errors.newPassword} />
                </Field>
                <Field label="Confirm new password" htmlFor="p-conf" error={errors.confirmPassword}>
                  <PasswordInput id="p-conf" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" invalid={!!errors.confirmPassword} />
                </Field>
              </div>
              <div className="flex justify-end">
                <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
                  {savingPassword && <Spinner />} Update password
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
