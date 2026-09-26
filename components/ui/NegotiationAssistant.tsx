import { useState } from 'react';
import { Handshake, Copy, Check, Sparkles, RefreshCw } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';

interface Script { title: string; message: string }
interface NegotiationResult {
  summary: string;
  leverage_points: string[];
  risks: string[];
  suggested_counter: string;
  scripts: Script[];
  recommendation: string;
}

export default function NegotiationAssistant({ valuationId }: { valuationId: string }) {
  const { t } = useTranslation();
  const [scenario, setScenario] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<NegotiationResult | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  async function generate() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/valuations/${valuationId}/negotiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: scenario.trim() || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t('No se pudo generar la estrategia'));
      setResult(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Error al generar la estrategia'));
    } finally {
      setLoading(false);
    }
  }

  function copyScript(text: string, idx: number) {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  }

  return (
    <div className="bg-card border border-line rounded-2xl p-6">
      <div className="flex items-center gap-2 mb-1">
        <Handshake className="w-5 h-5 text-green" />
        <h3 className="font-semibold text-ink">{t('Asistente de negociación')}</h3>
      </div>
      <p className="text-sm text-muted mb-4">
        {t('Describe la situación (oferta del comprador, objeción, urgencia…) y la IA arma tu estrategia y mensajes.')}
      </p>

      <textarea
        value={scenario}
        onChange={e => setScenario(e.target.value)}
        rows={3}
        maxLength={2000}
        placeholder={t('Ej: El comprador ofrece 12% abajo del precio y dice que vio otra casa más barata en la zona.')}
        className="w-full px-4 py-3 rounded-lg border border-line bg-card text-ink text-sm outline-none placeholder:text-muted focus:border-line-strong focus:ring-2 focus:ring-line resize-none mb-3"
      />

      <button
        onClick={generate}
        disabled={loading}
        className="inline-flex items-center gap-2 h-10 text-sm font-medium bg-ink text-card px-4 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        {loading ? t('Analizando…') : result ? <><RefreshCw className="w-3.5 h-3.5" /> {t('Regenerar estrategia')}</> : <><Sparkles className="w-3.5 h-3.5" /> {t('Generar estrategia')}</>}
      </button>

      {error && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mt-3">{error}</p>}

      {result && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-ink leading-relaxed">{result.summary}</p>

          {result.suggested_counter && (
            <div className="bg-green-soft border border-green-line rounded-xl p-3">
              <p className="text-xs font-bold text-green-deep uppercase tracking-wide mb-1">{t('Contraoferta sugerida')}</p>
              <p className="text-sm text-ink">{result.suggested_counter}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {result.leverage_points?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-ink mb-1.5">{t('A tu favor')}</p>
                <ul className="space-y-1">
                  {result.leverage_points.map((p, i) => (
                    <li key={i} className="text-xs text-muted flex gap-1.5"><span className="text-green">↑</span>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.risks?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-ink mb-1.5">{t('Cuidado con')}</p>
                <ul className="space-y-1">
                  {result.risks.map((r, i) => (
                    <li key={i} className="text-xs text-muted flex gap-1.5"><span className="text-amber-500">!</span>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {result.scripts?.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">{t('Mensajes listos para enviar')}</p>
              {result.scripts.map((s, i) => (
                <div key={i} className="border border-line rounded-xl p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-green-deep">{s.title}</span>
                    <button onClick={() => copyScript(s.message, i)} className="text-muted hover:text-green transition-colors" title={t('Copiar')}>
                      {copiedIdx === i ? <Check className="w-3.5 h-3.5 text-green" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="text-sm text-ink whitespace-pre-wrap">{s.message}</p>
                </div>
              ))}
            </div>
          )}

          {result.recommendation && (
            <div className="border-t border-line pt-3">
              <p className="text-xs font-semibold text-ink mb-1">{t('Recomendación')}</p>
              <p className="text-sm text-muted leading-relaxed">{result.recommendation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
