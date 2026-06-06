/**
 * /social — Conexión con Meta (Facebook + Instagram): conectar cuentas,
 * publicar valuaciones y revisar publicaciones.
 */
import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import AppLayout from '@/components/layout/AppLayout';
import Button from '@/components/ui/Button';
import { Share2, Facebook, Instagram, Trash2, ExternalLink } from 'lucide-react';

interface Account { id: string; page_id: string; page_name: string | null; ig_user_id: string | null; created_at: string }
interface Valuation { id: string; address: string; status: string; ai_description: string | null; photos: string[] }
interface Post { id: string; provider: string; permalink: string | null; message: string; status: string; error: string | null; created_at: string }

const ERROR_MSGS: Record<string, string> = {
  denied: 'Cancelaste la conexión con Meta.',
  invalid: 'Respuesta inválida de Meta.',
  state: 'La sesión de conexión expiró. Intenta de nuevo.',
  nopages: 'No encontramos Páginas de Facebook en tu cuenta.',
  exchange: 'No se pudo completar la conexión con Meta.',
};

export default function SocialPage() {
  const router = useRouter();
  const [configured, setConfigured] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [valuations, setValuations] = useState<Valuation[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  // Form de publicación
  const [accountId, setAccountId] = useState('');
  const [valuationId, setValuationId] = useState('');
  const [platforms, setPlatforms] = useState<{ facebook: boolean; instagram: boolean }>({ facebook: true, instagram: false });
  const [message, setMessage] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState('');

  const banner = router.query.connected ? 'connected' : (router.query.error as string | undefined);

  async function loadAll() {
    try {
      const [accRes, valRes, postRes] = await Promise.all([
        fetch('/api/meta/accounts'),
        fetch('/api/valuations?limit=50'),
        fetch('/api/meta/posts'),
      ]);
      const acc = await accRes.json();
      const val = await valRes.json();
      const post = await postRes.json();
      if (acc.ok) { setConfigured(acc.configured); setAccounts(acc.data); if (acc.data[0]) setAccountId(acc.data[0].id); }
      if (val.ok) {
        const completed: Valuation[] = (val.data ?? []).filter((v: Valuation) => v.status === 'complete');
        setValuations(completed);
        // Pre-selección desde el detalle de valuación (?valuation=ID)
        const fromQuery = router.query.valuation as string | undefined;
        const preselect = fromQuery && completed.find(v => v.id === fromQuery);
        if (preselect) {
          setValuationId(preselect.id);
          if (preselect.ai_description) setMessage(preselect.ai_description);
        }
      }
      if (post.ok) setPosts(post.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []);

  function onSelectValuation(id: string) {
    setValuationId(id);
    const v = valuations.find(x => x.id === id);
    if (v?.ai_description && !message.trim()) setMessage(v.ai_description);
  }

  async function disconnect(id: string) {
    await fetch(`/api/meta/accounts?id=${id}`, { method: 'DELETE' });
    setAccounts(prev => prev.filter(a => a.id !== id));
  }

  async function publish() {
    setFeedback('');
    const selected = (['facebook', 'instagram'] as const).filter(p => platforms[p]);
    if (!accountId || !valuationId || selected.length === 0 || !message.trim()) {
      setFeedback('Completa cuenta, valuación, al menos una red y el texto.');
      return;
    }
    setPublishing(true);
    try {
      const res = await fetch('/api/meta/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valuationId, accountId, platforms: selected, message: message.trim() }),
      });
      const json = await res.json();
      if (json.ok) {
        setFeedback('✓ Publicado correctamente.');
        setMessage('');
        loadAll();
      } else {
        const errs = json.results
          ? Object.entries(json.results).map(([k, v]: [string, any]) => `${k}: ${v.error ?? 'ok'}`).join(' · ')
          : (json.error ?? 'No se pudo publicar');
        setFeedback(errs);
      }
    } catch {
      setFeedback('Error de conexión al publicar.');
    } finally {
      setPublishing(false);
    }
  }

  return (
    <AppLayout title="Redes sociales">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="mb-1">
          <h2 className="text-2xl font-bold text-ink tracking-tight">Redes sociales</h2>
          <p className="text-muted text-sm mt-1">Conecta tu Página de Facebook e Instagram para publicar valuaciones con un clic.</p>
        </div>

        {banner === 'connected' && (
          <div className="text-sm text-green-deep bg-green-soft border border-green-line rounded-xl px-4 py-3">✓ Cuenta conectada correctamente.</div>
        )}
        {banner && banner !== 'connected' && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{ERROR_MSGS[banner] ?? 'Ocurrió un error.'}</div>
        )}

        {/* Cuentas conectadas */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink text-sm mb-4">Cuentas conectadas</h3>

          {!configured ? (
            <p className="text-sm text-muted">La integración con Meta no está configurada en el servidor todavía.</p>
          ) : loading ? (
            <p className="text-sm text-muted">Cargando…</p>
          ) : accounts.length === 0 ? (
            <div className="text-center py-6">
              <Share2 className="w-10 h-10 text-muted mx-auto mb-3 opacity-40" />
              <p className="text-sm text-muted mb-4">Aún no has conectado ninguna cuenta.</p>
              <a href="/api/meta/connect" className="inline-flex items-center gap-2 bg-green text-white font-semibold px-5 py-2.5 rounded-full hover:bg-green-deep transition-colors text-sm">
                <Facebook className="w-4 h-4" /> Conectar con Meta
              </a>
            </div>
          ) : (
            <div className="space-y-2">
              {accounts.map(a => (
                <div key={a.id} className="flex items-center gap-3 border border-line rounded-xl px-4 py-3">
                  <Facebook className="w-4 h-4 text-green flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{a.page_name ?? a.page_id}</p>
                    <p className="text-xs text-muted flex items-center gap-1">
                      {a.ig_user_id ? <><Instagram className="w-3 h-3" /> Instagram ligado</> : 'Solo Facebook'}
                    </p>
                  </div>
                  <button onClick={() => disconnect(a.id)} className="text-muted hover:text-red-600 transition-colors" title="Desconectar">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <a href="/api/meta/connect" className="inline-block text-xs text-green hover:text-green-deep font-medium mt-2">+ Conectar otra Página</a>
            </div>
          )}
        </div>

        {/* Publicar */}
        {configured && accounts.length > 0 && (
          <div className="bg-card border border-line rounded-2xl p-6">
            <h3 className="font-semibold text-ink text-sm mb-4">Publicar una valuación</h3>

            {valuations.length === 0 ? (
              <p className="text-sm text-muted">Necesitas al menos una valuación completada para publicar.</p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-ink">Valuación</label>
                    <select value={valuationId} onChange={e => onSelectValuation(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-green focus:ring-2 focus:ring-green/20">
                      <option value="">Selecciona…</option>
                      {valuations.map(v => <option key={v.id} value={v.id}>{v.address}</option>)}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-ink">Cuenta</label>
                    <select value={accountId} onChange={e => setAccountId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-green focus:ring-2 focus:ring-green/20">
                      {accounts.map(a => <option key={a.id} value={a.id}>{a.page_name ?? a.page_id}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                    <input type="checkbox" checked={platforms.facebook} onChange={e => setPlatforms(p => ({ ...p, facebook: e.target.checked }))} className="accent-green" />
                    <Facebook className="w-4 h-4" /> Facebook
                  </label>
                  <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                    <input type="checkbox" checked={platforms.instagram} onChange={e => setPlatforms(p => ({ ...p, instagram: e.target.checked }))} className="accent-green" />
                    <Instagram className="w-4 h-4" /> Instagram
                  </label>
                  <span className="text-xs text-muted ml-auto">IG requiere foto</span>
                </div>

                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  rows={5}
                  maxLength={2200}
                  placeholder="Texto de la publicación…"
                  className="w-full px-4 py-3 rounded-lg border border-line bg-card text-ink text-sm outline-none placeholder:text-muted focus:border-green focus:ring-2 focus:ring-green/20 resize-none"
                />

                {feedback && <p className={`text-xs ${feedback.startsWith('✓') ? 'text-green-deep' : 'text-red-600'}`}>{feedback}</p>}

                <Button onClick={publish} loading={publishing} size="sm">Publicar ahora</Button>
              </div>
            )}
          </div>
        )}

        {/* Historial */}
        {posts.length > 0 && (
          <div className="bg-card border border-line rounded-2xl p-6">
            <h3 className="font-semibold text-ink text-sm mb-4">Publicaciones recientes</h3>
            <div className="space-y-2">
              {posts.map(p => (
                <div key={p.id} className="flex items-start gap-3 border border-line rounded-xl px-4 py-3">
                  {p.provider === 'instagram' ? <Instagram className="w-4 h-4 text-green flex-shrink-0 mt-0.5" /> : <Facebook className="w-4 h-4 text-green flex-shrink-0 mt-0.5" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-ink line-clamp-2">{p.message}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {new Date(p.created_at).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {p.status === 'failed' && <span className="text-red-600"> · falló: {p.error}</span>}
                    </p>
                  </div>
                  {p.permalink && (
                    <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-green transition-colors">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
