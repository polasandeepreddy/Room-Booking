'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Pencil, Search, Trash2, UserPlus, Users as UsersIcon } from 'lucide-react';
import type { Booking, User } from '@/lib/types';
import { friendlyDate } from '@/components/BookingWizard';
import { Alert, Avatar, Badge, ConfirmDialog, EmptyState, Field, Modal, PasswordInput, Spinner, StatusBadge, useToast } from '@/components/ui';
import { api, TabHeader, useDebounced } from './shared';

type Draft = {
  id?: number;
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
  role: 'user' | 'admin';
  status: 'active' | 'inactive';
};

const EMPTY: Draft = { fullName: '', email: '', mobileNumber: '', password: '', role: 'user', status: 'active' };

export function UsersTab({ currentUserId, onChanged }: { currentUserId: number; onChanged?: () => void }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState<{ user: User; bookings: Booking[] } | null>(null);
  const [historyLoading, setHistoryLoading] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.append('search', q.trim());
      const d = await api(`/api/admin/users?${params}`);
      setUsers(d.users || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    load();
  }, [load]);

  const isSelf = (id?: number) => id === currentUserId;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const errs: Record<string, string> = {};
    if (!draft.fullName.trim()) errs.fullName = 'Name is required.';
    if (!draft.id && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) errs.email = 'Enter a valid email.';
    if (!draft.id && draft.password.length < 6) errs.password = 'At least 6 characters.';
    if (draft.id && draft.password && draft.password.length < 6) errs.password = 'At least 6 characters.';
    setDraftErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      if (draft.id) {
        const payload: Record<string, unknown> = {
          userId: draft.id,
          fullName: draft.fullName,
          mobileNumber: draft.mobileNumber,
          role: draft.role,
          status: draft.status,
        };
        if (draft.password) payload.password = draft.password;
        await api('/api/admin/users', { method: 'PATCH', json: payload });
        toast.success(`${draft.fullName}’s details saved.`);
      } else {
        const d = await api('/api/admin/users', {
          method: 'POST',
          json: {
            fullName: draft.fullName.trim(),
            email: draft.email.trim(),
            mobileNumber: draft.mobileNumber.trim(),
            password: draft.password,
            role: draft.role,
            status: draft.status,
          },
        });
        toast.success(d.message || `${draft.fullName} added.`);
      }
      setDraft(null);
      load();
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (u: User) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    try {
      await api('/api/admin/users', { method: 'PATCH', json: { userId: u.id, status: next } });
      toast.success(next === 'active' ? `${u.full_name} can log in again.` : `${u.full_name} can no longer log in.`);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/api/admin/users?userId=${toDelete.id}`, { method: 'DELETE' });
      toast.success(`${toDelete.full_name} was deleted.`);
      setToDelete(null);
      load();
      onChanged?.();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const openHistory = async (u: User) => {
    setHistoryLoading(u.id);
    try {
      const d = await api(`/api/admin/users?userId=${u.id}`);
      setHistory({ user: d.user || u, bookings: d.bookings || [] });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setHistoryLoading(null);
    }
  };

  return (
    <div>
      <TabHeader
        title="Guests & users"
        description="Everyone who has an account, including guests created automatically when they book."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setDraftErrors({});
              setDraft({ ...EMPTY });
            }}
          >
            <UserPlus className="h-4 w-4" /> Add user
          </button>
        }
      />

      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input className="input pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email or phone" aria-label="Search users" />
      </div>

      {error && <Alert tone="error" className="mb-4">Couldn’t load users: {error}</Alert>}

      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-14" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <EmptyState icon={UsersIcon} title={search ? 'No one matches that search' : 'No users yet'} />
        ) : (
          <ul className="divide-y divide-stone-100">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={u.full_name} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium text-stone-900">{u.full_name}</p>
                      {u.role === 'admin' && <Badge tone="brand">Host</Badge>}
                      {isSelf(u.id) && <Badge tone="gray">You</Badge>}
                      {u.status !== 'active' && <Badge tone="red">Blocked</Badge>}
                    </div>
                    <p className="truncate text-sm text-stone-500">
                      {u.email}
                      {u.mobile_number ? ` · ${u.mobile_number}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => openHistory(u)} disabled={historyLoading === u.id}>
                    {historyLoading === u.id ? <Spinner /> : <CalendarCheck className="h-3.5 w-3.5" />}
                    {u.booking_count || 0} booking{u.booking_count === 1 ? '' : 's'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setDraftErrors({});
                      setDraft({ id: u.id, fullName: u.full_name, email: u.email, mobileNumber: u.mobile_number || '', password: '', role: u.role, status: u.status });
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  {!isSelf(u.id) && (
                    <>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleStatus(u)}>
                        {u.status === 'active' ? 'Block' : 'Unblock'}
                      </button>
                      <button type="button" className="btn-icon hover:bg-rose-50 hover:text-rose-700" aria-label={`Delete ${u.full_name}`} onClick={() => setToDelete(u)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Add / edit */}
      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={draft?.id ? `Edit ${draft.fullName || 'user'}` : 'Add a user'}
        description={draft?.id ? draft.email : 'They can log in straight away with this email and password.'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="user-form" className="btn btn-primary" disabled={saving}>
              {saving && <Spinner />} {draft?.id ? 'Save changes' : 'Create user'}
            </button>
          </>
        }
      >
        {draft && (
          <form id="user-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Full name" htmlFor="u-name" error={draftErrors.fullName} className="sm:col-span-2">
              <input id="u-name" className={`input ${draftErrors.fullName ? 'input-invalid' : ''}`} value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} />
            </Field>
            {!draft.id && (
              <Field label="Email" htmlFor="u-email" error={draftErrors.email}>
                <input id="u-email" type="email" className={`input ${draftErrors.email ? 'input-invalid' : ''}`} value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
              </Field>
            )}
            <Field label="Mobile number" htmlFor="u-phone" optional className={draft.id ? 'sm:col-span-2' : ''}>
              <input id="u-phone" type="tel" className="input" value={draft.mobileNumber} onChange={(e) => setDraft({ ...draft, mobileNumber: e.target.value })} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Role" htmlFor="u-role" hint={draft.role === 'admin' ? 'Hosts can open this dashboard and change everything.' : 'Guests can book and manage their own stays.'}>
              {isSelf(draft.id) ? (
                <input id="u-role" className="input" value="Host (you)" disabled />
              ) : (
                <select id="u-role" className="input" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as Draft['role'] })}>
                  <option value="user">Guest</option>
                  <option value="admin">Host (admin)</option>
                </select>
              )}
            </Field>
            <Field label="Can log in?" htmlFor="u-status">
              {isSelf(draft.id) ? (
                <input id="u-status" className="input" value="Yes" disabled />
              ) : (
                <select id="u-status" className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Draft['status'] })}>
                  <option value="active">Yes — active</option>
                  <option value="inactive">No — blocked</option>
                </select>
              )}
            </Field>
            <Field
              label={draft.id ? 'Set a new password' : 'Password'}
              htmlFor="u-pass"
              error={draftErrors.password}
              hint={draft.id ? 'Leave empty to keep their current password.' : 'At least 6 characters. Share it with them securely.'}
              className="sm:col-span-2"
            >
              <PasswordInput id="u-pass" value={draft.password} onChange={(v) => setDraft({ ...draft, password: v })} autoComplete="new-password" invalid={!!draftErrors.password} />
            </Field>
          </form>
        )}
      </Modal>

      {/* Booking history */}
      <Modal open={!!history} onClose={() => setHistory(null)} title={history ? `${history.user.full_name}’s bookings` : ''} description={history?.user.email}>
        {history &&
          (history.bookings.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="No bookings yet" />
          ) : (
            <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
              {history.bookings.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900">{b.rooms_display}</p>
                    <p className="text-xs text-stone-500">
                      {friendlyDate(b.check_in_date)} → {friendlyDate(b.check_out_date)} · <span className="font-mono">{b.booking_id}</span>
                    </p>
                  </div>
                  <StatusBadge status={b.status} cancelledBy={b.cancelled_by} />
                </li>
              ))}
            </ul>
          ))}
      </Modal>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} busy={deleting} title="Delete this user?" confirmLabel="Delete user">
        <p>
          <strong className="text-stone-900">{toDelete?.full_name}</strong> ({toDelete?.email}) will be permanently removed.
        </p>
        <p>If you only want to stop them logging in, use <strong>Block</strong> instead.</p>
      </ConfirmDialog>
    </div>
  );
}
