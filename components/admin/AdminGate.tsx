'use client';

import React, { useEffect, useState } from 'react';
import { Alert, PageLoader } from '@/components/ui';
import { AdminLogin } from '@/components/admin/AdminLogin';
import { ChangePassword } from '@/components/admin/ChangePassword';
import { adminSignOut, watchAdminSession, type AdminSession } from '@/lib/admin';
import { firebaseConfigured } from '@/lib/firebase';
import type { AdminProfile } from '@/lib/types';

/**
 * Shows its content to signed-in admins only; everyone else gets the login form.
 * This is for convenience: the real protection is in firestore.rules.
 */
export function AdminGate({ children }: { children: (me: AdminProfile) => React.ReactNode }) {
  const [session, setSession] = useState<AdminSession>({ state: 'loading' });

  useEffect(() => {
    if (!firebaseConfigured) return;
    return watchAdminSession(setSession);
  }, []);

  if (!firebaseConfigured) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <Alert tone="warning" title="Firebase isn’t configured">
          Add your Firebase web config to .env.local (see SETUP.md), then rebuild.
        </Alert>
      </div>
    );
  }
  if (session.state === 'loading') return <PageLoader />;
  if (session.state === 'signed-out') return <AdminLogin />;
  if (session.state === 'not-admin') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
        <Alert tone="warning" title="No admin access">
          {session.user.email} is signed in but isn’t an admin. Ask the owner to add you from the Team tab.
        </Alert>
        <button type="button" className="btn btn-secondary mt-4" onClick={() => adminSignOut()}>
          Log out
        </button>
      </div>
    );
  }
  if (session.profile.mustChangePassword) return <ChangePassword me={session.profile} />;
  return <>{children(session.profile)}</>;
}
