/**
 * /valuations/[id]
 * Página de resultado de valuación — precio estimado, rango, galería de fotos, descripción IA.
 */
import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/router';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import type { GetServerSideProps } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslation } from '@/lib/i18n';
import AppLayout from '@/components/layout/AppLayout';
import NegotiationAssistant from '@/components/ui/NegotiationAssistant';
import ComparablesPanel from '@/components/ui/ComparablesPanel';
import Button from '@/components/ui/Button';
import { formatMXN, formatDate, cn, placeName } from '@/lib/utils';
import { useCountUp } from '@/hooks/useCountUp';
import { getServiceClient } from '@/lib/supabase';
import type { Valuation, PredictiveData, PredictiveMonth, PhotoAnalysis } from '@/lib/types';
import AIRationale from '@/components/ui/AIRationale';
import { Pencil, Check, X, Key, Tag, Sparkles, RefreshCw, Download, ImagePlus, Copy } from 'lucide-react';

interface Props {
  valuation: Valuation;
}

const TREND_CONFIG = {
  alza:    { label: 'Mercado en alza ↗', color: 'text-green-deep bg-green-soft border-green-line' },
  estable: { label: 'Mercado estable →', color: 'text-ink bg-soft border-line' },
  baja:    { label: 'Mercado a la baja ↘', color: 'text-red-700 bg-red-50 border-red-200' },
};

const MAX_PHOTOS = 10;

