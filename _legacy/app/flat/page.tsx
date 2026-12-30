'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Armchair, BedDouble, CheckCircle2, ShieldCheck, Users, Utensils, Home as HomeIcon } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { BookingFlowModal } from '@/components/BookingFlowModal';
import type { Flat, Room, RoomSelectionOption } from '@/lib/types';

const ROOM_HIGHLIGHTS: string[][] = [
  ['Orthopaedic double bed', 'Ensuite bathroom with 24/7 hot water', 'Quiet inverter AC', 'Bedside USB charging'],
  ['Double bed with 400TC linens', '55" 4K smart TV', 'Work desk & fast Wi-Fi', 'Attached bathroom'],
];

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=80',
];

export default function FlatDetailsPage() {
  const [flat, setFlat] = useState<Flat | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [roomOption, setRoomOption] = useState<RoomSelectionOption>('both');

  useEffect(() => {
    fetch('/api/flats')
      .then((r) => r.json())
      .then((d) => d.flat && setFlat(d.flat))
      .catch(() => {});
  }, []);

  const openBooking = (opt: RoomSelectionOption) => {
    setRoomOption(opt);
    setBookingOpen(true);
  };

  const rooms: Partial<Room>[] = flat?.rooms?.length
    ? flat.rooms
    : [
        { id: 1, room_name: 'Room 1', room_type: 'Double Bed Room', capacity: 5, description: 'Spacious master bedroom with ensuite bathroom.' },
        { id: 2, room_name: 'Room 2', room_type: 'Double Bed Room', capacity: 5, description: 'Cosy double bedroom with smart TV.' },
      ];

  const flatName = flat?.flat_name || 'Comfortable 2-Room Flat';
  const capacity = flat?.max_capacity || 10;

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar onOpenBooking={() => openBooking('auto')} />

      <main className="container-page flex-1 py-10">
        <nav className="mb-4 text-sm text-stone-500" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-brand-700">Home</Link> <span className="mx-1.5">/</span> <span className="text-stone-700">The flat</span>
        </nav>

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl font-semibold sm:text-5xl">{flatName}</h1>
            <p className="mt-2 text-stone-600">
              {rooms.length} bedrooms · up to {capacity} guests · private entrance
            </p>
          </div>
          <button type="button" onClick={() => openBooking('auto')} className="btn btn-primary btn-lg">
            Check availability
          </button>
        </div>

        {/* Gallery */}
        <div className="mb-12 grid gap-3 md:grid-cols-3 md:grid-rows-2">
          <div className="overflow-hidden rounded-3xl md:col-span-2 md:row-span-2">
            <img
              src={flat?.image_url || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1600&q=80'}
              alt="Living area"
              className="h-72 w-full object-cover md:h-full"
            />
          </div>
          {rooms.slice(0, 2).map((r, i) => (
            <div key={r.id ?? i} className="hidden overflow-hidden rounded-3xl md:block">
              <img src={r.image_url || FALLBACK_IMAGES[i]} alt={r.room_name} className="h-56 w-full object-cover" />
            </div>
          ))}
        </div>

        <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
          <div className="space-y-12">
            {flat?.description && (
              <section>
                <h2 className="mb-3 text-xl font-semibold">About this place</h2>
                <p className="whitespace-pre-line leading-relaxed text-stone-600">{flat.description}</p>
              </section>
            )}

            <section>
              <h2 className="mb-5 text-xl font-semibold">Bedrooms</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {rooms.slice(0, 2).map((r, i) => {
                  const bookable = !r.status || r.status === 'available';
                  return (
                    <article key={r.id ?? i} className="card overflow-hidden">
                      <img src={r.image_url || FALLBACK_IMAGES[i]} alt={r.room_name} className="h-44 w-full object-cover" />
                      <div className="p-5">
                        <div className="flex items-center justify-between">
                          <p className="eyebrow">{r.room_name}</p>
                          <span className="flex items-center gap-1 text-xs text-stone-500">
                            <Users className="h-3.5 w-3.5" /> {r.capacity ?? 5}
                          </span>
                        </div>
                        <h3 className="mt-1 font-semibold">{r.room_type}</h3>
                        <p className="mt-1.5 text-sm text-stone-600">{r.description}</p>
                        <ul className="mt-3 space-y-1.5 text-sm text-stone-600">
                          {(ROOM_HIGHLIGHTS[i] || []).map((h) => (
                            <li key={h} className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" /> {h}
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          onClick={() => openBooking(i === 0 ? 'room1' : 'room2')}
                          className="btn btn-secondary mt-5 w-full"
                          disabled={!bookable}
                        >
                          {bookable ? `Book ${r.room_name}` : 'Temporarily unavailable'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section>
              <h2 className="mb-5 text-xl font-semibold">Shared spaces</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <Shared icon={Utensils} title="Kitchen" text="Microwave, induction hob, fridge, kettle and cookware." />
                <Shared icon={Armchair} title="Dining & lounge" text="Big dining table and comfy seating for group meals." />
                <Shared icon={ShieldCheck} title="Safe & private" text="Smart lock, CCTV in corridors and emergency support." />
              </div>
            </section>
          </div>

          {/* Sticky booking card */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card card-pad">
              <h2 className="font-semibold">Book this flat</h2>
              <p className="mt-1 text-sm text-stone-500">Choose how you&apos;d like to stay:</p>
              <div className="mt-4 space-y-2">
                <ChoiceButton icon={BedDouble} title="One room" text="Up to 5 guests" onClick={() => openBooking('auto')} />
                <ChoiceButton icon={HomeIcon} title="Whole flat" text={`Up to ${capacity} guests`} onClick={() => openBooking('both')} />
              </div>
              <p className="mt-4 text-xs text-stone-400">Checking availability is free and doesn&apos;t reserve anything.</p>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
      <BookingFlowModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} initialRoomSelection={roomOption} />
    </div>
  );
}

function Shared({ icon: Icon, title, text }: { icon: React.ElementType; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5">
      <Icon className="h-6 w-6 text-brand-600" />
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-stone-500">{text}</p>
    </div>
  );
}

function ChoiceButton({ icon: Icon, title, text, onClick }: { icon: React.ElementType; title: string; text: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-stone-200 p-3 text-left transition hover:border-brand-500 hover:bg-brand-50/50"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Icon className="h-5 w-5" />
      </span>
      <span className="flex-1">
        <span className="block font-semibold text-stone-900">{title}</span>
        <span className="text-sm text-stone-500">{text}</span>
      </span>
      <span className="text-brand-700">→</span>
    </button>
  );
}
