/**
 * Notificaciones push a la app móvil vía Expo Push Service.
 * Best-effort: nunca lanza; los tokens que Expo reporta como inválidos se borran.
 */
import { getServiceClient } from '@/lib/supabase';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

interface ExpoTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

export function isExpoPushToken(token: string): boolean {
  return /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);
}

export async function sendPushToUser(userId: string, message: PushMessage): Promise<void> {
  try {
    const db = getServiceClient();
    const { data: rows } = await db.from('push_tokens').select('token').eq('user_id', userId);
    const tokens = (rows ?? []).map(r => r.token as string);
    if (tokens.length === 0) return;

    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(
        tokens.map(to => ({ to, sound: 'default', title: message.title, body: message.body, data: message.data ?? {} }))
      ),
    });
    if (!res.ok) {
      console.error('[push] Expo respondió', res.status);
      return;
    }

    const { data: tickets } = (await res.json()) as { data: ExpoTicket[] };
    const stale = tokens.filter((_, i) => tickets[i]?.details?.error === 'DeviceNotRegistered');
    if (stale.length) await db.from('push_tokens').delete().in('token', stale);
  } catch (err) {
    console.error('[push]', err instanceof Error ? err.message : err);
  }
}
