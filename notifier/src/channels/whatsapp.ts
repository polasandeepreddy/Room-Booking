import type { Channel, Message, MessageKind } from './types';

/**
 * WhatsApp — READY TO ENABLE, NOT ACTIVE YET.
 *
 * Uses the WhatsApp Business Cloud API (Meta). Messages a business starts must
 * use a template that Meta has approved, so for each MessageKind create a
 * template in WhatsApp Manager whose single body parameter is the message text,
 * and list it in WHATSAPP_TEMPLATES, e.g.
 *   WHATSAPP_TEMPLATES={"guest_reminder":"stay_reminder","guest_confirmed":"stay_confirmed"}
 *
 * Env: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATES, WHATSAPP_LANG (default en)
 * Until these are set the channel is skipped and email keeps working alone.
 * Note: Meta charges per conversation beyond its free allowance — check
 * current pricing before switching this on.
 */
function templates(): Partial<Record<MessageKind, string>> {
  try {
    return JSON.parse(process.env.WHATSAPP_TEMPLATES || '{}');
  } catch {
    return {};
  }
}

export const whatsappChannel: Channel = {
  name: 'whatsapp',
  enabled: () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  handles: (kind) => Boolean(templates()[kind]),
  async send(msg: Message) {
    const template = templates()[msg.kind];
    if (!template) return;
    for (const r of msg.to) {
      if (!r.phone) continue;
      const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: r.phone.replace(/^\+/, ''),
          type: 'template',
          template: {
            name: template,
            language: { code: process.env.WHATSAPP_LANG || 'en' },
            components: [{ type: 'body', parameters: [{ type: 'text', text: msg.text.slice(0, 1000) }] }],
          },
        }),
      });
      if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${await res.text()}`);
    }
  },
};
