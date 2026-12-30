'use client';

import React, { useEffect, useState } from 'react';
import { BellOff, BellRing, Trash2, UserPlus } from 'lucide-react';
import { Alert, Avatar, Badge, ConfirmDialog, Field, Modal, PasswordInput, Spinner, useToast } from '@/components/ui';
import { addAdmin, friendlyAuthError, removeAdmin, subscribeAdmins, updateAdmin } from '@/lib/admin';
import type { AdminProfile } from '@/lib/types';

export function TeamPanel({ me }: { me: AdminProfile }) {
  const toast = useToast();
  const [admins, setAdmins] = useState<AdminProfile[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [toRemove, setToRemove] = useState<AdminProfile | null>(null);
  const [removing, setRemoving] = useState(false);
  const isOwner = me.role === 'owner';

  useEffect(() => subscribeAdmins(setAdmins), []);

  const toggleNotify = async (a: AdminProfile) => {
    try {
      await updateAdmin(a.uid, { notify: !a.notify });
      toast.success(a.notify ? `${a.name} won’t get request emails.` : `${a.name} will get request emails.`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const remove = async () => {
    if (!toRemove) return;
    setRemoving(true);
    try {
      await removeAdmin(toRemove.uid);
      toast.success(`${toRemove.name} no longer has admin access.`);
      setToRemove(null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold">Admins</h2>
            <p className="text-sm text-stone-500">Everyone here can approve requests. Those with the bell on get an email for every new request and cancellation.</p>
          </div>
          {isOwner && (
            <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => setAdding(true)}>
              <UserPlus className="h-4 w-4" /> Add
            </button>
          )}
        </div>
        {!admins ? (
          <div className="space-y-2 p-4">
            <div className="skeleton h-12" />
            <div className="skeleton h-12" />
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {admins.map((a) => (
              <li key={a.uid} className="flex items-center gap-3 p-4 sm:px-5">
                <Avatar name={a.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {a.name} {a.role === 'owner' && <Badge tone="brand">Owner</Badge>} {a.uid === me.uid && <Badge>You</Badge>}
                  </p>
                  <p className="truncate text-sm text-stone-500">{a.email}</p>
                </div>
                {(isOwner || a.uid === me.uid) && (
                  <button type="button" className="btn-icon" onClick={() => toggleNotify(a)} aria-label={a.notify ? 'Turn off emails' : 'Turn on emails'} title={a.notify ? 'Gets emails' : 'No emails'}>
                    {a.notify ? <BellRing className="h-5 w-5 text-brand-700" /> : <BellOff className="h-5 w-5 text-stone-400" />}
                  </button>
                )}
                {isOwner && a.uid !== me.uid && (
                  <button type="button" className="btn-icon hover:bg-rose-50 hover:text-rose-700" onClick={() => setToRemove(a)} aria-label={`Remove ${a.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {!isOwner && <p className="text-sm text-stone-500">Only the owner can add or remove admins.</p>}

      <AddAdminModal open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} busy={removing} title={`Remove ${toRemove?.name}?`} confirmLabel="Remove access">
        <p>They will no longer be able to open the admin dashboard or receive request emails.</p>
        <p className="text-xs">Their login still exists in Firebase Authentication; delete it there if you want to remove it completely.</p>
      </ConfirmDialog>
    </div>
  );
}

function AddAdminModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'admin' as AdminProfile['role'] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (f.name.trim().length < 2) return setError('Enter their name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setError('Enter a valid email.');
    if (f.password.length < 6) return setError('Password needs at least 6 characters.');
    setBusy(true);
    try {
      await addAdmin(f);
      toast.success(`${f.name} can now log in. Share the password with them privately.`);
      setF({ name: '', email: '', password: '', role: 'admin' });
      onClose();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Add an admin"
      description="They’ll log in at this site’s /admin page with this email and password."
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="add-admin" className="btn btn-primary" disabled={busy}>
            {busy && <Spinner />} Create login
          </button>
        </>
      }
    >
      <form id="add-admin" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name" htmlFor="n-name">
          <input id="n-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Email" htmlFor="n-email">
          <input id="n-email" type="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Temporary password" htmlFor="n-pass" hint="They can change it with “Forgot password” on the login page.">
          <PasswordInput id="n-pass" value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="new-password" />
        </Field>
        <Field label="Role" htmlFor="n-role">
          <select id="n-role" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as AdminProfile['role'] })}>
            <option value="admin">Admin — approve requests, edit settings</option>
            <option value="owner">Owner — also manage admins</option>
          </select>
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </Modal>
  );
}
