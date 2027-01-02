import { allocationLabel, type Booking, type SiteSettings } from '../../lib/types';
import { fmtDate, fmtTime } from '../../lib/dates';
import type { Action, Message, MessageKind, Recipient } from './channels/types';

export interface Ctx {
  s: SiteSettings;
  siteUrl: string; // e.g. https://your-project.web.app
}

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const roomText = (b: Booking, s: SiteSettings) => allocationLabel(b, s);

export const respondUrl = (c: Ctx, b: Booking, a: 'coming' | 'cancel') =>
  `${c.siteUrl}/respond/?${new URLSearchParams({ b: b.id, t: b.token || '', a, r: b.ref }).toString()}`;

const stayRows = (b: Booking, s: SiteSettings): [string, string][] => [
  ['Request no.', b.ref],
  ['Check-in', `${fmtDate(b.checkInDate, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmtTime(b.checkInTime)}`],
  ['Check-out', `${fmtDate(b.checkOutDate, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmtTime(b.checkOutTime)}`],
  ['Guests', String(b.guests)],
  ['Room', roomText(b, s)],
];

function layout(c: Ctx, opts: { heading: string; intro: string[]; rows?: [string, string][]; actions?: (Action & { color?: string })[]; outro?: string[] }) {
  const p = (t: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#3f3a36">${t}</p>`;
  const rows = opts.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;border:1px solid #eae4d9;border-radius:12px;border-collapse:separate">${opts.rows
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:10px 14px;font-size:13px;color:#78716c;${i ? 'border-top:1px solid #f1ede6;' : ''}">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;font-weight:600;color:#1c1917;text-align:right;${i ? 'border-top:1px solid #f1ede6;' : ''}">${esc(v)}</td></tr>`
        )
        .join('')}</table>`
    : '';
  const buttons = opts.actions?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr>${opts.actions
        .map(
          (a) =>
            `<td style="padding:0 8px 8px 0"><a href="${esc(a.url)}" style="display:inline-block;background:${a.color || '#25584C'};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:12px">${esc(a.label)}</a></td>`
        )
        .join('')}</tr></table>`
    : '';
  const s = c.s;
  const contact = [s.contactPhone && `📞 ${esc(s.contactPhone)}`, s.contactEmail && `✉️ ${esc(s.contactEmail)}`].filter(Boolean).join(' &nbsp; ');
  return `<!doctype html><html><body style="margin:0;background:#fff9ee;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.05)">
<tr><td style="background:#7A2018;border-bottom:3px solid #F2B84B;padding:18px 24px;color:#fff;font-size:17px;font-weight:700">🛕 ${esc(s.propertyName)}</td></tr>
<tr><td style="padding:24px">
<h1 style="margin:0 0 14px;font-size:22px;color:#1c1917">${opts.heading}</h1>
${opts.intro.map(p).join('')}${rows}${buttons}${(opts.outro || []).map(p).join('')}
</td></tr>
<tr><td style="padding:16px 24px;background:#f5f2ec;font-size:12px;color:#78716c;line-height:1.5">${esc(s.address)}${contact ? `<br>${contact}` : ''}<br>Om Namo Venkatesaya 🙏</td></tr>
</table></td></tr></table></body></html>`;
}

function textOf(lines: (string | false | undefined)[], rows?: [string, string][], actions?: Action[]) {
  return [
    ...lines.filter(Boolean),
    '',
    ...(rows || []).map(([k, v]) => `${k}: ${v}`),
    '',
    ...(actions || []).map((a) => `${a.label}: ${a.url}`),
  ]
    .join('\n')
    .trim();
}

function msg(kind: MessageKind, to: Recipient[], subject: string, html: string, text: string, actions?: Action[], replyTo?: string): Message {
  return { kind, to, subject, html, text, actions, replyTo };
}

const guest = (b: Booking): Recipient[] => [{ name: b.guestName, email: b.email, phone: b.mobile.startsWith('+') ? b.mobile : `+91${b.mobile.slice(-10)}` }];

/* ------------------------------------------------------------------ */

