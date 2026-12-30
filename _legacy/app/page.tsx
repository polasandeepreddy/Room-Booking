'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BedDouble, CalendarCheck, CalendarSearch, Home as HomeIcon, MapPin, ShieldCheck, Star, Users, Wifi } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FacilityIcon } from '@/components/FacilityIcon';
import { BookingFlowModal } from '@/components/BookingFlowModal';
import type { Facility, Room, RoomSelectionOption } from '@/lib/types';

const FALLBACK_ROOMS: Partial<Room>[] = [
  {
    id: 1,
    room_name: 'Room 1',
    room_type: 'Double Bed Room',
    capacity: 5,
    status: 'available',
    description: 'Spacious master bedroom with a plush double bed, ensuite bathroom with hot water, quiet AC and bedside USB charging.',
    image_url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 2,
    room_name: 'Room 2',
    room_type: 'Double Bed Room',
    capacity: 5,
    status: 'available',
    description: 'Cosy double bedroom with fresh linens, AC, attached bathroom, a work desk and a 55" smart TV.',
    image_url: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
  },
];

export default function HomePage() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [roomOption, setRoomOption] = useState<RoomSelectionOption>('auto');
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loadingFacilities, setLoadingFacilities] = useState(true);
  const [rooms, setRooms] = useState<Partial<Room>[]>(FALLBACK_ROOMS);

  useEffect(() => {
    fetch('/api/facilities')
      .then((r) => r.json())
      .then((d) => d.facilities && setFacilities(d.facilities))
      .catch(() => {})
      .finally(() => setLoadingFacilities(false));

    fetch('/api/flats')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.flat?.rooms) && d.flat.rooms.length) setRooms(d.flat.rooms);
      })
      .catch(() => {});
  }, []);

  const openBooking = (opt: RoomSelectionOption) => {
    setRoomOption(opt);
    setBookingOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar onOpenBooking={() => openBooking('auto')} />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="container-page grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-20">
          <div className="animate-slide-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-600/15">
              <Star className="h-3.5 w-3.5 fill-sun-400 text-sun-400" /> Private flat · instant confirmation
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              A comfortable home,
              <br />
              <span className="text-brand-700">ready when you are.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-stone-600">
              Two double bedrooms, a full kitchen and a cosy lounge. Book one room or the whole flat — by the night or by the hour.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => openBooking('auto')} className="btn btn-primary btn-lg">
                <CalendarSearch className="h-5 w-5" /> Check availability
              </button>
              <a href="#rooms" className="btn btn-secondary btn-lg">
                See the rooms <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-stone-200 pt-6">
              <Fact icon={BedDouble} value="2" label="Double rooms" />
              <Fact icon={Users} value="10" label="Guests max" />
              <Fact icon={ShieldCheck} value="24/7" label="Security" />
            </dl>
          </div>

          <div className="relative">
            <div className="aspect-[4/3] overflow-hidden rounded-3xl shadow-lift lg:aspect-[5/5]">
              <img
                src="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1400&q=85"
                alt="Bright living room of the flat with sofa and plants"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-5 left-5 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lift sm:left-8">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Wifi className="h-5 w-5" />
              </span>
              <div className="text-sm">
                <p className="font-semibold text-stone-900">Fast Wi-Fi & AC</p>
                <p className="text-stone-500">in every room</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-y border-stone-200 bg-white">
        <div className="container-page grid gap-6 py-10 sm:grid-cols-3">
          <Step n={1} icon={CalendarSearch} title="Pick your dates" text="See which rooms are free for the exact hours you need." />
          <Step n={2} icon={BedDouble} title="Choose a room" text="One room for up to 5, or the whole flat for up to 10." />
          <Step n={3} icon={CalendarCheck} title="You're booked" text="Get a booking reference instantly. Manage it anytime." />
        </div>
      </section>

      {/* ROOMS */}
      <section id="rooms" className="scroll-mt-20 py-16 sm:py-20">
        <div className="container-page">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow">Where you&apos;ll sleep</p>
              <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Choose your room</h2>
            </div>
            <Link href="/flat" className="text-sm font-semibold text-brand-700 hover:underline">
              Full flat details →
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {rooms.slice(0, 2).map((room, idx) => {
              const opt: RoomSelectionOption = idx === 0 ? 'room1' : 'room2';
              const bookable = !room.status || room.status === 'available';
              return (
                <article key={room.id ?? idx} className="card group overflow-hidden">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <img
                      src={room.image_url || FALLBACK_ROOMS[idx]?.image_url}
                      alt={`${room.room_name} — ${room.room_type}`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-stone-800 shadow-sm">
                      Up to {room.capacity ?? 5} guests
                    </span>
                  </div>
                  <div className="p-6">
                    <p className="eyebrow">{room.room_name}</p>
                    <h3 className="mt-1 text-xl font-semibold">{room.room_type}</h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-stone-600">{room.description}</p>
                    <div className="mt-5 flex items-center justify-between">
                      <span className={`text-sm font-medium ${bookable ? 'text-emerald-700' : 'text-stone-400'}`}>
                        {bookable ? '● Open for booking' : 'Temporarily unavailable'}
                      </span>
                      <button type="button" className="btn btn-primary" onClick={() => openBooking(opt)} disabled={!bookable}>
                        Book {room.room_name}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-5 rounded-3xl bg-brand-800 p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <HomeIcon className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-xl font-semibold text-white">Travelling as a group?</h3>
                <p className="mt-1 max-w-xl text-sm text-white/75">
                  Book the whole flat — both bedrooms, kitchen and dining lounge — for up to 10 guests.
                </p>
              </div>
            </div>
            <button type="button" onClick={() => openBooking('both')} className="btn btn-lg shrink-0 bg-white text-brand-800 hover:bg-brand-50">
              Book the whole flat
            </button>
          </div>
        </div>
      </section>

      {/* AMENITIES */}
      <section id="facilities" className="scroll-mt-20 border-t border-stone-200 bg-white py-16 sm:py-20">
        <div className="container-page">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <p className="eyebrow">Amenities</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Everything you need</h2>
            <p className="mt-3 text-stone-600">Thoughtful comforts and safety features, kept up to date by your host.</p>
          </div>

          {loadingFacilities ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="skeleton h-28" />
              ))}
            </div>
          ) : facilities.length === 0 ? (
            <p className="text-center text-sm text-stone-500">Amenities will be listed here soon.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {facilities.map((f) => (
                <div key={f.id} className="rounded-2xl border border-stone-200 bg-sand-50 p-5 transition-colors hover:border-brand-200 hover:bg-brand-50/40">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
                    <FacilityIcon name={f.icon} className="h-5 w-5" />
                  </span>
                  <h3 className="font-semibold">{f.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-stone-500">{f.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 sm:py-20">
        <div className="container-page">
          <div className="card flex flex-col items-center px-6 py-12 text-center sm:px-12">
            <MapPin className="h-8 w-8 text-brand-600" />
            <h2 className="mt-4 font-display text-3xl font-semibold sm:text-4xl">Ready to plan your stay?</h2>
            <p className="mt-3 max-w-xl text-stone-600">Check live availability and confirm in about a minute — no phone calls needed.</p>
            <button type="button" onClick={() => openBooking('auto')} className="btn btn-primary btn-lg mt-8">
              <CalendarSearch className="h-5 w-5" /> Check availability
            </button>
          </div>
        </div>
      </section>

      <Footer />

      <BookingFlowModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} initialRoomSelection={roomOption} />
    </div>
  );
}

function Fact({ icon: Icon, value, label }: { icon: React.ElementType; value: string; label: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd>
        <Icon className="mb-2 h-5 w-5 text-brand-600" />
        <span className="block text-2xl font-semibold text-stone-900">{value}</span>
        <span className="text-sm text-stone-500">{label}</span>
      </dd>
    </div>
  );
}

function Step({ n, icon: Icon, title, text }: { n: number; icon: React.ElementType; title: string; text: string }) {
  return (
    <div className="flex items-start gap-4">
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <Icon className="h-5 w-5" />
        <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-[10px] font-bold text-white">{n}</span>
      </span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-0.5 text-sm text-stone-500">{text}</p>
      </div>
    </div>
  );
}
