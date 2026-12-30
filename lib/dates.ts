/**
 * Date helpers. Every date in the app is a plain "YYYY-MM-DD" string in India
 * time, so there are no timezone surprises between guests, admins and the
 * notifier job. Arithmetic is done in UTC on those strings.
 */

export const TZ = 'Asia/Kolkata';

export function todayIST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

/** Current India time as "HH:mm". */
export function timeNowIST(): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
}

export function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** Nights a stay occupies. A same-day visit still holds that one date. */
export function nightsOf(checkIn: string, checkOut: string): string[] {
  if (checkOut <= checkIn) return [checkIn];
  const out: string[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

export function fmtDate(ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  if (!ymd) return '';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
}

export function fmtTime(hhmm: string): string {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function fmtStay(b: { checkInDate: string; checkInTime: string; checkOutDate: string; checkOutTime: string }): string {
  return `${fmtDate(b.checkInDate)}, ${fmtTime(b.checkInTime)} → ${fmtDate(b.checkOutDate)}, ${fmtTime(b.checkOutTime)}`;
}

export function monthKey(ymd: string): string {
  return ymd.slice(0, 7);
}
