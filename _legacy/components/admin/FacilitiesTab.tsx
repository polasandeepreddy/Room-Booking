'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { Facility } from '@/lib/types';
import { FACILITY_ICON_NAMES, FacilityIcon } from '@/components/FacilityIcon';
import { Alert, Badge, ConfirmDialog, EmptyState, Field, Modal, Spinner, useToast } from '@/components/ui';
import { api, Segmented, TabHeader } from './shared';

type Draft = { id?: number; name: string; description: string; icon: string; status: 'active' | 'inactive' };
const EMPTY: Draft = { name: '', description: '', icon: 'Sparkles', status: 'active' };

export function FacilitiesTab() {
  const toast = useToast();
  const [items, setItems] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Facility | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const d = await api('/api/admin/facilities');
      setItems(d.facilities || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.name.trim()) {
      setDraftError('Please give the amenity a name.');
      return;
    }
    setSaving(true);
    try {
      if (draft.id) {
        await api('/api/admin/facilities', { method: 'PUT', json: draft });
        toast.success(`“${draft.name}” updated.`);
      } else {
        await api('/api/admin/facilities', { method: 'POST', json: { name: draft.name, description: draft.description, icon: draft.icon, status: draft.status } });
        toast.success(`“${draft.name}” added to the website.`);
      }
      setDraft(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (f: Facility) => {
    const next = f.status === 'active' ? 'inactive' : 'active';
    setItems((list) => list.map((x) => (x.id === f.id ? { ...x, status: next } : x)));
    try {
      await api('/api/admin/facilities', { method: 'PUT', json: { ...f, status: next } });
      toast.success(next === 'active' ? `“${f.name}” is now shown on the website.` : `“${f.name}” is now hidden.`);
    } catch (err: any) {
      toast.error(err.message);
      load();
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/admin/facilities?id=${toDelete.id}`, { method: 'DELETE' });
      toast.success(`“${toDelete.name}” deleted.`);
      setToDelete(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const shown = items.filter((f) => filter === 'all' || f.status === filter);
  const counts = { all: items.length, active: items.filter((f) => f.status === 'active').length, inactive: items.filter((f) => f.status !== 'active').length };

  return (
    <div>
      <TabHeader
        title="Amenities"
        description="Visible amenities appear in the “Everything you need” section of the website."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setDraftError('');
              setDraft({ ...EMPTY });
            }}
          >
            <Plus className="h-4 w-4" /> Add amenity
          </button>
        }
      />

      {error && <Alert tone="error" className="mb-4">Couldn’t load amenities: {error}</Alert>}

      <div className="mb-4">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'active', label: 'Visible', count: counts.active },
            { value: 'inactive', label: 'Hidden', count: counts.inactive },
          ]}
        />
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-32 rounded-2xl" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Sparkles}
            title={items.length === 0 ? 'No amenities yet' : 'Nothing in this view'}
            description={items.length === 0 ? 'Add Wi-Fi, AC, parking and anything else guests should know about.' : undefined}
            action={
              items.length === 0 ? (
                <button type="button" className="btn btn-primary" onClick={() => setDraft({ ...EMPTY })}>
                  <Plus className="h-4 w-4" /> Add your first amenity
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((f) => (
            <div key={f.id} className={`card flex flex-col p-4 ${f.status !== 'active' ? 'opacity-70' : ''}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <FacilityIcon name={f.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-semibold text-stone-900">{f.name}</h3>
                    <Badge tone={f.status === 'active' ? 'green' : 'gray'}>{f.status === 'active' ? 'Visible' : 'Hidden'}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-stone-500">{f.description || 'No description'}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-1 border-t border-stone-100 pt-3">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setDraftError('');
                    setDraft({ id: f.id, name: f.name, description: f.description, icon: f.icon, status: f.status });
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggle(f)}>
                  {f.status === 'active' ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {f.status === 'active' ? 'Hide' : 'Show'}
                </button>
                <button type="button" className="btn btn-ghost btn-sm ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => setToDelete(f)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Edit amenity' : 'Add amenity'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="facility-form" className="btn btn-primary" disabled={saving}>
              {saving && <Spinner />} {draft?.id ? 'Save changes' : 'Add amenity'}
            </button>
          </>
        }
      >
        {draft && (
          <form id="facility-form" onSubmit={save} className="space-y-4">
            <Field label="Name" htmlFor="f-name" error={draftError}>
              <input id="f-name" className={`input ${draftError ? 'input-invalid' : ''}`} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Free parking" autoFocus />
            </Field>
            <Field label="Short description" htmlFor="f-desc" optional>
              <textarea id="f-desc" rows={2} className="input resize-none" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="e.g. One covered spot in the basement" />
            </Field>
            <div>
              <span className="label">Icon</span>
              <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Icon">
                {FACILITY_ICON_NAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="radio"
                    aria-checked={draft.icon === name}
                    aria-label={name}
                    title={name}
                    onClick={() => setDraft({ ...draft, icon: name })}
                    className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                      draft.icon === name ? 'border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600' : 'border-stone-200 text-stone-500 hover:bg-stone-50'
                    }`}
                  >
                    <FacilityIcon name={name} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-stone-200 p-3">
              <span>
                <span className="block text-sm font-medium text-stone-800">Show on website</span>
                <span className="text-xs text-stone-500">Turn off to hide it without deleting.</span>
              </span>
              <input
                type="checkbox"
                className="h-5 w-5 rounded border-stone-300 text-brand-600"
                checked={draft.status === 'active'}
                onChange={(e) => setDraft({ ...draft, status: e.target.checked ? 'active' : 'inactive' })}
              />
            </label>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} busy={deleting} title="Delete this amenity?" confirmLabel="Delete">
        <p>
          “<strong className="text-stone-900">{toDelete?.name}</strong>” will be removed from the website. If you might need it again, use <strong>Hide</strong> instead.
        </p>
      </ConfirmDialog>
    </div>
  );
}
