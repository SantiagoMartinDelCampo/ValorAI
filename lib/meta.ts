/**
 * lib/meta.ts
 * Cliente de Meta Graph API — Facebook Pages + Instagram Graph API.
 *
 * VARIABLES DE ENTORNO:
 *   META_APP_ID       — App ID de Meta for Developers
 *   META_APP_SECRET   — App Secret
 *   NEXTAUTH_URL      — base para construir el redirect_uri del OAuth
 *
 * REQUISITOS EN META (antes de que funcione en producción):
 *   - App de tipo "Business" en developers.facebook.com
 *   - Productos: Facebook Login, Instagram Graph API
 *   - Permisos (requieren App Review de Meta):
 *       pages_show_list, pages_manage_posts, pages_read_engagement,
 *       business_management, instagram_basic, instagram_content_publish
 *   - La cuenta de IG debe ser Business/Creator y estar ligada a la Página de FB.
 *   - Redirect URI válido: {NEXTAUTH_URL}/api/meta/callback
 */
import crypto from 'crypto';
import { safeEqual } from '@/lib/secure-compare';

const GRAPH = 'https://graph.facebook.com/v21.0';

/** Firma el userId en el parámetro `state` del OAuth (anti-CSRF, sin almacenamiento). */
export function signState(userId: string): string {
  const secret = process.env.NEXTAUTH_SECRET ?? 'dev-secret';
  const nonce = crypto.randomBytes(8).toString('hex');
  const payload = `${userId}.${nonce}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex').slice(0, 32);
  return Buffer.from(`${payload}.${sig}`).toString('base64url');
}

export function verifyState(state: string): string | null {
  try {
    const decoded = Buffer.from(state, 'base64url').toString('utf8');
    const [userId, nonce, sig] = decoded.split('.');
    const secret = process.env.NEXTAUTH_SECRET ?? 'dev-secret';
    const expected = crypto.createHmac('sha256', secret).update(`${userId}.${nonce}`).digest('hex').slice(0, 32);
    return safeEqual(sig, expected) ? userId : null;
  } catch {
    return null;
  }
}

export function isMetaConfigured(): boolean {
  return Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
}

export function getRedirectUri(): string {
  const base = process.env.NEXTAUTH_URL ?? 'http://localhost:3000';
  return `${base}/api/meta/callback`;
}

const SCOPES = [
  'pages_show_list',
  'pages_manage_posts',
  'pages_read_engagement',
  'business_management',
  'instagram_basic',
  'instagram_content_publish',
].join(',');

export function getOAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: getRedirectUri(),
    state,
    scope: SCOPES,
    response_type: 'code',
  });
  return `https://www.facebook.com/v21.0/dialog/oauth?${params}`;
}

export interface ConnectedPage {
  pageId: string;
  pageName: string;
  pageToken: string;
  igUserId: string | null;
}

/**
 * Intercambia el `code` de OAuth por las Páginas del usuario, sus Page Access
 * Tokens y la cuenta de Instagram Business ligada a cada una.
 */
export async function exchangeCodeForPages(code: string): Promise<ConnectedPage[]> {
  // 1. code → user access token (corta duración)
  const tokenRes = await fetch(
    `${GRAPH}/oauth/access_token?` +
      new URLSearchParams({
        client_id: process.env.META_APP_ID!,
        client_secret: process.env.META_APP_SECRET!,
        redirect_uri: getRedirectUri(),
        code,
      }),
  );
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok) throw new Error(tokenJson?.error?.message ?? 'Error al intercambiar code');
  const userToken: string = tokenJson.access_token;

  // 2. Páginas + tokens + IG business ligado
  const pagesRes = await fetch(
    `${GRAPH}/me/accounts?` +
      new URLSearchParams({
        fields: 'id,name,access_token,instagram_business_account',
        access_token: userToken,
      }),
  );
  const pagesJson = await pagesRes.json();
  if (!pagesRes.ok) throw new Error(pagesJson?.error?.message ?? 'Error al obtener páginas');

  return (pagesJson.data ?? []).map((p: any): ConnectedPage => ({
    pageId: p.id,
    pageName: p.name,
    pageToken: p.access_token,
    igUserId: p.instagram_business_account?.id ?? null,
  }));
}

interface PublishResult { ok: boolean; postId?: string; permalink?: string; error?: string }

/** Publica en una Página de Facebook (texto + imagen opcional por URL pública). */
export async function publishToFacebook(
  pageId: string,
  pageToken: string,
  message: string,
  imageUrl?: string,
): Promise<PublishResult> {
  const endpoint = imageUrl ? `${GRAPH}/${pageId}/photos` : `${GRAPH}/${pageId}/feed`;
  const bodyParams: Record<string, string> = { access_token: pageToken, message };
  if (imageUrl) bodyParams.url = imageUrl;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(bodyParams),
  });
  const json = await res.json();
  if (!res.ok) return { ok: false, error: json?.error?.message ?? `Error ${res.status}` };
  const postId = json.post_id ?? json.id;
  return { ok: true, postId, permalink: postId ? `https://facebook.com/${postId}` : undefined };
}

/**
 * Publica en Instagram (2 pasos: crear contenedor de media → publicarlo).
 * Requiere imagen en URL pública (Supabase Storage sirve).
 */
export async function publishToInstagram(
  igUserId: string,
  pageToken: string,
  imageUrl: string,
  caption: string,
): Promise<PublishResult> {
  // 1. crear contenedor
  const containerRes = await fetch(`${GRAPH}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ image_url: imageUrl, caption, access_token: pageToken }),
  });
  const containerJson = await containerRes.json();
  if (!containerRes.ok) return { ok: false, error: containerJson?.error?.message ?? 'Error al crear media' };

  // 2. publicar contenedor
  const publishRes = await fetch(`${GRAPH}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ creation_id: containerJson.id, access_token: pageToken }),
  });
  const publishJson = await publishRes.json();
  if (!publishRes.ok) return { ok: false, error: publishJson?.error?.message ?? 'Error al publicar en IG' };

  return { ok: true, postId: publishJson.id };
}
