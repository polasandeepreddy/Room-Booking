'use client';

import React, { useState } from 'react';
import { Copy, Heart, Check } from 'lucide-react';
import type { SiteSettings } from '@/lib/types';

/** Optional UPI donation towards room maintenance. The site never handles money. */
export function DonationCard({ settings, compact = false }: { settings: SiteSettings; compact?: boolean }) {
  const d = settings.donation;
  const [copied, setCopied] = useState(false);
  if (!d.enabled || !d.upiId) return null;

  const link = `upi://pay?${new URLSearchParams({
    pa: d.upiId,
    pn: d.payeeName || settings.propertyName,
    cu: 'INR',
    tn: 'Room maintenance donation',
  }).toString()}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(d.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <section className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 text-white shadow-lift ${compact ? 'p-5' : 'p-6 sm:p-7'}`} aria-labelledby="donate-title">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sun-400/20 blur-3xl" />
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sun-400 text-brand-950">
          <Heart className="h-5 w-5" fill="currentColor" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sun-300">Optional</p>
          <h2 id="donate-title" className="mt-0.5 font-display text-xl font-semibold">
            Support room maintenance
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/75">{d.note}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a href={link} className="btn btn-sm bg-sun-400 font-semibold text-brand-950 hover:bg-sun-300">
              <Heart className="h-4 w-4" /> Donate with UPI
            </a>
            <button type="button" onClick={copy} className="btn btn-sm bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15">
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : d.upiId}
            </button>
          </div>
          <p className="mt-3 text-xs text-white/50">Opens GPay, PhonePe, Paytm or any UPI app on your phone. Your booking never depends on a donation.</p>
        </div>
      </div>
    </section>
  );
}
