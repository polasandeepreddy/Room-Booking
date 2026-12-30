import { emailChannel } from './email';
import { whatsappChannel } from './whatsapp';
import { ttdChannel } from './ttd';
import type { Channel, Message } from './types';

/** Add new channels here. */
export const ALL_CHANNELS: Channel[] = [emailChannel, whatsappChannel, ttdChannel];

export const DRY_RUN = process.env.DRY_RUN === '1' || process.argv.includes('--dry-run');

/**
 * Sends on every enabled channel. Email is the primary channel: if it fails
 * the message counts as not sent and will be retried on the next run.
 * Failures on secondary channels are logged but don't block anything.
 */
export async function deliver(msg: Message): Promise<void> {
  if (DRY_RUN) {
    console.log(`[dry-run] ${msg.kind} → ${msg.to.map((r) => r.email).join(', ')} | ${msg.subject}`);
    return;
  }
  if (!emailChannel.enabled()) throw new Error('Email is not configured (SMTP_USER / SMTP_PASS).');
  await emailChannel.send(msg);
  for (const ch of ALL_CHANNELS) {
    if (ch === emailChannel || !ch.enabled() || !ch.handles(msg.kind)) continue;
    try {
      await ch.send(msg);
    } catch (e: any) {
      console.warn(`[${ch.name}] ${msg.kind} failed: ${e.message}`);
    }
  }
}
