/**
 * /api/meta/callback
 * GET — Recibe el `code` del OAuth de Meta, intercambia por Páginas + tokens
 *       y guarda las cuentas conectadas. Redirige a /social.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { getServiceClient } from '@/lib/supabase';
import { exchangeCodeForPages, verifyState } from '@/lib/meta';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { code, state, error: oauthError } = req.query as Record<string, string>;

  if (oauthError) {
    return res.redirect('/social?error=denied');
  }
  if (!code || !state) {
    return res.redirect('/social?error=invalid');
  }

  const userId = verifyState(state);
  if (!userId) {
    return res.redirect('/social?error=state');
  }

  try {
    const pages = await exchangeCodeForPages(code);
    if (!pages.length) {
      return res.redirect('/social?error=nopages');
    }

    const db = getServiceClient();
    for (const p of pages) {
      await db.from('social_accounts').upsert(
        {
          user_id:      userId,
          page_id:      p.pageId,
          page_name:    p.pageName,
          ig_user_id:   p.igUserId,
          access_token: p.pageToken,
        },
        { onConflict: 'user_id,page_id' },
      );
    }

    return res.redirect('/social?connected=1');
  } catch (err) {
    console.error('[meta:callback]', err instanceof Error ? err.message : err);
    return res.redirect('/social?error=exchange');
  }
}
