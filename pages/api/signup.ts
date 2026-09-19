import type { NextApiRequest, NextApiResponse } from 'next';
import { getReqT } from '@/lib/api-locale';
import { getServiceClient } from '@/lib/supabase';
import { sendWelcomeEmail, sendAdminNotification } from '@/lib/email';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const tt = getReqT(req);
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email } = req.body ?? {};

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: tt('Email requerido') });
  }

  const normalized = email.trim().toLowerCase();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
  if (!valid) {
    return res.status(400).json({ error: tt('Email inválido') });
  }

  const db = getServiceClient();

  // Upsert — idempotent: duplicate signups don't error
  const { data, error } = await db
    .from('signups')
    .upsert(
      { email: normalized, status: 'pending' },
      { onConflict: 'email', ignoreDuplicates: true }
    )
    .select('id, email, status, created_at')
    .single();

  if (error) {
    console.error('[signup] db error:', error.message);
    return res.status(500).json({ error: tt('Error interno. Intenta de nuevo.') });
  }

  // Awaited: en serverless la función puede congelarse al responder. Un fallo de email no es fatal.
  await Promise.all([
    sendWelcomeEmail(normalized),
    sendAdminNotification(normalized),
  ]).catch((err: Error) => console.error('[signup] email error:', err.message));

  return res.status(201).json({ ok: true, id: data.id });
}
