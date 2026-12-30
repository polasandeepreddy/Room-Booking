'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { CalendarCheck, LayoutDashboard, LogOut, Menu, User, X, ChevronDown, CalendarPlus } from 'lucide-react';
import { Avatar, Logo } from '@/components/ui';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/flat', label: 'The flat' },
  { href: '/#facilities', label: 'Amenities' },
];

export function Navbar({ onOpenBooking }: { onOpenBooking?: () => void }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the account menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  // Close menus when the route changes
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const name = user?.fullName || user?.full_name || '';
  const isActive = (href: string) => !href.includes('#') && (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const bookClass = 'btn btn-primary';
  const bookInner = (
    <>
      <CalendarPlus className="h-4 w-4" />
      Book a stay
    </>
  );

  const renderBook = (extra = '') =>
    onOpenBooking ? (
      <button type="button" onClick={onOpenBooking} className={`${bookClass} ${extra}`}>
        {bookInner}
      </button>
    ) : (
      <Link href="/booking" className={`${bookClass} ${extra}`}>
        {bookInner}
      </Link>
    );

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-white/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        {/* Desktop links */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive(l.href) ? 'text-brand-700' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              {l.label}
            </Link>
          ))}
          {user && (
            <Link
              href="/my-bookings"
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname === '/my-bookings' ? 'text-brand-700' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              My bookings
            </Link>
          )}
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-stone-200 bg-white py-1 pl-1 pr-3 text-sm font-medium text-stone-700 transition hover:border-stone-300"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar name={name} size="sm" />
                <span className="max-w-[120px] truncate">{name.split(' ')[0] || 'Account'}</span>
                <ChevronDown className="h-4 w-4 text-stone-400" />
              </button>

              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-60 animate-fade-in overflow-hidden rounded-xl border border-stone-200 bg-white py-1.5 shadow-lift">
                  <div className="border-b border-stone-100 px-4 py-2.5">
                    <p className="truncate text-sm font-semibold text-stone-900">{name}</p>
                    <p className="truncate text-xs text-stone-500">{user.email}</p>
                  </div>
                  <MenuLink href="/my-bookings" icon={CalendarCheck}>My bookings</MenuLink>
                  <MenuLink href="/profile" icon={User}>Profile & password</MenuLink>
                  {user.role === 'admin' && (
                    <MenuLink href="/admin" icon={LayoutDashboard}>Admin dashboard</MenuLink>
                  )}
                  <div className="my-1 border-t border-stone-100" />
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost">
                Log in
              </Link>
              <Link href="/register" className="btn btn-secondary">
                Sign up
              </Link>
            </>
          )}
          {renderBook()}
        </div>

        {/* Mobile */}
        <div className="flex items-center gap-1 md:hidden">
          {renderBook('btn-sm')}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="btn-icon"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="animate-fade-in border-t border-stone-200 bg-white md:hidden">
          <nav className="container-page space-y-1 py-3" aria-label="Mobile">
            {NAV_LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2.5 text-base font-medium text-stone-700 hover:bg-stone-100">
                {l.label}
              </Link>
            ))}
            {user && (
              <>
                <Link href="/my-bookings" className="block rounded-lg px-3 py-2.5 text-base font-medium text-stone-700 hover:bg-stone-100">My bookings</Link>
                <Link href="/profile" className="block rounded-lg px-3 py-2.5 text-base font-medium text-stone-700 hover:bg-stone-100">Profile</Link>
                {user.role === 'admin' && (
                  <Link href="/admin" className="block rounded-lg px-3 py-2.5 text-base font-medium text-brand-700 hover:bg-brand-50">Admin dashboard</Link>
                )}
              </>
            )}
          </nav>
          <div className="container-page border-t border-stone-100 py-4">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={name} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-stone-900">{name}</p>
                    <p className="truncate text-xs text-stone-500">{user.email}</p>
                  </div>
                </div>
                <button type="button" onClick={() => logout()} className="btn btn-danger-soft btn-sm">
                  <LogOut className="h-4 w-4" /> Log out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" className="btn btn-secondary">Log in</Link>
                <Link href="/register" className="btn btn-primary">Sign up</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function MenuLink({ href, icon: Icon, children }: { href: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <Link href={href} role="menuitem" className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50 hover:text-stone-900">
      <Icon className="h-4 w-4 text-stone-400" />
      {children}
    </Link>
  );
}

export default Navbar;