export function adminNewRequest(c: Ctx, b: Booking, admins: Recipient[]): Message {
  const rows: [string, string][] = [...stayRows(b, c.s), ['Name', b.guestName], ...(b.purpose ? ([['Purpose', b.purpose]] as [string, string][]) : []), ['Mobile', b.mobile], ['Email', b.email || 'Not given'], ...(b.note ? ([['Note', b.note]] as [string, string][]) : [])];
  const actions = [{ label: 'Review request', url: `${c.siteUrl}/admin/#requests` }];
  const intro = [`<strong>${esc(b.guestName)}</strong> has asked to stay. The dates are held until an admin approves or rejects the request.`, 'The first admin to decide closes it for everyone.'];
  return msg(
    'admin_new_request',
    admins,
    `New request: ${b.guestName}, ${fmtDate(b.checkInDate)} (${b.guests} guests)`,
    layout(c, { heading: 'New booking request', intro, rows, actions }),
    textOf(['New booking request', `${b.guestName} has asked to stay.`], rows, actions),
    actions
  );
}

export function guestConfirmed(c: Ctx, b: Booking): Message {
  const rows = stayRows(b, c.s);
  const actions = [
    { label: "✅ I'm coming", url: respondUrl(c, b, 'coming') },
    { label: "❌ I can't come", url: respondUrl(c, b, 'cancel'), color: '#9f1239' },
  ];
  const intro = [
    `Namaste ${esc(b.guestName)},`,
    'Your stay is <strong>confirmed</strong>. We look forward to welcoming you.',
    `Address: ${esc(c.s.address)}${c.s.mapUrl ? ` — <a href="${esc(c.s.mapUrl)}">open in Maps</a>` : ''}`,
  ];
  const outro = [
    'From 4 days before check-in we’ll email you a daily reminder. Tap <strong>I’m coming</strong> once and the reminders stop. If your plans change, tap <strong>I can’t come</strong> so other devotees can use the dates.',
    ...(c.s.houseRules.length ? [`<strong>House rules:</strong><br>${c.s.houseRules.map((r) => `• ${esc(r)}`).join('<br>')}`] : []),
    ...(c.s.donation.enabled && c.s.donation.upiId ? [`If you wish to support room maintenance, our UPI ID is <strong>${esc(c.s.donation.upiId)}</strong> — completely optional.`] : []),
  ];
  return msg(
    'guest_confirmed',
    guest(b),
    `Confirmed: your stay on ${fmtDate(b.checkInDate)} (#${b.ref})`,
    layout(c, { heading: 'Your stay is confirmed 🙏', intro, rows, actions, outro }),
    textOf([`Namaste ${b.guestName},`, 'Your stay is confirmed.', `Address: ${c.s.address}`, c.s.mapUrl], rows, actions),
    actions,
    c.s.contactEmail
  );
}

export function guestRejected(c: Ctx, b: Booking): Message {
  const rows = stayRows(b, c.s);
  const intro = [
    `Namaste ${esc(b.guestName)},`,
    'We’re sorry — we can’t host you on these dates.',
    ...(b.rejectReason ? [`Message from the host: “${esc(b.rejectReason)}”`] : []),
    'To ask for other dates, please contact the host.',
  ];
  // No link: only admins can open the booking page.
  const actions: Action[] = [];
  return msg(
    'guest_rejected',
    guest(b),
    `About your request for ${fmtDate(b.checkInDate)} (#${b.ref})`,
    layout(c, { heading: 'We can’t host you on these dates', intro, rows, actions }),
    textOf([`Namaste ${b.guestName},`, 'Sorry, we can’t host you on these dates.', b.rejectReason && `Message: ${b.rejectReason}`], rows, actions),
    actions,
    c.s.contactEmail
  );
}

export function guestCancelledByAdmin(c: Ctx, b: Booking): Message {
  const rows = stayRows(b, c.s);
  const intro = [`Namaste ${esc(b.guestName)},`, 'We’re very sorry — the host had to cancel your stay.', ...(b.cancelReason ? [`Message from the host: “${esc(b.cancelReason)}”`] : []), 'To ask for other dates, please contact the host.'];
  const actions: Action[] = [];
  return msg(
    'guest_cancelled_by_admin',
    guest(b),
    `Your stay on ${fmtDate(b.checkInDate)} has been cancelled (#${b.ref})`,
    layout(c, { heading: 'Your stay has been cancelled', intro, rows, actions }),
    textOf([`Namaste ${b.guestName},`, 'Sorry, the host had to cancel your stay.', b.cancelReason && `Message: ${b.cancelReason}`], rows, actions),
    actions,
    c.s.contactEmail
  );
}

