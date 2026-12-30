'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ShieldCheck, Clock, BadgeCheck } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { BookingWizard } from '@/components/BookingWizard';
import type { RoomSelectionOption } from '@/lib/types';

function BookingContent() {
  const params = useSearchParams();
  const room = params.get('room');
  const initial: RoomSelectionOption = room === 'room1' || room === 'room2' || room === 'both' ? room : 'auto';

  return (
    <main className="container-page flex-1 py-10">
      <nav className="mb-4 text-sm text-stone-500" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand-700">Home</Link> <span className="mx-1.5">/</span> <span className="text-stone-700">Book a stay</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="card card-pad sm:p-8">
          <h1 className="font-display text-3xl font-semibold">Book your stay</h1>
          <p className="mb-6 mt-1 text-sm text-stone-500">Pick your dates — we&apos;ll show what&apos;s free in real time.</p>
          <BookingWizard variant="page" initialRoomSelection={initial} />
        </div>

        <aside className="space-y-4">
          <div className="card overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80"
              alt="Living area of the flat"
              className="h-40 w-full object-cover"
            />
            <div className="p-5">
              <h2 className="font-semibold">Comfortable 2-room flat</h2>
              <p className="mt-1 text-sm text-stone-500">2 double bedrooms · kitchen · lounge · up to 10 guests</p>
            </div>
          </div>
          <ul className="card card-pad space-y-3 text-sm text-stone-600">
            <li className="flex gap-3"><BadgeCheck className="h-5 w-5 shrink-0 text-brand-600" /> Instant confirmation with a booking reference</li>
            <li className="flex gap-3"><Clock className="h-5 w-5 shrink-0 text-brand-600" /> Book by the hour — only the exact time you choose is reserved</li>
            <li className="flex gap-3"><ShieldCheck className="h-5 w-5 shrink-0 text-brand-600" /> Cancel any upcoming booking from &quot;My bookings&quot;</li>
          </ul>
        </aside>
      </div>
    </main>
  );
}

export default function BookingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <Suspense fallback={<div className="flex-1" />}>
        <BookingContent />
      </Suspense>
      <Footer />
    </div>
  );
}
