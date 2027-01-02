'use client';

import React from 'react';
import { AdminGate } from '@/components/admin/AdminGate';
import { BookingForm } from '@/components/BookingForm';

/** Admins enter every booking themselves, so this page needs an admin login. */
export default function BookingPage() {
  return <AdminGate>{() => <BookingForm />}</AdminGate>;
}