export function guestCancelAck(c: Ctx, b: Booking): Message {
  const rows = stayRows(b, c.s);
  const intro = [`Namaste ${esc(b.guestName)},`, 'Your booking is cancelled and the dates are open for others. Thank you for letting us know.'];
  return msg('guest_cancel_ack', guest(b), `Cancelled: your stay on ${fmtDate(b.checkInDate)} (#${b.ref})`, layout(c, { heading: 'Booking cancelled', intro, rows }), textOf(['Your booking is cancelled. Thank you for letting us know.'], rows), [], c.s.contactEmail);
}

export function adminGuestCancelled(c: Ctx, b: Booking, admins: Recipient[]): Message {
  const rows: [string, string][] = [...stayRows(b, c.s), ['Name', b.guestName], ['Mobile', b.mobile]];
  const intro = [`<strong>${esc(b.guestName)}</strong> tapped <strong>“I can’t come”</strong>. The booking is cancelled and the dates are open again.`];
  const actions = [{ label: 'Open dashboard', url: `${c.siteUrl}/admin/#calendar` }];
  return msg('admin_guest_cancelled', admins, `Guest cancelled: ${b.guestName}, ${fmtDate(b.checkInDate)}`, layout(c, { heading: 'A guest can’t come', intro, rows, actions }), textOf([`${b.guestName} can't come. Dates are open again.`], rows, actions), actions);
}

export function guestReminder(c: Ctx, b: Booking, daysToGo: number): Message {
  const rows = stayRows(b, c.s);
  const when = daysToGo === 0 ? 'today' : daysToGo === 1 ? 'tomorrow' : `in ${daysToGo} days`;
  const actions = [
    { label: "✅ I'm coming", url: respondUrl(c, b, 'coming') },
    { label: "❌ I can't come", url: respondUrl(c, b, 'cancel'), color: '#9f1239' },
  ];
  const intro = [`Namaste ${esc(b.guestName)},`, `Your stay begins <strong>${when}</strong>. Please let us know if you’re still coming — one tap is enough.`];
  const outro = ['If you can’t come, please tell us so another devotee can use the room. We’ll keep reminding you daily until you reply.'];
  return msg(
    'guest_reminder',
    guest(b),
    `Reminder: your stay ${when} — are you still coming? (#${b.ref})`,
    layout(c, { heading: `Your stay is ${when}`, intro, rows, actions, outro }),
    textOf([`Namaste ${b.guestName},`, `Your stay begins ${when}. Are you still coming?`], rows, actions),
    actions,
    c.s.contactEmail
  );
}

export function guestFinalAlert(c: Ctx, b: Booking, daysToGo: number): Message {
  const rows = stayRows(b, c.s);
  const when = daysToGo <= 0 ? 'today' : 'tomorrow';
  const actions = c.s.mapUrl ? [{ label: 'Open directions', url: c.s.mapUrl }] : [];
  const intro = [
    `Namaste ${esc(b.guestName)},`,
    `See you <strong>${when}</strong>! Check-in is from <strong>${esc(fmtTime(b.checkInTime))}</strong>.`,
    `Address: ${esc(c.s.address)}`,
    ...(c.s.contactPhone ? [`Call the host on arrival: <strong>${esc(c.s.contactPhone)}</strong>`] : []),
  ];
  const outro = ['If something changes at the last minute, please call the host so the room can go to someone else.'];
  return msg(
    'guest_final_alert',
    guest(b),
    `See you ${when}: check-in ${fmtTime(b.checkInTime)} (#${b.ref})`,
    layout(c, { heading: `See you ${when} 🙏`, intro, rows, actions, outro }),
    textOf([`Namaste ${b.guestName},`, `See you ${when}! Check-in from ${fmtTime(b.checkInTime)}.`, `Address: ${c.s.address}`, c.s.contactPhone && `Host: ${c.s.contactPhone}`], rows, actions),
    actions,
    c.s.contactEmail
  );
}