// ─── Modal de confirmación inline ─────────────────────────────────────────────
function ConfirmModal({
  title,
  message,
  confirmLabel = 'Eliminar',
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t, locale } = useTranslation();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="bg-card rounded-2xl shadow-2xl w-full max-w-sm p-6"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="font-bold text-ink text-base mb-2">{title}</h3>
        <p className="text-sm text-muted mb-6">{message}</p>
        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            {t(confirmLabel)}
          </button>
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 text-sm text-muted hover:text-ink border border-line rounded-lg transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ValuationDetailPage({ valuation: initial }: Props) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [valuation, setValuation] = useState(initial);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [deleteValuationModal, setDeleteValuationModal] = useState(false);
  const [deletePhotoModal, setDeletePhotoModal] = useState<string | null>(null);

  // Edición manual de precio + comparables
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);
  const [compCount, setCompCount] = useState(0);

  // Valuación predictiva
  const [predicting, setPredicting] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);
  const [predictiveData, setPredictiveData] = useState<PredictiveData | null>(
    valuation.predictive_data ?? null
  );

  // Análisis por fotos
  const [analyzingPhotos, setAnalyzingPhotos] = useState(false);
  const [photoAnalysisError, setPhotoAnalysisError] = useState<string | null>(null);
  const [photoAnalysis, setPhotoAnalysis] = useState<PhotoAnalysis | null>(
    valuation.photo_analysis ?? null
  );

  // Módulo 3 — Fotos y descripción
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [describing, setDescribing] = useState(false);
  const [describeError, setDescribeError] = useState<string | null>(null);
  const [removingPhoto, setRemovingPhoto] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [descCopied, setDescCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const trend = TREND_CONFIG[valuation.market_trend as keyof typeof TREND_CONFIG] ?? TREND_CONFIG.estable;
  const isComplete = valuation.status === 'complete';
  const isRenta    = valuation.operation_type === 'renta';
  const photos: string[] = Array.isArray(valuation.photos) ? valuation.photos : [];
  const canUploadMore = photos.length < MAX_PHOTOS;
  const defaultTitle = `${valuation.property_type.charAt(0).toUpperCase()}${valuation.property_type.slice(1)} en ${placeName(valuation.city)}`;
  const displayTitle = valuation.title?.trim() || defaultTitle;

  // Count-up animation for price
  const animatedPrice = useCountUp(isComplete ? (valuation.price_estimate ?? 0) : 0, 1500);

  // ─── Cambiar nombre de la valuación ─────────────────────────────────────────
  async function handleSaveTitle() {
    const newTitle = titleDraft.trim();
    setSavingTitle(true);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle || null }),
      });
      if (res.ok) {
        setValuation(prev => ({ ...prev, title: newTitle || null }));
        setEditingTitle(false);
      }
    } finally {
      setSavingTitle(false);
    }
  }

  // ─── Ajuste manual del precio ───────────────────────────────────────────────
  async function handleSavePrice() {
    const newPrice = Number(priceDraft.replace(/[,$\s]/g, ''));
    if (!newPrice || newPrice <= 0) return;
    setSavingPrice(true);
    try {
      const sqm = valuation.sqm_built ?? valuation.sqm_total;
      const payload: Record<string, unknown> = {
        price_estimate: newPrice,
        price_manually_edited: true,
      };
      if (sqm > 0) payload.price_per_sqm = Math.round(newPrice / sqm);
      // Mantener coherencia del rango si el nuevo precio lo rebasa
      if (valuation.price_low != null && newPrice < valuation.price_low)  payload.price_low  = newPrice;
      if (valuation.price_high != null && newPrice > valuation.price_high) payload.price_high = newPrice;

      const res = await fetch(`/api/valuations/${valuation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok) {
        setValuation(json.data);
        setEditingPrice(false);
      } else {
        alert(json.error ?? t('Error al guardar precio'));
      }
    } finally {
      setSavingPrice(false);
    }
  }

  // ─── Regenerar valuación ────────────────────────────────────────────────────
  async function handleRegenerate() {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/estimate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) setValuation(data.data);
      else alert(data.error ?? t('Error al regenerar'));
    } finally {
      setRegenerating(false);
    }
  }

  // ─── Eliminar valuación ─────────────────────────────────────────────────────
  async function handleDelete() {
    setDeleteValuationModal(false);
    setDeleting(true);
    const res = await fetch(`/api/valuations/${valuation.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/valuations');
    } else {
      setDeleting(false);
      alert('Error al eliminar');
    }
  }

  // ─── Descargar PDF ─────────────────────────────────────────────────────────
  async function handleDownloadPdf() {
    setDownloadingPdf(true);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/pdf`);
      if (!res.ok) throw new Error(t('Error al generar PDF'));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cd = res.headers.get('content-disposition') ?? '';
      const match = cd.match(/filename="(.+?)"/);
      a.download = match ? match[1] : `ValorAI_${valuation.id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert('No se pudo descargar el PDF. Intenta de nuevo.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  // ─── Copiar resumen completo ────────────────────────────────────────────────
  function handleCopy() {
    const opLabel  = isRenta ? t('Renta mensual') : t('Precio de venta');
    const sqmLabel = isRenta ? t('Renta/m²/mes') : t('Precio/m²');
    const text = `${isRenta ? t('Estimación de renta') : t('Valuación')} — ValorAI
${valuation.property_type.toUpperCase()} en ${valuation.address}, ${valuation.city}
${opLabel}: ${isComplete ? formatMXN(valuation.price_estimate!) : t('Pendiente')}${isRenta ? '/mes' : ''}
Rango: ${isComplete ? `${formatMXN(valuation.price_low!)} – ${formatMXN(valuation.price_high!)}` : '—'}
${sqmLabel}: ${isComplete ? formatMXN(valuation.price_per_sqm!) : '—'}
${isRenta && valuation.annual_yield_pct ? `Rendimiento anual: ${valuation.annual_yield_pct.toFixed(1)}%` : ''}
${valuation.ai_description ? '\n' + valuation.ai_description : ''}

Generado por ValorAI — valorai.mx`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  // ─── Valuación predictiva ──────────────────────────────────────────────────
  async function handlePredict() {
    setPredicting(true);
    setPredictError(null);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/predict`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setPredictiveData(data.data);
        setValuation(prev => ({ ...prev, predictive_data: data.data }));
      } else {
        setPredictError(data.error ?? t('Error al generar proyección'));
      }
    } finally {
      setPredicting(false);
    }
  }

  // ─── Análisis por fotos ───────────────────────────────────────────────────
  async function handleAnalyzePhotos() {
    setAnalyzingPhotos(true);
    setPhotoAnalysisError(null);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/analyze-photos`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setPhotoAnalysis(data.data);
        setValuation(prev => ({ ...prev, photo_analysis: data.data }));
      } else {
        setPhotoAnalysisError(data.error ?? t('Error al analizar fotos'));
      }
    } finally {
      setAnalyzingPhotos(false);
    }
  }

  // ─── Copiar solo la descripción ─────────────────────────────────────────────
  function handleCopyDesc() {
    if (!valuation.ai_description) return;
    navigator.clipboard.writeText(valuation.ai_description).then(() => {
      setDescCopied(true);
      setTimeout(() => setDescCopied(false), 2000);
    });
  }

  // ─── Módulo 3: Subir fotos ─────────────────────────────────────────────────
  const uploadFiles = useCallback(async (files: FileList | null) => {
    if (!files || !files.length) return;
    setUploadError(null);
    setUploading(true);

    const formData = new FormData();
    let added = 0;
    for (let i = 0; i < files.length; i++) {
      if (photos.length + added >= MAX_PHOTOS) break;
      const file = files[i];
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
        setUploadError(`"${file.name}" no es un formato permitido (JPG, PNG, WebP)`);
        setUploading(false);
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        setUploadError(`"${file.name}" supera el límite de 8MB`);
        setUploading(false);
        return;
      }
      formData.append('photos', file);
      added++;
    }

    try {
      const res = await fetch(`/api/valuations/${valuation.id}/photos`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setValuation(prev => ({ ...prev, photos: data.photos ?? [] }));
        if (data.errors?.length) {
          setUploadError(`Advertencias: ${data.errors.join('; ')}`);
        }
      } else {
        setUploadError(data.error ?? t('Error al subir fotos'));
      }
    } catch {
      setUploadError(t('Error de red al subir fotos'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [valuation.id, photos.length, t]);

  function handleDrag(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(e.type === 'dragenter' || e.type === 'dragover');
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (canUploadMore) uploadFiles(e.dataTransfer.files);
  }

  // ─── Eliminar una foto ────────────────────────────────────────────────────
  async function handleRemovePhoto(photoUrl: string) {
    setDeletePhotoModal(null);
    setRemovingPhoto(photoUrl);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/photos`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoUrl }),
      });
      const data = await res.json();
      if (res.ok) {
        setValuation(prev => ({ ...prev, photos: data.photos ?? [] }));
      } else {
        alert(data.error ?? t('Error al eliminar la foto'));
      }
    } catch {
      alert('Error de red');
    } finally {
      setRemovingPhoto(null);
    }
  }

  // ─── Generar descripción con Gemini Vision ────────────────────────────────
  async function handleDescribe() {
    setDescribing(true);
    setDescribeError(null);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/describe`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setValuation(prev => ({ ...prev, ai_description: data.description }));
      } else {
        setDescribeError(data.error ?? t('Error al generar descripción'));
      }
    } finally {
      setDescribing(false);
    }
  }

  return (
    <AppLayout title={t('Resultado de valuación')}>
      <div className="max-w-2xl mx-auto">

        {/* ── Breadcrumb ───────────────────────────────────────────────── */}
        <nav className="flex items-center gap-2 text-sm text-muted mb-6">
          <Link href="/valuations" className="hover:text-ink transition-colors py-2 flex-shrink-0">{t('Valuaciones')}</Link>
          <span>/</span>
          <span className="text-ink truncate min-w-0">{valuation.address}</span>
        </nav>

        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={cn(
                'text-xs font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1',
                isRenta
                  ? 'bg-soft text-ink border-line'
                  : 'bg-green-soft text-green-deep border-green-line'
              )}>
                {isRenta ? <><Key className="w-3 h-3" /> Renta</> : <><Tag className="w-3 h-3" /> Venta</>}
              </span>
            </div>
            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  value={titleDraft}
                  onChange={e => setTitleDraft(e.target.value)}
                  autoFocus
                  placeholder={defaultTitle}
                  maxLength={200}
                  onKeyDown={e => { if (e.key === 'Enter') handleSaveTitle(); if (e.key === 'Escape') setEditingTitle(false); }}
                  className="text-2xl font-bold text-ink tracking-tight bg-transparent border-b-2 border-green outline-none w-full max-w-md"
                />
                <button onClick={handleSaveTitle} disabled={savingTitle} className="text-green hover:text-green-deep flex-shrink-0" title={t('Guardar')}>
                  <Check className="w-5 h-5" />
                </button>
                <button onClick={() => setEditingTitle(false)} className="text-muted hover:text-ink flex-shrink-0" title={t('Cancelar')}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-ink tracking-tight">{displayTitle}</h2>
                <button
                  onClick={() => { setTitleDraft(valuation.title ?? ''); setEditingTitle(true); }}
                  className="w-8 h-8 -m-1.5 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-soft transition-colors flex-shrink-0"
                  title={t('Cambiar nombre')}
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            )}
            <p className="text-muted text-sm mt-1">{valuation.address} · {formatDate(valuation.created_at, locale)}</p>
          </div>
          <span className={cn(
            'px-3 py-1 rounded-full text-xs font-semibold border flex-shrink-0',
            isComplete
              ? 'bg-green-soft text-green-deep border-green-line'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          )}>
            {isComplete ? t('Completada') : t('En proceso')}
          </span>
        </div>

        {/* ── Precio estimado ───────────────────────────────────────────── */}
        {isComplete ? (
          <div className="bg-card border border-line rounded-2xl p-6 mb-4">
            <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">
              {isRenta ? t('Renta mensual estimada') : t('Precio estimado de venta')}
            </p>
            <div className="flex items-end gap-4 flex-wrap">
              {editingPrice ? (
                <div className="flex items-center gap-2">
                  <input
                    value={priceDraft}
                    onChange={e => setPriceDraft(e.target.value)}
                    inputMode="numeric"
                    autoFocus
                    className="text-2xl md:text-3xl font-bold text-ink border border-line rounded-lg px-3 py-2 w-56 bg-card focus:outline-none focus:ring-1 focus:ring-line tabular-nums"
                  />
                  <button
                    onClick={handleSavePrice}
                    disabled={savingPrice}
                    className="text-green hover:text-green-deep transition-colors disabled:opacity-40"
                    title={t('Guardar precio')}
                  >
                    <Check className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setEditingPrice(false)}
                    className="text-muted hover:text-ink transition-colors"
                    title={t('Cancelar')}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-4xl md:text-[56px] font-medium text-ink tracking-tight leading-none tabular-nums">
                      {formatMXN(animatedPrice)}
                    </p>
                    <button
                      onClick={() => {
                        setPriceDraft(String(valuation.price_estimate ?? ''));
                        setEditingPrice(true);
                      }}
                      className="w-8 h-8 -m-1.5 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-soft transition-colors flex-shrink-0"
                      title={t('Ajustar precio manualmente')}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                  {isRenta && (
                    <p className="text-sm text-muted mt-1 font-medium">{t('por mes')}</p>
                  )}
                </div>
              )}
              <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium border', trend.color)}>
                {t(trend.label)}
              </span>
              {valuation.price_manually_edited && (
                <span className="px-2.5 py-1 rounded-full text-xs font-medium border border-line text-muted">
                  {t('Ajustado por el agente')}
                </span>
              )}
              <ConfidenceRing value={valuation.confidence ?? 0} label={t(confidenceLabel(valuation.confidence)) || t('Confianza IA')} />
            </div>

            <PriceRange
              low={valuation.price_low!}
              high={valuation.price_high!}
              estimate={valuation.price_estimate!}
              lowLabel={isRenta ? t('Renta mínima') : t('Mínimo')}
              highLabel={isRenta ? t('Renta máxima') : t('Máximo')}
            />

            <div className={cn('grid grid-cols-1 gap-3 mt-6', isRenta && valuation.annual_yield_pct != null && 'md:grid-cols-2')}>
              <MetricCard
                label={isRenta ? t('Renta/m²/mes') : t('Precio por m²')}
                value={formatMXN(valuation.price_per_sqm!)}
              />
              {isRenta && valuation.annual_yield_pct != null && (
                <MetricCard
                  label={t('Rendimiento anual')}
                  value={`${valuation.annual_yield_pct.toFixed(1)}%`}
                  hint={t('Rendimiento bruto estimado')}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 mb-4 text-center">
            <p className="text-amber-700 font-medium">{t('Esta valuación no tiene estimación aún.')}</p>
            <Button onClick={handleRegenerate} loading={regenerating} className="mt-4" size="sm">
              {t('Generar valuación con IA')}
            </Button>
          </div>
        )}

        {/* ── Comparables de mercado ───────────────────────────────────── */}
        <ComparablesPanel
          valuationId={valuation.id}
          isRenta={isRenta}
          onCountChange={setCompCount}
        />
        {isComplete && compCount > 0 && (
          <div className="bg-green-soft border border-green-line rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs text-green-deep">
              Tienes {compCount} comparable{compCount > 1 ? 's' : ''}. Regenera la valuación para que la IA los use como ancla de precio.
            </p>
            <Button size="sm" variant="outline" onClick={handleRegenerate} loading={regenerating}>
              <RefreshCw className="w-3.5 h-3.5" /> {t('Regenerar con comparables')}
            </Button>
          </div>
        )}

        {/* ── Valuación predictiva ─────────────────────────────────────── */}
        {isComplete && (
          <div className="bg-card border border-line rounded-2xl p-6 mb-4">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <p className="text-xs font-semibold text-muted uppercase tracking-widest">{t('Proyección predictiva')}</p>
                <p className="text-xs text-muted mt-0.5">{t('Análisis de valor a 6, 12 meses · 2, 3 y 5 años')}</p>
              </div>
              <Button
                onClick={handlePredict}
                loading={predicting}
                size="sm"
                variant="outline"
                disabled={predicting}
              >
                {predictiveData ? <><RefreshCw className="w-3.5 h-3.5" /> {t('Regenerar')}</> : <><Sparkles className="w-3.5 h-3.5" /> {t('Generar proyección')}</>}
              </Button>
            </div>

            {predictError && (
              <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-3">{predictError}</p>
            )}

            {predictiveData ? (
              <PredictivePanel data={predictiveData} basePrice={valuation.price_estimate!} isRenta={isRenta} />
            ) : !predicting ? (
              <div className="border border-dashed border-line rounded-xl p-6 text-center">
                <p className="text-sm text-muted">
                  {t('Proyecta cómo evolucionará el valor de esta propiedad en los próximos 6 y 12 meses.')}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {/* ── MÓDULO 3: Galería de fotos ─────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-4">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-widest">{t('Fotos de la propiedad')}</p>
              {photos.length > 0 && (
                <p className="text-xs text-muted mt-0.5">{photos.length}/{MAX_PHOTOS} fotos subidas</p>
              )}
            </div>
            {photos.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap justify-end">
                {isComplete && (
                  <Button
                    onClick={handleAnalyzePhotos}
                    loading={analyzingPhotos}
                    size="sm"
                    variant="outline"
                    disabled={analyzingPhotos}
                  >
                    {photoAnalysis ? <><RefreshCw className="w-3.5 h-3.5" /> {t('Re-analizar precio')}</> : <><Sparkles className="w-3.5 h-3.5" /> {t('Analizar precio con fotos')}</>}
                  </Button>
                )}
                <Button
                  onClick={handleDescribe}
                  loading={describing}
                  size="sm"
                  variant="outline"
                  disabled={describing}
                >
                  {valuation.ai_description ? <><RefreshCw className="w-3.5 h-3.5" /> {t('Regenerar descripción')}</> : <><Sparkles className="w-3.5 h-3.5" /> {t('Generar descripción IA')}</>}
                </Button>
              </div>
            )}
          </div>

          {/* Grid de fotos */}
          {photos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
              {photos.map((url) => (
                <div key={url} className="relative group aspect-[4/3] rounded-xl overflow-hidden bg-soft">
                  <Image
                    src={url}
                    alt={t('Foto de la propiedad')}
                    fill
                    className="object-cover transition-opacity group-hover:opacity-90"
                    sizes="(max-width: 640px) 50vw, 33vw"
                    unoptimized
                  />
                  <button
                    onClick={() => setDeletePhotoModal(url)}
                    disabled={removingPhoto === url}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white text-xs
                               flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity
                               hover:bg-red-600 disabled:opacity-40"
                    title={t('Eliminar foto')}
                  >
                    {removingPhoto === url ? '…' : '×'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Área de drop / upload */}
          {canUploadMore && (
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors select-none',
                dragActive
                  ? 'border-green bg-green-soft'
                  : 'border-line hover:border-green/50 hover:bg-soft'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={e => uploadFiles(e.target.files)}
              />
              {uploading ? (
                <div className="flex items-center justify-center gap-2 text-muted">
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm">{t('Subiendo fotos…')}</span>
                </div>
              ) : (
                <>
                  <ImagePlus className="w-7 h-7 text-muted mx-auto mb-2" />
                  <p className="text-sm font-medium text-ink">
                    {photos.length === 0 ? t('Sube fotos de la propiedad') : t('Agregar más fotos')}
                  </p>
                  <p className="text-xs text-muted mt-1">
                    {t('Arrastra fotos aquí o haz clic · JPG, PNG, WebP · máx. 8MB')}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {MAX_PHOTOS - photos.length} foto{MAX_PHOTOS - photos.length !== 1 ? 's' : ''} disponible{MAX_PHOTOS - photos.length !== 1 ? 's' : ''}
                  </p>
                </>
              )}
            </div>
          )}

          {uploadError && (
            <p className="text-xs text-red-600 mt-2 bg-red-50 rounded-lg px-3 py-2">{uploadError}</p>
          )}

          {describeError && (
            <p className="text-xs text-red-600 mt-2 bg-red-50 rounded-lg px-3 py-2">{describeError}</p>
          )}

          {photoAnalysisError && (
            <p className="text-xs text-red-600 mt-2 bg-red-50 rounded-lg px-3 py-2">{photoAnalysisError}</p>
          )}

          {/* Resultado del análisis de fotos */}
          {photoAnalysis && (
            <div className="mt-4 pt-4 border-t border-line">
              <PhotoAnalysisPanel analysis={photoAnalysis} />
            </div>
          )}
        </div>

        {/* ── Descripción IA ─────────────────────────────────────────────── */}
        {valuation.ai_description ? (
          <div className="bg-card border border-line rounded-2xl p-6 mb-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-muted uppercase tracking-widest">{t('Descripción para listing')}</p>
              <span className="text-xs text-muted inline-flex items-center gap-1"><Sparkles className="w-3 h-3" /> {t('Generada con IA')}</span>
            </div>
            <p className="text-ink text-sm leading-relaxed whitespace-pre-line">{valuation.ai_description}</p>
            <button
              onClick={handleCopyDesc}
              className="mt-2 -ml-2 inline-flex items-center gap-1.5 h-9 px-2 rounded-lg text-xs text-muted hover:text-ink hover:bg-soft transition-colors"
            >
              {descCopied ? <><Check className="w-3.5 h-3.5" /> {t('Copiada')}</> : <><Copy className="w-3.5 h-3.5" /> {t('Copiar descripción')}</>}
            </button>
          </div>
        ) : photos.length > 0 ? (
          <div className="bg-soft border border-line rounded-2xl p-6 mb-4 text-center">
            <p className="text-sm text-muted mb-3">
              {photos.length} foto{photos.length !== 1 ? 's' : ''} lista{photos.length !== 1 ? 's' : ''} · genera la descripción con IA
            </p>
            <Button onClick={handleDescribe} loading={describing} size="sm">
              <Sparkles className="w-3.5 h-3.5" /> {t('Generar descripción con IA')}
            </Button>
            {describeError && <p className="text-xs text-red-600 mt-2">{describeError}</p>}
          </div>
        ) : null}

        {/* ── Datos de la propiedad ─────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-4">
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-4">{t('Datos de la propiedad')}</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-4 text-sm">
            <DataField label={t('Tipo')}       value={capitalize(valuation.property_type)} />
            <DataField label={t('Ciudad')}     value={placeName(valuation.city)} />
            <DataField label={t('Estado')}     value={placeName(valuation.state)} />
            <DataField label={t('Superficie total')} value={`${valuation.sqm_total} m²`} />
            {valuation.sqm_built && <DataField label={t('Sup. construida')} value={`${valuation.sqm_built} m²`} />}
            {valuation.bedrooms != null && <DataField label={t('Recámaras')} value={String(valuation.bedrooms)} />}
            {valuation.bathrooms != null && <DataField label={t('Baños')} value={String(valuation.bathrooms)} />}
            {valuation.parking != null && <DataField label={t('Estacionamientos')} value={String(valuation.parking)} />}
            {valuation.age_years != null && <DataField label={t('Antigüedad')} value={`${valuation.age_years} años`} />}
            <DataField label={t('Condición')} value={capitalize(valuation.condition ?? '')} />
          </div>
          {valuation.amenities?.length > 0 && (
            <div className="mt-4 pt-4 border-t border-line">
              <p className="text-xs text-muted mb-2">{t('Amenidades')}</p>
              <div className="flex flex-wrap gap-2">
                {(valuation.amenities as string[]).map(a => (
                  <span key={a} className="px-2.5 py-1 rounded-full bg-green-soft text-green-deep text-xs font-medium">
                    {a}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Asistente de negociación ─────────────────────────────────── */}
        {isComplete && (
          <div className="mb-5">
            <NegotiationAssistant valuationId={valuation.id} />
          </div>
        )}

        {/* ── Acciones ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3 pb-8">
          <Button onClick={handleCopy} variant="outline" size="sm">
            {copied ? <><Check className="w-3.5 h-3.5" /> {t('Copiado')}</> : <><Copy className="w-3.5 h-3.5" /> {t('Copiar resumen')}</>}
          </Button>
          {isComplete && (
            <Button onClick={handleDownloadPdf} loading={downloadingPdf} size="sm">
              {downloadingPdf ? t('Generando PDF…') : <><Download className="w-3.5 h-3.5" /> {t('Descargar PDF')}</>}
            </Button>
          )}
          {isComplete && (
            <Button onClick={() => router.push(`/social?valuation=${valuation.id}`)} variant="outline" size="sm">
              {t('Publicar en redes')}
            </Button>
          )}
          {isComplete && (
            <Button onClick={handleRegenerate} loading={regenerating} variant="outline" size="sm">
              {t('Regenerar valuación')}
            </Button>
          )}
          <button
            onClick={() => setDeleteValuationModal(true)}
            disabled={deleting}
            className="col-span-2 sm:col-span-1 sm:ml-auto h-9 px-3 rounded-xl text-sm text-red-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
          >
            {deleting ? t('Eliminando…') : t('Eliminar')}
          </button>
        </div>
      </div>

      {/* ── Modales de confirmación ───────────────────────────────────── */}
      {deleteValuationModal && (
        <ConfirmModal
          title={t('Eliminar valuación')}
          message={t('Esta acción no se puede deshacer. Se eliminará la valuación y todas sus fotos.')}
          onConfirm={handleDelete}
          onCancel={() => setDeleteValuationModal(false)}
        />
      )}

      {deletePhotoModal && (
        <ConfirmModal
          title={t('Eliminar foto')}
          message={t('¿Quieres eliminar esta foto? Esta acción no se puede deshacer.')}
          confirmLabel={t('Eliminar foto')}
          onConfirm={() => handleRemovePhoto(deletePhotoModal)}
          onCancel={() => setDeletePhotoModal(null)}
        />
      )}
    </AppLayout>
  );
}

// ─── Componentes auxiliares ───────────────────────────────────────────────────
function MetricCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-soft rounded-xl p-4">
      <p className="text-xs text-muted mb-1">{label}</p>
      <p className="font-medium text-ink tabular">{value}</p>
      {hint && <p className="text-xs text-muted mt-0.5">{hint}</p>}
    </div>
  );
}

function DataField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="font-medium text-ink mt-0.5">{value}</p>
    </div>
  );
}

function capitalize(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function confidenceLabel(c: number | null): string {
  if (!c) return '';
  if (c >= 85) return 'Alta confianza';
  if (c >= 65) return 'Confianza media';
  return 'Datos limitados';
}

// Anillo que se llena al cargar; el color solo cambia cuando la confianza es baja.
function ConfidenceRing({ value, label }: { value: number; label: string }) {
  const animated = useCountUp(value, 1600);
  const r = 26;
  const circumference = 2 * Math.PI * r;
  const stroke = value >= 85 ? 'var(--green)' : value >= 65 ? '#D97706' : '#DC2626';
  return (
    <div className="ml-auto flex items-center gap-3">
      <div className="text-right hidden sm:block">
        <p className="text-xs text-muted">{label}</p>
      </div>
      <div className="relative w-16 h-16 flex-shrink-0">
        <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90" aria-hidden="true">
          <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line)" strokeWidth="5" />
          <circle
            cx="32" cy="32" r={r} fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - animated / 100)}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-ink tabular">
          {animated}%
        </span>
      </div>
    </div>
  );
}

// Barra de rango: se dibuja de izquierda a derecha y el marcador aterriza en el estimado.
function PriceRange({ low, high, estimate, lowLabel, highLabel }: {
  low: number; high: number; estimate: number; lowLabel: string; highLabel: string;
}) {
  const position = high > low ? Math.min(100, Math.max(0, ((estimate - low) / (high - low)) * 100)) : 50;
  return (
    <div className="mt-6">
      <div className="relative h-2 rounded-full bg-soft">
        <div
          className="absolute inset-0 rounded-full animate-grow-x"
          style={{ background: 'linear-gradient(90deg, rgba(16,185,129,.25), var(--green) 50%, rgba(16,185,129,.25))', animationDelay: '200ms' }}
        />
        <div
          className="absolute -top-[5px] w-[18px] h-[18px] -ml-[9px] rounded-full bg-card border-[3px] border-ink shadow-sm animate-pop"
          style={{ left: `${position}%`, animationDelay: '1.2s' }}
        />
      </div>
      <div className="flex justify-between mt-3 text-sm">
        <div>
          <p className="text-xs text-muted">{lowLabel}</p>
          <p className="font-medium text-ink tabular">{formatMXN(low)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">{highLabel}</p>
          <p className="font-medium text-ink tabular">{formatMXN(high)}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Panel de valuación predictiva ───────────────────────────────────────────
const TREND_ICONS: Record<string, string> = { alza: '↗', estable: '→', baja: '↘' };

function HorizonCard({ label, month, isRenta, muted = false }: {
  label: string;
  month: PredictiveMonth;
  isRenta: boolean;
  muted?: boolean;
}) {
  const { t, locale } = useTranslation();
  const isPositive = month.change_pct >= 0;
  return (
    <div className={cn('rounded-xl p-4', muted ? 'bg-soft/60 border border-dashed border-line' : 'bg-soft')}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-muted font-medium">{label}</p>
        <span className={cn(
          'text-xs font-bold px-2 py-0.5 rounded-full',
          isPositive ? 'bg-green-soft text-green-deep' : 'bg-red-50 text-red-700'
        )}>
          {isPositive ? '+' : ''}{month.change_pct.toFixed(1)}% {TREND_ICONS[month.trend]}
        </span>
      </div>
      <p className={cn('font-bold text-lg', muted ? 'text-muted' : 'text-ink')}>
        {formatMXN(month.mid)}
        {isRenta && <span className="text-xs text-muted font-normal">{t('/mes')}</span>}
      </p>
      <p className="text-xs text-muted mt-1">
        {formatMXN(month.low)} – {formatMXN(month.high)}
      </p>
    </div>
  );
}

function PredictivePanel({ data, basePrice, isRenta }: {
  data: PredictiveData;
  basePrice: number;
  isRenta: boolean;
}) {
  const { t, locale } = useTranslation();
  return (
    <div className="space-y-4">
      {/* Corto plazo */}
      <div>
        <p className="text-xs text-muted mb-2 font-medium">{t('Corto plazo')}</p>
        <div className="grid grid-cols-2 gap-3">
          <HorizonCard label="6 meses"  month={data.months_6}  isRenta={isRenta} />
          <HorizonCard label="12 meses" month={data.months_12} isRenta={isRenta} />
        </div>
      </div>

      {/* Mediano plazo */}
      {(data.years_2 || data.years_3) && (
        <div>
          <p className="text-xs text-muted mb-2 font-medium">{t('Mediano plazo')}</p>
          <div className="grid grid-cols-2 gap-3">
            {data.years_2 && <HorizonCard label={t('2 años')} month={data.years_2} isRenta={isRenta} />}
            {data.years_3 && <HorizonCard label={t('3 años')} month={data.years_3} isRenta={isRenta} />}
          </div>
        </div>
      )}

      {/* Largo plazo — 5 años */}
      {data.years_5 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <p className="text-xs text-muted font-medium">{t('Largo plazo')}</p>
            <span className="text-[10px] text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full font-medium">
              referencial
            </span>
          </div>
          <HorizonCard label={t('5 años')} month={data.years_5} isRenta={isRenta} muted />
          <p className="text-xs text-muted mt-2 leading-relaxed">
            {t('Proyección referencial. Ciclos económicos, tasas Banxico y cambios regulatorios pueden alterar significativamente estos valores.')}
          </p>
        </div>
      )}

      {/* Confianza y recomendación */}
      <div className="bg-soft rounded-xl p-4 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">{t('Confianza (corto plazo):')}</span>
          <span className="text-xs font-bold text-ink">{data.confidence}%</span>
        </div>
        <p className="text-sm text-ink leading-relaxed">{data.recommendation}</p>
      </div>

      {/* Riesgos y catalizadores */}
      {(data.risk_factors?.length > 0 || data.catalysts?.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {data.risk_factors?.length > 0 && (
            <div className="bg-red-50 dark:bg-red-950/20 rounded-xl p-4 border border-red-100 dark:border-red-900/40">
              <p className="text-xs font-semibold text-red-700 dark:text-red-400 mb-2">{t('Factores de riesgo')}</p>
              <ul className="space-y-1">
                {data.risk_factors.map(r => (
                  <li key={r} className="text-xs text-red-700 dark:text-red-400 flex gap-1.5">
                    <span className="flex-shrink-0">↘</span>{r}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.catalysts?.length > 0 && (
            <div className="bg-green-soft rounded-xl p-4 border border-green-line">
              <p className="text-xs font-semibold text-green-deep mb-2">{t('Catalizadores')}</p>
              <ul className="space-y-1">
                {data.catalysts.map(c => (
                  <li key={c} className="text-xs text-green-deep flex gap-1.5">
                    <span className="flex-shrink-0">↗</span>{c}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {data.rationale && <AIRationale text={data.rationale} label={t('Ver metodología y supuestos')} />}

      <p className="text-xs text-muted">
        Generado {new Date(data.generated_at).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long', year: 'numeric' })} · Basado en {formatMXN(basePrice)}
      </p>
    </div>
  );
}

// ─── Panel de análisis por fotos ──────────────────────────────────────────────
function PhotoAnalysisPanel({ analysis: a }: { analysis: PhotoAnalysis }) {
  const { t, locale } = useTranslation();
  const adjustSign = a.adjustment_pct > 0 ? '+' : '';
  const hasAdjustment = Math.abs(a.adjustment_pct) >= 0.5;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-muted uppercase tracking-wide">{t('Valuación visual')}</span>
        <span className="text-xs text-muted inline-flex items-center gap-1"><Sparkles className="w-3 h-3" /> {t('Generada con IA')}</span>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="bg-soft rounded-lg px-3 py-2">
          <p className="text-xs text-muted">{t('Condición real')}</p>
          <p className="font-semibold text-ink capitalize">{a.condition_assessed}</p>
        </div>
        {hasAdjustment ? (
          <div className={cn(
            'rounded-lg px-3 py-2',
            a.adjustment_pct > 0 ? 'bg-green-soft' : 'bg-red-50 dark:bg-red-950/20'
          )}>
            <p className="text-xs text-muted">{t('Ajuste sugerido')}</p>
            <p className={cn('font-bold', a.adjustment_pct > 0 ? 'text-green-deep' : 'text-red-700')}>
              {adjustSign}{a.adjustment_pct.toFixed(1)}% → {formatMXN(a.price_adjusted)}
            </p>
          </div>
        ) : (
          <div className="bg-soft rounded-lg px-3 py-2">
            <p className="text-xs text-muted">{t('Precio validado')}</p>
            <p className="font-semibold text-green-deep">{formatMXN(a.base_price)}</p>
          </div>
        )}
        <div className="bg-soft rounded-lg px-3 py-2">
          <p className="text-xs text-muted">{t('Confianza')}</p>
          <p className="font-semibold text-ink">{a.confidence}%</p>
        </div>
      </div>

      {a.observations?.length > 0 && (
        <div>
          <p className="text-xs text-green-deep font-medium mb-1">{t('Aspectos positivos detectados')}</p>
          <div className="flex flex-wrap gap-1.5">
            {a.observations.map(o => (
              <span key={o} className="text-xs bg-green-soft text-green-deep px-2 py-0.5 rounded-full">{o}</span>
            ))}
          </div>
        </div>
      )}

      {a.concerns?.length > 0 && (
        <div>
          <p className="text-xs text-amber-700 font-medium mb-1">{t('Observaciones')}</p>
          <div className="flex flex-wrap gap-1.5">
            {a.concerns.map(c => (
              <span key={c} className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200">{c}</span>
            ))}
          </div>
        </div>
      )}

      {a.rationale && <AIRationale text={a.rationale} label={t('Ver análisis detallado')} />}

      <p className="text-xs text-muted mt-3">
        Analizadas {a.photos_analyzed} foto{a.photos_analyzed !== 1 ? 's' : ''} · {new Date(a.analyzed_at).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long' })}
      </p>
    </div>
  );
}

// ─── SSR ──────────────────────────────────────────────────────────────────────
export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session?.user?.id) {
    return { redirect: { destination: '/auth/login', permanent: false } };
  }

  const { id } = ctx.params as { id: string };
  const db = getServiceClient();

  const { data: valuation, error } = await db
    .from('valuations')
    .select('*')
    .eq('id', id)
    .eq('user_id', session.user.id)
    .single();

  if (error || !valuation) {
    return { notFound: true };
  }

  return {
    props: {
      valuation: {
        ...valuation,
        photos: Array.isArray(valuation.photos) ? valuation.photos : [],
      },
    },
  };
};
