import nodemailer from 'nodemailer';
import type { Channel, Message } from './types';

/**
 * Email through any SMTP server. Defaults to Gmail with an App Password
 * (free, ~500 emails/day). Env: SMTP_USER, SMTP_PASS, optional SMTP_HOST,
 * SMTP_PORT, MAIL_FROM_NAME.
 */
let transport: nodemailer.Transporter | null = null;

function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export const emailChannel: Channel = {
  name: 'email',
  enabled: () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
  handles: () => true,
  async send(msg: Message) {
    const to = msg.to.filter((r) => r.email).map((r) => (r.name ? { name: r.name, address: r.email! } : r.email!));
    if (to.length === 0) return;
    await getTransport().sendMail({
      from: { name: process.env.MAIL_FROM_NAME || 'Tirupati Flat', address: process.env.SMTP_USER! },
      to,
      replyTo: msg.replyTo || undefined,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
  },
};
