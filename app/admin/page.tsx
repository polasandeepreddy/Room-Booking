'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, ExternalLink, Inbox, LogOut, Settings, Users } from 'lucide-react';
import { Alert, Logo, PageLoader } from '@/components/ui';
import { AdminLogin } from '@/components/admin/AdminLogin';
import { RequestsPanel } from '@/components/admin/RequestsPanel';
import { CalendarPanel } from '@/components/admin/CalendarPanel';
import { SettingsPanel } from '@/components/admin/SettingsPanel';
import { TeamPanel } from '@/components/admin/TeamPanel';
import { firebaseConfigured } from '@/lib/firebase';
import { adminSignOut, watchAdminSession, type AdminSession } from '@/lib/admin';
import { subscribeBookings, subscribeSettings } from '@/lib/booking';
import type { AdminProfile, Booking, SiteSettings } from '@/lib/types';

type Tab = 'requests' | 'calendar' | 'settings' | 'team';

export default function AdminPage() {
  const [session, setSession] = useState<AdminSession>({ state: 'loading' });

  useEffect(() => {
    if (!firebaseConfigured) return;
    return watchAdminSession(setSession);
  }, []);

  if (!firebaseConfigured) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <Alert tone="warning" title="Firebase isn’t configured">
          Add your Firebase web config to .env.local (see SETUP.md), then rebuild.
        </Alert>
      </div>
    );
  }
  if (session.state === 'loading') return <PageLoader />;
  if (session.state === 'signed-out') return <AdminLogin />;
  if (session.state === 'not-admin') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
        <Alert tone="warning" title="No admin access">
          {session.user.email} is signed in but isn’t an admin. Ask the owner to add you from the Team tab.
        </Alert>
        <button type="button" className="btn btn-secondary mt-4" onClick={() => adminSignOut()}>
          Log out
        </button>
      </div>
    );
  }
  return <Dashboard me={session.profile} />;
}

function Dashboard({ me }: { me: AdminProfile }) {
  const [tab, setTab] = useState<Tab>('requests');
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => subscribeSettings(setSettings, (e) => setError(e.message)), []);
  useEffect(() => subscribeBookings(setBookings, (e) => setError(e.message)), []);

  useEffect(() => {
    const fromHash = window.location.hash.replace('#', '') as Tab;
    if (['requests', 'calendar', 'settings', 'team'].includes(fromHash)) setTab(fromHash);
  }, []);
  useEffect(() => {
    history.replaceState(null, '', `#${tab}`);
  }, [tab]);

  const pending = bookings?.filter((b) => b.status === 'pending').length || 0;
  useEffect(() => {
    document.title = pending ? `(${pending}) Requests · Admin` : 'Admin';
  }, [pending]);

  const tabs: { id: Tab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'requests', label: 'Requests', icon: Inbox, badge: pending },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'team', label: 'Team', icon: Users },
  ];

  return (
    <div className="min-h-screen bg-sand-50 pb-20 sm:pb-8">
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Logo href="/admin/" name={settings?.propertyName} subtitle="Admin" />
          <div className="flex items-center gap-1">
            <span className="hidden text-sm text-stone-500 sm:inline">Hi, {me.name.split(' ')[0]}</span>
            <Link href="/" className="btn-icon" aria-label="Open guest page" title="Guest page">
              <ExternalLink className="h-5 w-5" />
            </Link>
            <button type="button" className="btn-icon" onClick={() => adminSignOut()} aria-label="Log out" title="Log out">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
        <nav className="mx-auto hidden max-w-5xl gap-1 px-4 sm:flex">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === t.id ? 'border-brand-700 text-brand-800' : 'border-transparent text-stone-500 hover:text-stone-800'}`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
              {!!t.badge && <span className="rounded-full bg-amber-100 px-1.5 text-xs text-amber-800">{t.badge}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        {error && (
          <Alert tone="error" className="mb-4" title="Connection problem">
            {error}
          </Alert>
        )}
        {!settings || !bookings ? (
          <PageLoader />
        ) : tab === 'requests' ? (
          <RequestsPanel bookings={bookings} me={me} settings={settings} />
        ) : tab === 'calendar' ? (
          <CalendarPanel bookings={bookings} settings={settings} />
        ) : tab === 'settings' ? (
          <SettingsPanel settings={settings} />
        ) : (
          <TeamPanel me={me} />
        )}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${tab === t.id ? 'text-brand-700' : 'text-stone-500'}`}>
            <t.icon className="h-5 w-5" />
            {t.label}
            {!!t.badge && <span className="absolute right-[26%] top-1 min-w-[18px] rounded-full bg-amber-500 px-1 text-[10px] leading-[18px] text-white">{t.badge}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
