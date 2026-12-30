import type { Channel, Message } from './types';

/**
 * TTD app — PLACEHOLDER.
 *
 * TTD does not publish an API for third-party notifications today. If one
 * becomes available (or you get a webhook from them), implement `send` here,
 * set TTD_WEBHOOK_URL, and it will receive every message the email channel
 * gets. The generic JSON webhook below is a starting point.
 */
export const ttdChannel: Channel = {
  name: 'ttd',
  enabled: () => Boolean(process.env.TTD_WEBHOOK_URL),
  handles: (kind) => kind.startsWith('guest_'),
  async send(msg: Message) {
    const res = await fetch(process.env.TTD_WEBHOOK_URL!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.TTD_TOKEN ? { Authorization: `Bearer ${process.env.TTD_TOKEN}` } : {}) },
      body: JSON.stringify({ kind: msg.kind, to: msg.to, subject: msg.subject, text: msg.text, actions: msg.actions || [] }),
    });
    if (!res.ok) throw new Error(`TTD webhook ${res.status}`);
  },
};
