import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/lib/i18n';

interface Signup {
  id: string;
  email: string;
  status: 'pending' | 'confirmed' | 'unsubscribed';
  created_at: string;
  confirmed_at: string | null;
}

interface Meta {
  total: number | null;
  page: number;
  limit: number;
  pages: number;
}

const STATUS_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  pending: { bg: '#ECFDF5', color: '#047857', border: '#D1FAE5' },
  confirmed: { bg: '#EFF6FF', color: '#1D4ED8', border: '#DBEAFE' },
  unsubscribed: { bg: '#F9FAFB', color: '#6B7280', border: '#E5E7EB' },
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

export default function AdminDashboard() {
  const { t, locale } = useTranslation();
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [signups, setSignups] = useState<Signup[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const fetchSignups = useCallback(async (pg: number = 1, status: string = '') => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(pg), limit: '50' });
      if (status) params.set('status', status);
      const res = await fetch(`/api/admin/signups?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) { setAuthed(false); setError(t('Token inválido')); return; }
      if (!res.ok) throw new Error(t('Error del servidor'));
      const json = await res.json();
      setSignups(json.data);
      setMeta(json.meta);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Error'));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/admin/signups', {
      headers: { Authorization: `Bearer ${token}` },
    });
    setLoading(false);
    if (res.ok) {
      setAuthed(true);
      const json = await res.json();
      setSignups(json.data);
      setMeta(json.meta);
    } else {
      setError(t('Token incorrecto'));
    }
  };

  const exportCSV = () => {
    const header = 'id,email,status,created_at,confirmed_at';
    const rows = signups.map((s) =>
      [s.id, s.email, s.status, s.created_at, s.confirmed_at ?? ''].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `valorai-signups-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const copyEmails = () => {
    navigator.clipboard.writeText(signups.map((s) => s.email).join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    if (authed) fetchSignups(page, statusFilter);
  }, [page, statusFilter, authed, fetchSignups]);

  // ─── Login gate ───────────────────────────────────────────────────────────
  if (!authed) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F7F9F8', fontFamily: 'Arial, sans-serif' }}>
        <div style={{ background: '#fff', border: '1px solid #E6EAE8', borderRadius: 16, padding: '40px 48px', width: 380 }}>
          <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#047857' }}>ValorAI</p>
          <h1 style={{ margin: '0 0 32px', fontSize: 24, fontWeight: 700, color: '#0A0F0D', letterSpacing: '-0.02em' }}>Admin</h1>
          <form onSubmit={login} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              type="password"
              placeholder="ADMIN_SECRET"
              value={token}
              onChange={(e) => { setToken(e.target.value); setError(''); }}
              style={{ padding: '12px 16px', fontSize: 15, border: '1px solid #E6EAE8', borderRadius: 8, outline: 'none', fontFamily: 'inherit' }}
              autoFocus
            />
            {error && <p style={{ margin: 0, fontSize: 13, color: '#B91C1C' }}>{error}</p>}
            <button type="submit" disabled={!token || loading} style={{ padding: '13px', background: '#10B981', color: '#fff', border: 'none', borderRadius: 999, fontWeight: 600, fontSize: 15, cursor: 'pointer', opacity: !token || loading ? 0.6 : 1 }}>
              {loading ? t('Verificando…') : t('Entrar')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ─── Dashboard ────────────────────────────────────────────────────────────
  const total = meta?.total ?? 0;
  const pending = signups.filter((s) => s.status === 'pending').length;
  const confirmed = signups.filter((s) => s.status === 'confirmed').length;

  return (
    <div style={{ minHeight: '100vh', background: '#F7F9F8', fontFamily: 'Arial, sans-serif', color: '#0A0F0D' }}>
      {/* Header */}
      <header style={{ background: '#fff', borderBottom: '1px solid #E6EAE8', padding: '0 40px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>ValorAI</span>
            <span style={{ fontSize: 12, color: '#6B7B74', background: '#F7F9F8', border: '1px solid #E6EAE8', borderRadius: 999, padding: '3px 10px' }}>Admin</span>
          </div>
          <button onClick={() => setAuthed(false)} style={{ fontSize: 13, color: '#6B7B74', background: 'none', border: '1px solid #E6EAE8', borderRadius: 8, padding: '6px 14px', cursor: 'pointer' }}>
            {t('Salir')}
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 40px' }}>
        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
          {[
            { label: 'Total signups', value: total },
            { label: 'En esta página', value: signups.length },
            { label: 'Confirmados', value: confirmed },
          ].map((s) => (
            <div key={s.label} style={{ background: '#fff', border: '1px solid #E6EAE8', borderRadius: 12, padding: '20px 24px' }}>
              <div style={{ fontSize: 12, color: '#6B7B74', marginBottom: 8 }}>{t(s.label)}</div>
              <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.03em' }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {['', 'pending', 'confirmed', 'unsubscribed'].map((s) => (
              <button key={s} onClick={() => { setStatusFilter(s); setPage(1); }}
                style={{ padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s ease', background: statusFilter === s ? '#0A0F0D' : '#fff', color: statusFilter === s ? '#fff' : '#6B7B74', border: statusFilter === s ? '1px solid #0A0F0D' : '1px solid #E6EAE8' }}>
                {s ? t(s) : t('Todos')}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={copyEmails} style={{ padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 500, cursor: 'pointer', background: '#fff', color: '#0A0F0D', border: '1px solid #E6EAE8' }}>
              {copied ? t('✓ Copiado') : t('Copiar emails')}
            </button>
            <button onClick={exportCSV} style={{ padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 500, cursor: 'pointer', background: '#10B981', color: '#fff', border: 'none' }}>
              {t('Exportar CSV')}
            </button>
          </div>
        </div>

        {/* Table */}
        <div style={{ background: '#fff', border: '1px solid #E6EAE8', borderRadius: 12, overflow: 'hidden' }}>
          {error && <div style={{ padding: '16px 24px', background: '#FEF2F2', color: '#B91C1C', fontSize: 14, borderBottom: '1px solid #E6EAE8' }}>{error}</div>}
          {loading ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#6B7B74', fontSize: 14 }}>{t('Cargando…')}</div>
          ) : signups.length === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#6B7B74', fontSize: 14 }}>{t('Sin registros')}</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 560, borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #E6EAE8' }}>
                  {(locale === 'en' ? ['Email', 'Status', 'Signed up', 'Confirmed'] : ['Email', 'Estado', 'Registro', 'Confirmado']).map((h) => (
                    <th key={h} style={{ padding: '12px 24px', textAlign: 'left', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6B7B74' }}>{t(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {signups.map((s, i) => {
                  const c = STATUS_COLORS[s.status] ?? STATUS_COLORS.pending;
                  return (
                    <tr key={s.id} style={{ borderBottom: i < signups.length - 1 ? '1px solid #E6EAE8' : 'none' }}>
                      <td style={{ padding: '14px 24px', fontSize: 14, fontWeight: 500 }}>{s.email}</td>
                      <td style={{ padding: '14px 24px' }}>
                        <span style={{ fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 999, background: c.bg, color: c.color, border: `1px solid ${c.border}` }}>
                          {s.status}
                        </span>
                      </td>
                      <td style={{ padding: '14px 24px', fontSize: 13, color: '#6B7B74' }}>{fmt(s.created_at)}</td>
                      <td style={{ padding: '14px 24px', fontSize: 13, color: '#6B7B74' }}>{s.confirmed_at ? fmt(s.confirmed_at) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {meta && meta.pages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24 }}>
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
              style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #E6EAE8', background: '#fff', cursor: page === 1 ? 'default' : 'pointer', opacity: page === 1 ? 0.4 : 1, fontSize: 13 }}>
              {t('← Anterior')}
            </button>
            <span style={{ fontSize: 13, color: '#6B7B74' }}>{page} / {meta.pages}</span>
            <button onClick={() => setPage((p) => Math.min(meta.pages, p + 1))} disabled={page === meta.pages}
              style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #E6EAE8', background: '#fff', cursor: page === meta.pages ? 'default' : 'pointer', opacity: page === meta.pages ? 0.4 : 1, fontSize: 13 }}>
              {t('Siguiente →')}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
