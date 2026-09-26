import { useState, useEffect, useRef, FormEvent } from 'react';
import { MessageCircle } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface WaMessage {
  id: string;
  direction: 'in' | 'out';
  body: string;
  status: string;
  created_at: string;
}

function timeLabel(iso: string, locale: string = 'es') {
  return new Date(iso).toLocaleString(locale === 'en' ? 'en-US' : 'es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function WhatsAppChat({ leadId, phone }: { leadId: string; phone: string }) {
  const { t, locale } = useTranslation();
  const [messages, setMessages] = useState<WaMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  async function load() {
    try {
      const res = await fetch(`/api/whatsapp/messages?leadId=${leadId}`);
      const json = await res.json();
      if (json.ok) setMessages(json.data);
    } catch {
      /* silencioso */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // refresca entrantes cada 15s
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId, body: text.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t('No se pudo enviar'));
      setMessages(prev => [...prev, json.message]);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('No se pudo enviar'));
    } finally {
      setSending(false);
    }
  }

  if (!phone) {
    return (
      <div className="text-xs text-muted bg-soft rounded-xl p-4 text-center">
        {t('Agrega un teléfono al lead para conversar por WhatsApp.')}
      </div>
    );
  }

  return (
    <div className="border border-line rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-line bg-soft">
        <MessageCircle className="w-4 h-4 text-green" />
        <span className="text-sm font-semibold text-ink">WhatsApp</span>
        <span className="text-xs text-muted ml-auto">{phone}</span>
      </div>

      <div className="h-56 overflow-y-auto p-3 flex flex-col gap-2 bg-card">
        {loading ? (
          <p className="text-xs text-muted text-center my-auto">{t('Cargando conversación…')}</p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-muted text-center my-auto">{t('Sin mensajes todavía. Escribe el primero.')}</p>
        ) : (
          messages.map(m => (
            <div
              key={m.id}
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                m.direction === 'out'
                  ? 'bg-green text-white self-end rounded-br-sm'
                  : 'bg-soft text-ink self-start rounded-bl-sm'
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <span className={`block text-[10px] mt-1 ${m.direction === 'out' ? 'text-white/70' : 'text-muted'}`}>
                {timeLabel(m.created_at, locale)}{m.direction === 'out' ? ` · ${m.status}` : ''}
              </span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {error && <p className="text-xs text-red-600 px-3 py-1.5">{error}</p>}

      <form onSubmit={send} className="flex items-center gap-2 p-2 border-t border-line">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={t('Escribe un mensaje…')}
          className="flex-1 px-3 py-2 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-line-strong focus:ring-2 focus:ring-line"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="px-4 py-2 text-sm font-semibold bg-green text-white rounded-lg hover:bg-green-deep transition-colors disabled:opacity-40"
        >
          {sending ? '…' : t('Enviar')}
        </button>
      </form>
    </div>
  );
}
