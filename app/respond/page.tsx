'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, HeartHandshake, XCircle } from 'lucide-react';
import { Alert, Logo, PageLoader, Spinner } from '@/components/ui';
import { guestRespond } from '@/lib/booking';
import type { GuestResponse } from '@/lib/types';

/**
 * Landing page for the buttons in reminder emails:
 *   /respond/?b=<bookingId>&t=<token>&a=coming|cancel
 * Nothing happens until the guest taps the button here, so email link
 * scanners that "click" links can't cancel a booking by accident.
 */
export default function RespondPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Respond />
    </Suspense>
  );
}

function Respond() {
  const params = useSearchParams();
  const bookingId = params.get('b') || '';
  const token = params.get('t') || '';
  const initial: GuestResponse = params.get('a') === 'cancel' ? 'cant_come' : 'coming';
  const ref = params.get('r') || '';

  const [answer, setAnswer] = useState<GuestResponse>(initial);
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const valid = bookingId.length > 5 && token.length >= 32;

  const send = async () => {
    setState('saving');
    setError('');
    try {
      await guestRespond(bookingId, token, answer);
      setState('done');
    } catch (e: any) {
      setState('error');
      setError(
        e?.code === 'permission-denied' || e?.code === 'not-found'
          ? 'This booking can’t be changed any more — it may already be cancelled, or the link is out of date. Please contact the host.'
          : `Couldn’t save your answer (${e?.message || 'network error'}). Please try again.`
      );
    }
  };

  return (
    <div className="min-h-screen bg-sand-50">
      <header className="border-b border-stone-200/70 bg-white">
        <div className="mx-auto max-w-lg px-4 py-3">
          <Logo />
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-8">
        {!valid ? (
          <Alert tone="error" title="This link is incomplete">
            Please open the button directly from your email, or contact the host.
          </Alert>
        ) : state === 'done' ? (
          <div className="card card-pad text-center">
            {answer === 'coming' ? (
              <>
                <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
                <h1 className="mt-4 font-display text-2xl font-semibold">Thank you — see you soon!</h1>
                <p className="mt-2 text-sm text-stone-600">We’ve noted that you’re coming. Daily reminders stop now; you’ll get one last message the day before check-in.</p>
              </>
            ) : (
              <>
                <HeartHandshake className="mx-auto h-14 w-14 text-brand-600" />
                <h1 className="mt-4 font-display text-2xl font-semibold">Booking cancelled</h1>
                <p className="mt-2 text-sm text-stone-600">Thank you for letting us know. The dates are now open for other devotees, and the hosts have been told.</p>
              </>
            )}
            <Link href="/" className="btn btn-secondary mt-6">
              Back to the booking page
            </Link>
          </div>
        ) : (
          <div className="card card-pad">
            <h1 className="font-display text-2xl font-semibold">Are you still coming?</h1>
            {ref && <p className="mt-1 text-sm text-stone-500">Booking {ref}</p>}
            <div className="mt-5 grid gap-3">
              <Choice selected={answer === 'coming'} onClick={() => setAnswer('coming')} icon={CheckCircle2} tone="green" title="I’m coming" text="Stop the daily reminders. We’ll send one final note the day before." />
              <Choice selected={answer === 'cant_come'} onClick={() => setAnswer('cant_come')} icon={XCircle} tone="red" title="I can’t come" text="Cancel my booking and release the dates for others." />
            </div>
            {state === 'error' && (
              <Alert tone="error" className="mt-4">
                {error}
              </Alert>
            )}
            <button type="button" onClick={send} disabled={state === 'saving'} className={`btn btn-lg mt-5 w-full ${answer === 'coming' ? 'btn-primary' : 'btn-danger'}`}>
              {state === 'saving' && <Spinner />}
              {answer === 'coming' ? 'Confirm — I’m coming' : 'Confirm — cancel my booking'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

function Choice({ selected, onClick, icon: Icon, tone, title, text }: { selected: boolean; onClick: () => void; icon: React.ElementType; tone: 'green' | 'red'; title: string; text: string }) {
  const ring = selected ? (tone === 'green' ? 'border-emerald-500 bg-emerald-50' : 'border-rose-500 bg-rose-50') : 'border-stone-200 bg-white hover:border-stone-300';
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors ${ring}`}>
      <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${tone === 'green' ? 'text-emerald-600' : 'text-rose-600'}`} />
      <span>
        <span className="block font-semibold text-stone-900">{title}</span>
        <span className="block text-sm text-stone-600">{text}</span>
      </span>
    </button>
  );
}
