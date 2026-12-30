'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Field, Spinner, useToast } from '@/components/ui';
import { saveSettings } from '@/lib/admin';
import type { SiteSettings } from '@/lib/types';

export function SettingsPanel({ settings }: { settings: SiteSettings }) {
  const toast = useToast();
  const [s, setS] = useState<SiteSettings>(settings);
  const [rules, setRules] = useState(settings.houseRules.join('\n'));
  const [photos, setPhotos] = useState(settings.photos.join('\n'));
  const [amenities, setAmenities] = useState(settings.amenities.join('\n'));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setS(settings);
    setRules(settings.houseRules.join('\n'));
    setPhotos(settings.photos.join('\n'));
    setAmenities(settings.amenities.join('\n'));
  }, [settings]);

  const up = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || min)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (s.oneRoomMaxGuests >= s.maxGuests) return toast.error('“One bedroom up to” must be less than the maximum guests.');
    setSaving(true);
    try {
      const lines = (v: string) => v.split('\n').map((r) => r.trim()).filter(Boolean);
      await saveSettings({ ...s, houseRules: lines(rules), photos: lines(photos), amenities: lines(amenities) });
      toast.success('Settings saved — the guest page is updated.');
    } catch (err: any) {
      toast.error(`Couldn’t save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <Section title="Property" description="Shown on the guest page and in every email.">
        <Field label="Name" htmlFor="s-name">
          <input id="s-name" className="input" value={s.propertyName} onChange={(e) => up('propertyName', e.target.value)} />
        </Field>
        <Field label="Headline" htmlFor="s-tag">
          <input id="s-tag" className="input" value={s.tagline} onChange={(e) => up('tagline', e.target.value)} />
        </Field>
        <Field label="Address" htmlFor="s-addr" className="sm:col-span-2" hint="Sent to guests in the confirmation email.">
          <textarea id="s-addr" rows={2} className="input" value={s.address} onChange={(e) => up('address', e.target.value)} />
        </Field>
        <Field label="Google Maps link" htmlFor="s-map" optional>
          <input id="s-map" className="input" value={s.mapUrl} onChange={(e) => up('mapUrl', e.target.value)} placeholder="https://maps.app.goo.gl/…" />
        </Field>
        <Field label="Contact phone" htmlFor="s-phone" optional>
          <input id="s-phone" type="tel" className="input" value={s.contactPhone} onChange={(e) => up('contactPhone', e.target.value)} placeholder="+91 98765 43210" />
        </Field>
        <Field label="Contact email" htmlFor="s-email" optional className="sm:col-span-2" hint="Guests who reply to our emails reach this address.">
          <input id="s-email" type="email" className="input" value={s.contactEmail} onChange={(e) => up('contactEmail', e.target.value)} />
        </Field>
      </Section>

      <Section title="Photos & amenities" description="Use real photos of the flat — the first photo is the large picture at the top.">
        <Field label="Photo links" htmlFor="s-photos" hint="One image URL per line (e.g. from Google Photos “copy image address”, or upload to any image host)." className="sm:col-span-2">
          <textarea id="s-photos" rows={4} className="input font-mono text-xs" value={photos} onChange={(e) => setPhotos(e.target.value)} />
        </Field>
        <Field label="Amenities" htmlFor="s-amen" hint="One per line, e.g. Hot water, Wi-Fi, Parking." className="sm:col-span-2">
          <textarea id="s-amen" rows={4} className="input" value={amenities} onChange={(e) => setAmenities(e.target.value)} />
        </Field>
      </Section>

      <Section title="Rooms & guests" description="Rooms are assigned automatically from the group size.">
        <Field label={`${s.roomNames.room1} name`} htmlFor="s-r1">
          <input id="s-r1" className="input" value={s.roomNames.room1} onChange={(e) => up('roomNames', { ...s.roomNames, room1: e.target.value })} />
        </Field>
        <Field label={`${s.roomNames.room2} name`} htmlFor="s-r2">
          <input id="s-r2" className="input" value={s.roomNames.room2} onChange={(e) => up('roomNames', { ...s.roomNames, room2: e.target.value })} />
        </Field>
        <Field label="One bedroom for groups up to" htmlFor="s-one" hint={`${s.oneRoomMaxGuests + 1}+ people get the whole flat.`}>
          <input id="s-one" type="number" min={1} className="input" value={s.oneRoomMaxGuests} onChange={(e) => up('oneRoomMaxGuests', num(e.target.value, 1, 29))} />
        </Field>
        <Field label="Maximum guests" htmlFor="s-max">
          <input id="s-max" type="number" min={2} className="input" value={s.maxGuests} onChange={(e) => up('maxGuests', num(e.target.value, 2, 30))} />
        </Field>
        <Field label="Longest stay (nights)" htmlFor="s-nights">
          <input id="s-nights" type="number" min={1} className="input" value={s.maxNights} onChange={(e) => up('maxNights', num(e.target.value, 1, 31))} />
        </Field>
        <Field label="Book up to (days ahead)" htmlFor="s-window">
          <input id="s-window" type="number" min={7} className="input" value={s.bookingWindowDays} onChange={(e) => up('bookingWindowDays', num(e.target.value, 7, 365))} />
        </Field>
        <Field label="Usual check-in time" htmlFor="s-in">
          <input id="s-in" type="time" className="input" value={s.defaultCheckInTime} onChange={(e) => up('defaultCheckInTime', e.target.value)} />
        </Field>
        <Field label="Usual check-out time" htmlFor="s-out">
          <input id="s-out" type="time" className="input" value={s.defaultCheckOutTime} onChange={(e) => up('defaultCheckOutTime', e.target.value)} />
        </Field>
        <Field label="House rules" htmlFor="s-rules" hint="One rule per line." className="sm:col-span-2">
          <textarea id="s-rules" rows={4} className="input" value={rules} onChange={(e) => setRules(e.target.value)} />
        </Field>
      </Section>

      <Section title="Donation (optional)" description="Shows a UPI button for voluntary room-maintenance support.">
        <label className="flex items-center gap-3 sm:col-span-2">
          <input type="checkbox" className="h-5 w-5 rounded accent-brand-700" checked={s.donation.enabled} onChange={(e) => up('donation', { ...s.donation, enabled: e.target.checked })} />
          <span className="text-sm font-medium">Show the donation button</span>
        </label>
        <Field label="UPI ID" htmlFor="s-upi" hint="e.g. name@okaxis">
          <input id="s-upi" className="input" value={s.donation.upiId} onChange={(e) => up('donation', { ...s.donation, upiId: e.target.value.trim() })} />
        </Field>
        <Field label="Name shown in UPI app" htmlFor="s-payee">
          <input id="s-payee" className="input" value={s.donation.payeeName} onChange={(e) => up('donation', { ...s.donation, payeeName: e.target.value })} />
        </Field>
        <Field label="Note to guests" htmlFor="s-dnote" className="sm:col-span-2">
          <textarea id="s-dnote" rows={3} className="input" value={s.donation.note} onChange={(e) => up('donation', { ...s.donation, note: e.target.value })} />
        </Field>
      </Section>

      <div className="sticky bottom-0 -mx-4 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={saving}>
          {saving ? <Spinner /> : <Save className="h-4 w-4" />} Save settings
        </button>
      </div>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="card card-pad">
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-stone-500">{description}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
