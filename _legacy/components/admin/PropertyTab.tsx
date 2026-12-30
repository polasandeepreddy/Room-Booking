'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, ImageOff, Pencil, Users } from 'lucide-react';
import type { Flat, Room } from '@/lib/types';
import { Alert, Badge, Field, Modal, Spinner, useToast } from '@/components/ui';
import { api, TabHeader } from './shared';

const ROOM_STATUS: Record<Room['status'], { tone: 'green' | 'amber' | 'gray'; label: string; help: string }> = {
  available: { tone: 'green', label: 'Open for booking', help: 'Guests can book this room.' },
  maintenance: { tone: 'amber', label: 'Maintenance', help: 'Hidden from booking while you fix something.' },
  disabled: { tone: 'gray', label: 'Disabled', help: 'Not offered to guests at all.' },
};

function ImagePreview({ src, alt, className = '' }: { src?: string; alt: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (!src || broken) {
    return (
      <div className={`flex items-center justify-center bg-stone-100 text-stone-400 ${className}`}>
        <ImageOff className="h-6 w-6" />
      </div>
    );
  }
  return <img src={src} alt={alt} className={`object-cover ${className}`} onError={() => setBroken(true)} />;
}

export function PropertyTab() {
  const toast = useToast();
  const [flat, setFlat] = useState<Flat | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingFlat, setSavingFlat] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [savingRoom, setSavingRoom] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [f, r] = await Promise.all([api('/api/admin/flats'), api('/api/admin/rooms')]);
      setFlat(f.flat || null);
      setRooms(r.rooms || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveFlat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flat) return;
    setSavingFlat(true);
    try {
      const data = await api('/api/admin/flats', {
        method: 'PUT',
        json: {
          flatName: flat.flat_name,
          description: flat.description,
          maxCapacity: flat.max_capacity,
          status: flat.status,
          imageUrl: flat.image_url,
        },
      });
      if (data.flat) setFlat(data.flat);
      toast.success('Flat details saved. The website is updated.');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingFlat(false);
    }
  };

  const saveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingRoom(true);
    try {
      await api('/api/admin/rooms', {
        method: 'PUT',
        json: {
          id: editing.id,
          roomName: editing.room_name,
          roomType: editing.room_type,
          description: editing.description,
          capacity: editing.capacity,
          status: editing.status,
          imageUrl: editing.image_url,
        },
      });
      toast.success(`${editing.room_name} saved.`);
      setEditing(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingRoom(false);
    }
  };

  if (loading) {
    return (
      <div>
        <TabHeader title="Flat & rooms" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="skeleton h-96 rounded-2xl" />
          <div className="skeleton h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <TabHeader
        title="Flat & rooms"
        description="What you change here appears on the website straight away."
        actions={
          <a href="/flat" target="_blank" rel="noreferrer" className="btn btn-secondary">
            <ExternalLink className="h-4 w-4" /> View on website
          </a>
        }
      />
      {error && <Alert tone="error" className="mb-4">Couldn’t load property details: {error}</Alert>}

      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        {/* Flat */}
        {flat && (
          <form onSubmit={saveFlat} className="card card-pad space-y-4">
            <h2 className="text-base font-semibold">The flat</h2>
            <ImagePreview src={flat.image_url} alt="Flat" className="h-44 w-full rounded-xl" />
            <Field label="Name shown to guests" htmlFor="flat-name">
              <input id="flat-name" className="input" value={flat.flat_name} onChange={(e) => setFlat({ ...flat, flat_name: e.target.value })} required />
            </Field>
            <Field label="Description" htmlFor="flat-desc" hint="Shown in “About this place” on the flat page.">
              <textarea id="flat-desc" rows={4} className="input" value={flat.description} onChange={(e) => setFlat({ ...flat, description: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Maximum guests" htmlFor="flat-cap">
                <input
                  id="flat-cap"
                  type="number"
                  min={1}
                  max={20}
                  className="input"
                  value={flat.max_capacity}
                  onChange={(e) => setFlat({ ...flat, max_capacity: Number(e.target.value) })}
                />
              </Field>
              <Field label="Status" htmlFor="flat-status">
                <select id="flat-status" className="input" value={flat.status} onChange={(e) => setFlat({ ...flat, status: e.target.value as Flat['status'] })}>
                  <option value="active">Open for booking</option>
                  <option value="maintenance">Maintenance (closed)</option>
                </select>
              </Field>
            </div>
            <Field label="Main photo URL" htmlFor="flat-img" hint="Paste a link to an image (https://…).">
              <input id="flat-img" type="url" className="input" value={flat.image_url || ''} onChange={(e) => setFlat({ ...flat, image_url: e.target.value })} placeholder="https://" />
            </Field>
            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={savingFlat}>
                {savingFlat && <Spinner />} Save flat details
              </button>
            </div>
          </form>
        )}

        {/* Rooms */}
        <div className="space-y-4">
          <h2 className="text-base font-semibold">Rooms</h2>
          {rooms.map((r) => {
            const st = ROOM_STATUS[r.status] || ROOM_STATUS.available;
            return (
              <div key={r.id} className="card flex gap-4 p-4">
                <ImagePreview src={r.image_url} alt={r.room_name} className="h-24 w-28 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-stone-900">{r.room_name}</h3>
                    <Badge tone={st.tone} dot>{st.label}</Badge>
                  </div>
                  <p className="text-sm text-stone-500">{r.room_type}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-stone-500">{r.description}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-stone-500">
                    <Users className="h-3.5 w-3.5" /> Up to {r.capacity} guests
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => setEditing({ ...r })}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.room_name}` : ''}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)} disabled={savingRoom}>
              Cancel
            </button>
            <button type="submit" form="room-form" className="btn btn-primary" disabled={savingRoom}>
              {savingRoom && <Spinner />} Save room
            </button>
          </>
        }
      >
        {editing && (
          <form id="room-form" onSubmit={saveRoom} className="grid gap-4 sm:grid-cols-2">
            <Field label="Room name" htmlFor="r-name">
              <input id="r-name" className="input" value={editing.room_name} onChange={(e) => setEditing({ ...editing, room_name: e.target.value })} required />
            </Field>
            <Field label="Room type" htmlFor="r-type">
              <input id="r-type" className="input" value={editing.room_type} onChange={(e) => setEditing({ ...editing, room_type: e.target.value })} placeholder="e.g. Double Bed Room" />
            </Field>
            <Field label="Description" htmlFor="r-desc" className="sm:col-span-2">
              <textarea id="r-desc" rows={3} className="input" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Field>
            <Field label="Maximum guests" htmlFor="r-cap">
              <input id="r-cap" type="number" min={1} max={10} className="input" value={editing.capacity} onChange={(e) => setEditing({ ...editing, capacity: Number(e.target.value) })} />
            </Field>
            <Field label="Status" htmlFor="r-status" hint={ROOM_STATUS[editing.status]?.help}>
              <select id="r-status" className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as Room['status'] })}>
                <option value="available">Open for booking</option>
                <option value="maintenance">Maintenance</option>
                <option value="disabled">Disabled</option>
              </select>
            </Field>
            <Field label="Photo URL" htmlFor="r-img" className="sm:col-span-2">
              <input id="r-img" type="url" className="input" value={editing.image_url || ''} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} placeholder="https://" />
            </Field>
            <ImagePreview src={editing.image_url} alt="Preview" className="h-40 w-full rounded-xl sm:col-span-2" />
          </form>
        )}
      </Modal>
    </div>
  );
}
