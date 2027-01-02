'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// The browser offers installation once, often before login has finished and any
// install button is on screen, so keep the offer until a button needs it.
let savedOffer: BIPEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    savedOffer = e as BIPEvent;
  });
  window.addEventListener('appinstalled', () => (savedOffer = null));
}

/** Registers the service worker once (offline shell + faster repeat visits). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}

/** "Install app" button — Android/desktop prompt, or a hint for iPhone users. */
export function InstallButton() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [showIosHint, setShowIosHint] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
    if (standalone) return setInstalled(true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setEvt(savedOffer);
    const onPrompt = (e: Event) => setEvt(e as BIPEvent);
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || (!evt && !ios)) return null;

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={async () => {
          if (evt) {
            await evt.prompt();
            await evt.userChoice.catch(() => {});
            savedOffer = null; // an offer can be used only once
            setEvt(null);
          } else setShowIosHint(true);
        }}
      >
        <Download className="h-4 w-4" /> Install app
      </button>
      {showIosHint && (
        <div className="fixed inset-x-3 bottom-3 z-50 animate-slide-up rounded-2xl bg-stone-900 p-4 text-sm text-white shadow-lift" role="dialog">
          <button type="button" className="absolute right-2 top-2 rounded p-1 text-white/60" onClick={() => setShowIosHint(false)} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
          <p className="pr-6">
            Tap <Share className="inline h-4 w-4" /> <strong>Share</strong> in Safari, then <strong>Add to Home Screen</strong>.
          </p>
        </div>
      )}
    </>
  );
}
