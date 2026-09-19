/**
 * /api/whatsapp/webhook
 * GET  → verificación del webhook (Meta envía hub.challenge)
 * POST → recepción de mensajes entrantes y estados de entrega
 *
 * Configura esta URL en Meta → WhatsApp → Configuration → Webhook,
 * suscrito al campo "messages". Verify token = WHATSAPP_VERIFY_TOKEN.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServiceClient } from '@/lib/supabase';
import { verifyWebhookSignature, phonesMatch, sendWhatsAppText } from '@/lib/whatsapp';
import { sendPushToUser } from '@/lib/push';
import { generateBotReply } from '@/lib/whatsapp-bot';

export const config = { api: { bodyParser: false } };

function readRaw(req: NextApiRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // ── Verificación del webhook ───────────────────────────────────────────────
  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.status(403).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const raw = await readRaw(req);

  if (!verifyWebhookSignature(raw, req.headers['x-hub-signature-256'] as string | undefined)) {
    return res.status(401).end();
  }

  // Siempre respondemos 200 rápido; procesamos best-effort.
  let payload: any;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    return res.status(200).end();
  }

  try {
    const db = getServiceClient();

    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const messages = value.messages ?? [];

        for (const msg of messages) {
          if (msg.type !== 'text' && msg.type !== 'button' && msg.type !== 'interactive') continue;
          const from = String(msg.from ?? '');
          const body =
            msg.text?.body ??
            msg.button?.text ??
            msg.interactive?.button_reply?.title ??
            msg.interactive?.list_reply?.title ??
            '';

          // Atribuir a un lead por teléfono (mejor esfuerzo)
          let userId: string | null = null;
          let leadId: string | null = null;
          const { data: leads } = await db.from('leads').select('id, user_id, phone').not('phone', 'is', null);
          const match = (leads ?? []).find(l => phonesMatch(l.phone as string, from));
          if (match) { userId = match.user_id; leadId = match.id; }

          const { data: inserted } = await db
            .from('whatsapp_messages')
            .upsert(
              {
                user_id: userId,
                lead_id: leadId,
                contact_phone: from.replace(/\D/g, ''),
                direction: 'in',
                body,
                wa_message_id: msg.id ?? null,
                status: 'received',
              },
              { onConflict: 'wa_message_id', ignoreDuplicates: true },
            )
            .select('id');

          // Solo en la primera entrega (Meta reintenta webhooks)
          if (match && inserted?.length) {
            const { data: lead } = await db.from('leads').select('name').eq('id', match.id).single();
            await sendPushToUser(match.user_id, {
              title: lead?.name ? `WhatsApp · ${lead.name}` : 'Nuevo mensaje de WhatsApp',
              body: body.slice(0, 160),
              data: { type: 'whatsapp', leadId: match.id },
            });
          }

          // El lead respondió → cancela sus follow-ups pendientes
          if (match) {
            await db
              .from('follow_up_jobs')
              .update({ status: 'canceled' })
              .eq('lead_id', match.id)
              .eq('status', 'pending');
          }

          // ── Bot 24/7: auto-respuesta si el dueño es Pro/Agencia y lo tiene activo ──
          if (match && body) {
            const { data: owner } = await db
              .from('users')
              .select('plan, whatsapp_bot_enabled')
              .eq('id', match.user_id)
              .single();

            if (owner?.whatsapp_bot_enabled && (owner.plan === 'pro' || owner.plan === 'agencia')) {
              const { data: leadFull } = await db
                .from('leads')
                .select('name, property_type, budget_min, budget_max, notes')
                .eq('id', match.id)
                .single();
              const { data: hist } = await db
                .from('whatsapp_messages')
                .select('direction, body')
                .eq('lead_id', match.id)
                .order('created_at', { ascending: false })
                .limit(20);

              const reply = await generateBotReply(leadFull ?? {}, (hist ?? []).reverse() as { direction: 'in' | 'out'; body: string }[]);
              if (reply) {
                const sent = await sendWhatsAppText(from, reply);
                if (sent.ok) {
                  await db.from('whatsapp_messages').insert({
                    user_id: match.user_id,
                    lead_id: match.id,
                    contact_phone: from.replace(/\D/g, ''),
                    direction: 'out',
                    body: reply,
                    wa_message_id: sent.messageId ?? null,
                    status: 'sent',
                  });
                }
              }
            }
          }
        }

        // Estados de entrega (delivered/read/failed) → actualizar por wa_message_id
        for (const st of value.statuses ?? []) {
          if (!st.id) continue;
          await db
            .from('whatsapp_messages')
            .update({ status: st.status })
            .eq('wa_message_id', st.id);
        }
      }
    }
  } catch (err) {
    console.error('[whatsapp:webhook]', err instanceof Error ? err.message : err);
  }

  return res.status(200).end();
}
