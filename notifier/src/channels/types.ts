/**
 * A notification channel (email today; WhatsApp / TTD app later).
 * Every message is built once and handed to each enabled channel, so adding a
 * channel means writing one file that implements `Channel` and listing it in
 * channels/index.ts. Nothing else changes.
 */

export interface Recipient {
  name?: string;
  email?: string;
  phone?: string; // E.164, e.g. +919876543210
}

export interface Action {
  label: string;
  url: string;
}

export type MessageKind =
  | 'admin_new_request'
  | 'admin_guest_cancelled'
  | 'guest_confirmed'
  | 'guest_rejected'
  | 'guest_cancelled_by_admin'
  | 'guest_cancel_ack'
  | 'guest_reminder'
  | 'guest_final_alert';

export interface Message {
  kind: MessageKind;
  to: Recipient[];
  replyTo?: string;
  subject: string;
  /** Plain-text body; also used by text-only channels such as WhatsApp. */
  text: string;
  html: string;
  actions?: Action[];
}

export interface Channel {
  name: string;
  /** True when its credentials are configured. */
  enabled(): boolean;
  /** Which message kinds this channel should deliver. */
  handles(kind: MessageKind): boolean;
  send(msg: Message): Promise<void>;
}
