import React from 'react';
import Link from 'next/link';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from '@/components/ui';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-stone-200 bg-white">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-2">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-stone-500">
            A clean, comfortable and secure flat with two double bedrooms, a kitchen and a dining area — for up to 10 guests.
          </p>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold text-stone-900">Explore</h4>
          <ul className="space-y-2 text-sm text-stone-500">
            <li><Link href="/flat" className="hover:text-brand-700">The flat & rooms</Link></li>
            <li><Link href="/#facilities" className="hover:text-brand-700">Amenities</Link></li>
            <li><Link href="/booking" className="hover:text-brand-700">Book a stay</Link></li>
            <li><Link href="/my-bookings" className="hover:text-brand-700">My bookings</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-sm font-semibold text-stone-900">Contact</h4>
          <ul className="space-y-2.5 text-sm text-stone-500">
            <li className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-brand-600" />
              <a href="tel:+919876543210" className="hover:text-brand-700">+91 98765 43210</a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-brand-600" />
              <a href="mailto:contact@hotel.com" className="hover:text-brand-700">contact@hotel.com</a>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span>Flat 402, Greenfield Residency, City Center, Sector 18</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-stone-100">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-5 text-xs text-stone-400 sm:flex-row">
          <p>© {new Date().getFullYear()} The Flat. All rights reserved.</p>
          <Link href="/admin/login" className="hover:text-stone-600">Host login</Link>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
