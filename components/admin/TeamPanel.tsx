'use client';

import React, { useEffect, useState } from 'react';
import { BellOff, BellRing, Copy, Trash2, UserPlus } from 'lucide-react';
import { Alert, Avatar, Badge, ConfirmDialog, Field, Modal, PasswordInput, Spinner, useToast } from '@/components/ui';
import { addAdmin, friendlyAuthError, MAX_ADMINS, removeAdmin, subscribeAdmins, updateAdmin } from '@/lib/admin';
import type { AdminProfile } from '@/lib/types';

export function TeamPanel({ me }: { me: AdminProfile }) {
  const toast = useToast();
  const [admins, setAdmins] = useState<AdminProfile[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [toRemove, setToRemove] = useState<AdminProfile | null>(null);
  const [removing, setRemoving] = useState(false);
  const isOwner = me.role === 'owner';
  const full = !!admins && admins.length >= MAX_ADMINS;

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
            <h2 className="text-base font-semibold">Admins{admins && ` (${admins.length} of ${MAX_ADMINS})`}</h2>
            <p className="text-sm text-stone-500">Everyone here can approve requests. Those with the bell on get an email for every new request and cancellation.</p>
          </div>
          {isOwner && (
            <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => setAdding(true)} disabled={!admins || full}>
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
                    {a.name} {a.role === 'owner' && <Badge tone="brand">Super admin</Badge>} {a.mustChangePassword && <Badge tone="amber">Temporary password</Badge>} {a.uid === me.uid && <Badge>You</Badge>}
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
      {isOwner && full && <p className="text-sm text-stone-500">All {MAX_ADMINS} admin places are taken. Remove someone to add another admin.</p>}
      {!isOwner && <p className="text-sm text-stone-500">Only a super admin can add or remove admins.</p>}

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
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null);

  const close = () => {
    setCreated(null); // never keep the password once the window is closed
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (f.name.trim().length < 2) return setError('Enter their name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setError('Enter a valid email.');
    if (f.password.length < 6) return setError('Password needs at least 6 characters.');
    setBusy(true);
    try {
      await addAdmin(f);
      setCreated({ name: f.name.trim(), email: f.email.trim().toLowerCase(), password: f.password });
      setF({ name: '', email: '', password: '', role: 'admin' });
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const site = `${window.location.origin}/admin/`;
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(`Website: ${site}\nEmail: ${created.email}\nTemporary password: ${created.password}\nYou will be asked to create a new password when you log in.`);
        toast.success('Login details copied.');
      } catch {
        toast.error('Couldn’t copy. Please select and copy the details yourself.');
      }
    };
    return (
      <Modal
        open={open}
        onClose={close}
        title={`${created.name} can now log in`}
        description="Send these details to them privately. The password is not shown again after you close this."
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={copy}>
              <Copy className="h-4 w-4" /> Copy details
            </button>
            <button type="button" className="btn btn-primary" onClick={close}>
              Done
            </button>
          </>
        }
      >
        <dl className="divide-y divide-stone-100 rounded-2xl text-sm ring-1 ring-stone-200">
          {[
            ['Website', site],
            ['Email', created.email],
            ['Temporary password', created.password],
          ].map(([k, v]) => (
            <div key={k} className="px-4 py-3">
              <dt className="text-stone-500">{k}</dt>
              <dd className="select-all break-all font-medium text-stone-900">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-stone-500">They’ll be asked to create their own password the first time they log in.</p>
      </Modal>
    );
  }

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
        <Field label="Temporary password" htmlFor="n-pass" hint="They must replace it the first time they log in.">
          <PasswordInput id="n-pass" value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="new-password" />
        </Field>
        <Field label="Role" htmlFor="n-role">
          <select id="n-role" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as AdminProfile['role'] })}>
            <option value="admin">Admin — approve requests, edit settings</option>
            <option value="owner">Super admin — also manage admins</option>
          </select>
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </Modal>
  );
}
