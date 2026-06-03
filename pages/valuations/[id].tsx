/**
 * /valuations/[id]
 * Página de resultado de valuación — precio estimado, rango, galería de fotos, descripción IA.
 */
import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/router';
import { getSession } from 'next-auth/react';
import type { GetServerSideProps } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import AppLayout from '@/components/layout/AppLayout';
import Button from '@/components/ui/Button';
import { formatMXN, formatDate, cn } from '@/lib/utils';
import { useCountUp } from '@/hooks/useCountUp';
import { getServiceClient } from '@/lib/supabase';
import type { Valuation } from '@/lib/types';

interface Props {
  valuation: Valuation;
}

const TREND_CONFIG = {
  alza:    { label: 'Mercado en alza ↗', color: 'text-green-deep bg-green-soft border-green-line' },
  estable: { label: 'Mercado estable →', color: 'text-blue-700 bg-blue-50 border-blue-200' },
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
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white dark:bg-card rounded-2xl shadow-2xl w-full max-w-sm p-6"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="font-bold text-ink text-base mb-2">{title}</h3>
        <p className="text-sm text-muted mb-6">{message}</p>
        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            {confirmLabel}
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
  const router = useRouter();
  const [valuation, setValuation] = useState(initial);
  const [regenerating, setRegenerating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [deleteValuationModal, setDeleteValuationModal] = useState(false);
  const [deletePhotoModal, setDeletePhotoModal] = useState<string | null>(null);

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

  // Count-up animation for price
  const animatedPrice = useCountUp(isComplete ? (valuation.price_estimate ?? 0) : 0, 1500);

  // ─── Regenerar valuación ────────────────────────────────────────────────────
  async function handleRegenerate() {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/valuations/${valuation.id}/estimate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) setValuation(data.data);
      else alert(data.error ?? 'Error al regenerar');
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
      if (!res.ok) throw new Error('Error al generar PDF');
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
    const opLabel  = isRenta ? 'Renta mensual' : 'Precio de venta';
    const sqmLabel = isRenta ? 'Renta/m²/mes' : 'Precio/m²';
    const text = `${isRenta ? 'Estimación de renta' : 'Valuación'} — ValorAI
${valuation.property_type.toUpperCase()} en ${valuation.address}, ${valuation.city}
${opLabel}: ${isComplete ? formatMXN(valuation.price_estimate!) : 'Pendiente'}${isRenta ? '/mes' : ''}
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
        setUploadError(data.error ?? 'Error al subir fotos');
      }
    } catch {
      setUploadError('Error de red al subir fotos');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [valuation.id, photos.length]);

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
        alert(data.error ?? 'Error al eliminar la foto');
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
        setDescribeError(data.error ?? 'Error al generar descripción');
      }
    } finally {
      setDescribing(false);
    }
  }

  return (
    <AppLayout title="Resultado de valuación">
      <div className="max-w-2xl mx-auto">

        {/* ── Breadcrumb ───────────────────────────────────────────────── */}
        <nav className="flex items-center gap-2 text-sm text-muted mb-6">
          <Link href="/valuations" className="hover:text-ink transition-colors">Valuaciones</Link>
          <span>/</span>
          <span className="text-ink truncate">{valuation.address}</span>
        </nav>

        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={cn(
                'text-xs font-bold px-2.5 py-0.5 rounded-full border',
                isRenta
                  ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-900'
                  : 'bg-green-soft text-green-deep border-green-line'
              )}>
                {isRenta ? '🔑 Renta' : '🏷️ Venta'}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-ink tracking-tight capitalize">
              {valuation.property_type} en {valuation.city}
            </h2>
            <p className="text-muted text-sm mt-1">{valuation.address} · {formatDate(valuation.created_at)}</p>
          </div>
          <span className={cn(
            'px-3 py-1 rounded-full text-xs font-semibold border flex-shrink-0',
            isComplete
              ? 'bg-green-soft text-green-deep border-green-line'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          )}>
            {isComplete ? 'Completada' : 'En proceso'}
          </span>
        </div>

        {/* ── Precio estimado ───────────────────────────────────────────── */}
        {isComplete ? (
          <div className="bg-card border border-line rounded-2xl p-6 mb-4">
            <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-3">
              {isRenta ? 'Renta mensual estimada' : 'Precio estimado de venta'}
            </p>
            <div className="flex items-end gap-4 flex-wrap">
              <div>
                <p className="text-3xl md:text-5xl font-bold text-ink tracking-tighter leading-none tabular-nums">
                  {formatMXN(animatedPrice)}
                </p>
                {isRenta && (
                  <p className="text-sm text-muted mt-1 font-medium">por mes</p>
                )}
              </div>
              <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium border', trend.color)}>
                {trend.label}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-4">
              <div className="flex-1 bg-soft rounded-lg px-4 py-3 text-center">
                <p className="text-xs text-muted mb-1">{isRenta ? 'Renta mínima' : 'Mínimo'}</p>
                <p className="font-bold text-ink">{formatMXN(valuation.price_low!)}</p>
              </div>
              <div className="text-muted text-sm">–</div>
              <div className="flex-1 bg-soft rounded-lg px-4 py-3 text-center">
                <p className="text-xs text-muted mb-1">{isRenta ? 'Renta máxima' : 'Máximo'}</p>
                <p className="font-bold text-ink">{formatMXN(valuation.price_high!)}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
              <MetricCard
                label={isRenta ? 'Renta/m²/mes' : 'Precio por m²'}
                value={formatMXN(valuation.price_per_sqm!)}
              />
              {isRenta && valuation.annual_yield_pct != null ? (
                <MetricCard
                  label="Rendimiento anual"
                  value={`${valuation.annual_yield_pct.toFixed(1)}%`}
                  hint="Rendimiento bruto estimado"
                />
              ) : (
                <MetricCard
                  label="Confianza IA"
                  value={`${valuation.confidence ?? 0}%`}
                  hint={confidenceLabel(valuation.confidence)}
                />
              )}
            </div>
            {isRenta && valuation.annual_yield_pct != null && (
              <div className="mt-3 pt-3 border-t border-line">
                <MetricCard
                  label="Confianza IA"
                  value={`${valuation.confidence ?? 0}%`}
                  hint={confidenceLabel(valuation.confidence)}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 mb-4 text-center">
            <p className="text-amber-700 font-medium">Esta valuación no tiene estimación aún.</p>
            <Button onClick={handleRegenerate} loading={regenerating} className="mt-4" size="sm">
              Generar valuación con IA
            </Button>
          </div>
        )}

        {/* ── MÓDULO 3: Galería de fotos ─────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs font-semibold text-muted uppercase tracking-widest">Fotos de la propiedad</p>
              {photos.length > 0 && (
                <p className="text-xs text-muted mt-0.5">{photos.length}/{MAX_PHOTOS} fotos subidas</p>
              )}
            </div>
            {photos.length > 0 && (
              <Button
                onClick={handleDescribe}
                loading={describing}
                size="sm"
                variant="outline"
                disabled={describing}
              >
                {valuation.ai_description ? '↺ Regenerar descripción' : '✦ Generar descripción IA'}
              </Button>
            )}
          </div>

          {/* Grid de fotos */}
          {photos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
              {photos.map((url) => (
                <div key={url} className="relative group aspect-[4/3] rounded-xl overflow-hidden bg-soft">
                  <Image
                    src={url}
                    alt="Foto de la propiedad"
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
                    title="Eliminar foto"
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
                  <span className="animate-spin inline-block text-green text-lg">◌</span>
                  <span className="text-sm">Subiendo fotos…</span>
                </div>
              ) : (
                <>
                  <div className="text-3xl mb-2">📷</div>
                  <p className="text-sm font-medium text-ink">
                    {photos.length === 0 ? 'Sube fotos de la propiedad' : 'Agregar más fotos'}
                  </p>
                  <p className="text-xs text-muted mt-1">
                    Arrastra fotos aquí o haz clic · JPG, PNG, WebP · máx. 8MB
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
        </div>

        {/* ── Descripción IA ─────────────────────────────────────────────── */}
        {valuation.ai_description ? (
          <div className="bg-card border border-line rounded-2xl p-6 mb-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-muted uppercase tracking-widest">Descripción para listing</p>
              <span className="text-xs text-green font-medium">◈ Gemini Vision</span>
            </div>
            <p className="text-ink text-sm leading-relaxed whitespace-pre-line">{valuation.ai_description}</p>
            <button
              onClick={handleCopyDesc}
              className="mt-3 text-xs text-muted hover:text-ink transition-colors"
            >
              {descCopied ? '✓ Copiada' : 'Copiar descripción'}
            </button>
          </div>
        ) : photos.length > 0 ? (
          <div className="bg-soft border border-line rounded-2xl p-6 mb-4 text-center">
            <p className="text-sm text-muted mb-3">
              {photos.length} foto{photos.length !== 1 ? 's' : ''} lista{photos.length !== 1 ? 's' : ''} · genera la descripción con IA
            </p>
            <Button onClick={handleDescribe} loading={describing} size="sm">
              ✦ Generar descripción con IA
            </Button>
            {describeError && <p className="text-xs text-red-600 mt-2">{describeError}</p>}
          </div>
        ) : null}

        {/* ── Datos de la propiedad ─────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6 mb-4">
          <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-4">Datos de la propiedad</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            <DataField label="Tipo"       value={capitalize(valuation.property_type)} />
            <DataField label="Ciudad"     value={valuation.city} />
            <DataField label="Estado"     value={valuation.state} />
            <DataField label="Superficie total" value={`${valuation.sqm_total} m²`} />
            {valuation.sqm_built && <DataField label="Sup. construida" value={`${valuation.sqm_built} m²`} />}
            {valuation.bedrooms != null && <DataField label="Recámaras" value={String(valuation.bedrooms)} />}
            {valuation.bathrooms != null && <DataField label="Baños" value={String(valuation.bathrooms)} />}
            {valuation.parking != null && <DataField label="Estacionamientos" value={String(valuation.parking)} />}
            {valuation.age_years != null && <DataField label="Antigüedad" value={`${valuation.age_years} años`} />}
            <DataField label="Condición" value={capitalize(valuation.condition ?? '')} />
          </div>
          {valuation.amenities?.length > 0 && (
            <div className="mt-4 pt-4 border-t border-line">
              <p className="text-xs text-muted mb-2">Amenidades</p>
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

        {/* ── Acciones ─────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 pb-8">
          <Button onClick={handleCopy} variant="outline" size="sm">
            {copied ? '✓ Copiado' : 'Copiar resumen'}
          </Button>
          {isComplete && (
            <Button onClick={handleDownloadPdf} loading={downloadingPdf} size="sm">
              {downloadingPdf ? 'Generando PDF…' : '↓ Descargar PDF'}
            </Button>
          )}
          {isComplete && (
            <Button onClick={handleRegenerate} loading={regenerating} variant="outline" size="sm">
              Regenerar valuación
            </Button>
          )}
          <button
            onClick={() => setDeleteValuationModal(true)}
            disabled={deleting}
            className="ml-auto text-sm text-red-500 hover:text-red-700 disabled:opacity-50 transition-colors"
          >
            {deleting ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>

      {/* ── Modales de confirmación ───────────────────────────────────── */}
      {deleteValuationModal && (
        <ConfirmModal
          title="Eliminar valuación"
          message="Esta acción no se puede deshacer. Se eliminará la valuación y todas sus fotos."
          onConfirm={handleDelete}
          onCancel={() => setDeleteValuationModal(false)}
        />
      )}

      {deletePhotoModal && (
        <ConfirmModal
          title="Eliminar foto"
          message="¿Quieres eliminar esta foto? Esta acción no se puede deshacer."
          confirmLabel="Eliminar foto"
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
      <p className="font-bold text-ink">{value}</p>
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

// ─── SSR ──────────────────────────────────────────────────────────────────────
export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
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
