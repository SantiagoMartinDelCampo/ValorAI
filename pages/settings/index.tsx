/**
 * /settings — Configuración de cuenta, plan, seguridad y notificaciones.
 */
import AppLayout from '@/components/layout/AppLayout';
import { useSession, signOut } from 'next-auth/react';
import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import UsageBar from '@/components/ui/UsageBar';
import { PLANS } from '@/lib/stripe';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import type { PlanKey, UsageSnapshot } from '@/lib/usage';

export default function SettingsPage() {
  const { data: session, update } = useSession();
  const router = useRouter();
  const { t, locale } = useTranslation();

  // ── Perfil ────────────────────────────────────────────────────────────────
  const [name,    setName]    = useState('');
  const [phone,   setPhone]   = useState('');
  const [company, setCompany] = useState('');
  const [city,    setCity]    = useState('');
  const [saving,    setSaving]    = useState(false);
  const [saved,     setSaved]     = useState(false);
  const [saveError, setSaveError] = useState('');

  // ── Plan / billing ────────────────────────────────────────────────────────
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError,   setPortalError]   = useState('');

  // ── Usage bars ────────────────────────────────────────────────────────────
  const [usage,        setUsage]        = useState<UsageSnapshot | null>(null);
  const [usageLoading, setUsageLoading] = useState(true);

  // ── Cambiar contraseña ────────────────────────────────────────────────────
  const [showPwForm,   setShowPwForm]   = useState(false);
  const [currentPw,    setCurrentPw]    = useState('');
  const [newPw,        setNewPw]        = useState('');
  const [confirmPw,    setConfirmPw]    = useState('');
  const [pwSaving,     setPwSaving]     = useState(false);
  const [pwSaved,      setPwSaved]      = useState(false);
  const [pwError,      setPwError]      = useState('');

  // ── Notificaciones ────────────────────────────────────────────────────────
  const [emailNotifs,     setEmailNotifs]     = useState(true);
  const [savingNotifs,    setSavingNotifs]    = useState(false);
  const [botEnabled,      setBotEnabled]      = useState(false);
  const [savingBot,       setSavingBot]       = useState(false);
  const [followEnabled,   setFollowEnabled]   = useState(false);
  const [savingFollow,    setSavingFollow]    = useState(false);

  // ── Eliminar cuenta ───────────────────────────────────────────────────────
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePw,        setDeletePw]        = useState('');
  const [deleting,        setDeleting]        = useState(false);
  const [deleteError,     setDeleteError]     = useState('');

  // ── Upgrade toast ─────────────────────────────────────────────────────────
  const upgraded = router.query.upgraded === '1';
  const [showUpgradeToast, setShowUpgradeToast] = useState(false);
  useEffect(() => {
    if (upgraded) {
      setShowUpgradeToast(true);
      const t = setTimeout(() => setShowUpgradeToast(false), 5000);
      return () => clearTimeout(t);
    }
  }, [upgraded]);

  // ── Cargar datos al montar ────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        const [profileRes, usageRes] = await Promise.all([
          fetch('/api/profile'),
          fetch('/api/usage'),
        ]);
        const profile = await profileRes.json();
        const usageJson = await usageRes.json();

        if (profile.ok) {
          setName(profile.data.name ?? '');
          setPhone(profile.data.phone ?? '');
          setCompany(profile.data.company ?? '');
          setCity(profile.data.city ?? '');
          setEmailNotifs(profile.data.email_notifications ?? true);
          setBotEnabled(profile.data.whatsapp_bot_enabled ?? false);
          setFollowEnabled(profile.data.follow_up_enabled ?? false);
        }
        if (usageJson.ok) setUsage(usageJson.data);
      } catch (e) {
        console.error('[settings:load]', e);
      } finally {
        setUsageLoading(false);
      }
    }
    load();
  }, []);

  const userPlan   = ((session?.user as any)?.plan ?? 'trial') as PlanKey;
  const planConfig = PLANS.find(p => p.key === userPlan) ?? PLANS[0];
  const initials   = (session?.user?.name ?? 'A')
    .split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();

  // ── Guardar perfil ────────────────────────────────────────────────────────
  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:    name.trim()    || undefined,
          phone:   phone.trim()   || null,
          company: company.trim() || null,
          city:    city.trim()    || null,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? t('Error al guardar'));
      if (name.trim()) await update({ name: name.trim() });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : t('Error al guardar'));
    } finally {
      setSaving(false);
    }
  }

  // ── Cambiar contraseña ────────────────────────────────────────────────────
  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwError('');
    if (newPw !== confirmPw) {
      setPwError(t('Las contraseñas nuevas no coinciden.'));
      return;
    }
    if (newPw.length < 8) {
      setPwError(t('La nueva contraseña debe tener al menos 8 caracteres.'));
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch('/api/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? t('Error al cambiar contraseña'));
      setPwSaved(true);
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
      setTimeout(() => { setPwSaved(false); setShowPwForm(false); }, 2500);
    } catch (err: unknown) {
      setPwError(err instanceof Error ? err.message : t('Error al cambiar contraseña'));
    } finally {
      setPwSaving(false);
    }
  }

  // ── Toggle notificaciones ─────────────────────────────────────────────────
  async function handleToggleNotifs(checked: boolean) {
    setEmailNotifs(checked);
    setSavingNotifs(true);
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email_notifications: checked }),
      });
    } catch {
      setEmailNotifs(!checked); // revertir si falla
    } finally {
      setSavingNotifs(false);
    }
  }

  // ── Toggle bot de WhatsApp ────────────────────────────────────────────────
  async function handleToggleBot(checked: boolean) {
    setBotEnabled(checked);
    setSavingBot(true);
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatsapp_bot_enabled: checked }),
      });
    } catch {
      setBotEnabled(!checked); // revertir si falla
    } finally {
      setSavingBot(false);
    }
  }

  // ── Toggle follow-up automático ───────────────────────────────────────────
  async function handleToggleFollow(checked: boolean) {
    setFollowEnabled(checked);
    setSavingFollow(true);
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ follow_up_enabled: checked }),
      });
    } catch {
      setFollowEnabled(!checked);
    } finally {
      setSavingFollow(false);
    }
  }

  // ── Gestionar suscripción ─────────────────────────────────────────────────
  async function handleManageBilling() {
    setPortalError('');
    setPortalLoading(true);
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t('Error al abrir portal'));
      window.location.href = data.url;
    } catch (err: unknown) {
      setPortalError(err instanceof Error ? err.message : t('Error desconocido'));
      setPortalLoading(false);
    }
  }

  // ── Eliminar cuenta ───────────────────────────────────────────────────────
  async function handleDeleteAccount() {
    setDeleteError('');
    setDeleting(true);
    try {
      const res = await fetch('/api/delete-account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePw }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? t('Error al eliminar cuenta'));
      await signOut({ callbackUrl: '/' });
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : t('Error al eliminar cuenta'));
      setDeleting(false);
    }
  }

  return (
    <AppLayout title={t('Configuración')}>

      {/* Toast upgrade */}
      {showUpgradeToast && (
        <div className="fixed top-4 right-4 z-50 bg-green text-white text-sm font-medium px-5 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <span>{t('¡Plan activado correctamente! Bienvenido al plan {plan}.', { plan: t(planConfig.name) })}</span>
        </div>
      )}

      {/* Modal eliminar cuenta */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => { setShowDeleteModal(false); setDeletePw(''); setDeleteError(''); }}
        >
          <div
            className="bg-card rounded-2xl shadow-2xl w-full max-w-sm p-6"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="font-bold text-ink text-base mb-1">{t('Eliminar cuenta')}</h3>
            <p className="text-sm text-muted mb-5 leading-relaxed">
              {t('Esta acción es permanente e irreversible. Se eliminarán todas tus valuaciones, leads y datos.')}
            </p>
            <Input
              label={t('Confirma tu contraseña')}
              type="password"
              value={deletePw}
              onChange={e => setDeletePw(e.target.value)}
              placeholder="••••••••"
            />
            {deleteError && (
              <p className="mt-2 text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{deleteError}</p>
            )}
            <div className="flex gap-3 mt-5">
              <button
                onClick={handleDeleteAccount}
                disabled={deleting || !deletePw}
                className="flex-1 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-40"
              >
                {deleting ? t('Eliminando…') : t('Eliminar permanentemente')}
              </button>
              <button
                onClick={() => { setShowDeleteModal(false); setDeletePw(''); setDeleteError(''); }}
                className="flex-1 py-2.5 text-sm text-muted hover:text-ink border border-line rounded-lg transition-colors"
              >
                {t('Cancelar')}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-2xl mx-auto space-y-5">

        <div className="mb-2">
          <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Configuración')}</h2>
          <p className="text-muted text-sm mt-1">{t('Administra tu cuenta y suscripción.')}</p>
        </div>

        {/* ── Plan + uso ────────────────────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <h3 className="font-semibold text-ink text-sm">{t('Tu plan')}</h3>
            <Link href="/pricing" className="text-xs font-medium text-green hover:text-green-deep transition-colors">
              {t('Ver todos los planes →')}
            </Link>
          </div>

          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={cn(
                  'text-xs font-bold px-2.5 py-1 rounded-full border',
                  userPlan === 'trial'   && 'bg-amber-50 text-amber-700 border-amber-200',
                  userPlan === 'starter' && 'bg-blue-50 text-blue-700 border-blue-200',
                  userPlan === 'pro'     && 'bg-green-soft text-green-deep border-green-line',
                  userPlan === 'agencia' && 'bg-purple-50 text-purple-700 border-purple-200',
                )}>
                  {t(planConfig.name)}
                </span>
                {userPlan !== 'trial' && (
                  <span className="text-xs text-muted">${planConfig.priceMXN.toLocaleString('es-MX')} {t('MXN/mes')}</span>
                )}
              </div>
              {usage?.resetAt && userPlan !== 'trial' && (
                <p className="text-xs text-muted">
                  {t('Uso reinicia el {fecha}', { fecha: new Date(usage.resetAt).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'long' }) })}
                </p>
              )}
              {userPlan === 'trial' && (
                <p className="text-xs text-muted mt-0.5">{t('Expira 14 días después del registro')}</p>
              )}
            </div>
            {userPlan === 'trial' ? (
              <Link href="/pricing" className="flex-shrink-0 text-sm font-semibold bg-green text-white px-4 py-2 rounded-full hover:bg-green-deep transition-colors">
                {t('Mejorar plan')}
              </Link>
            ) : (
              <button
                onClick={handleManageBilling}
                disabled={portalLoading}
                className="flex-shrink-0 text-sm font-medium text-muted hover:text-ink border border-line hover:border-muted px-4 py-2 rounded-full transition-colors disabled:opacity-50"
              >
                {portalLoading ? t('Cargando…') : t('Gestionar suscripción')}
              </button>
            )}
          </div>

          {portalError && (
            <p className="mb-4 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{portalError}</p>
          )}

          {/* Barras de uso */}
          <div className="border-t border-line pt-5 space-y-4">
            {usageLoading ? (
              <div className="space-y-4">
                {[0,1,2,3].map(i => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-between gap-4">
                      <span className="block h-3 w-32 rounded bg-soft animate-pulse" />
                      <span className="block h-3 w-16 rounded bg-soft animate-pulse" />
                    </div>
                    <span className="block h-1.5 w-full rounded-full bg-soft animate-pulse" />
                  </div>
                ))}
              </div>
            ) : usage ? (
              <>
                <UsageBar label={t('Valuaciones (venta o renta)')}  used={usage.valuations.used}            limit={usage.valuations.limit} />
                <UsageBar label={t('Descripciones IA')}             used={usage.descriptions.used}          limit={usage.descriptions.limit} />
                <UsageBar label={t('Proyecciones predictivas')}     used={usage.predictive_valuations.used} limit={usage.predictive_valuations.limit} />
                <UsageBar label={t('Reportes PDF')}                 used={usage.pdf_reports.used}           limit={usage.pdf_reports.limit} />
                <UsageBar label={t('Análisis de fotos con IA')}     used={usage.photo_analysis.used}        limit={usage.photo_analysis.limit} />
                <UsageBar label={t('Lead scoring IA')}              used={usage.lead_scoring.used}          limit={usage.lead_scoring.limit} />
                <UsageBar label={t('Análisis de mercado')}          used={usage.market_analysis.used}       limit={usage.market_analysis.limit} />
                <UsageBar label={t('Documentos OCR')}               used={usage.document_ocr.used}          limit={usage.document_ocr.limit} />
                <UsageBar label={t('Publicaciones en redes')}       used={usage.social_publish.used}        limit={usage.social_publish.limit} />
                <UsageBar label={t('Mensajes de WhatsApp')}         used={usage.whatsapp_send.used}         limit={usage.whatsapp_send.limit} />
                <UsageBar label={t('Leads en CRM')}                 used={usage.leads.used}                 limit={usage.leads.limit} suffix=" leads" monthly={false} />
              </>
            ) : null}
          </div>
        </div>

        {/* ── Perfil ────────────────────────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink text-sm mb-5">{t('Perfil')}</h3>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-full bg-green-soft text-green-deep flex items-center justify-center text-xl font-bold flex-shrink-0">
              {initials}
            </div>
            <div>
              <p className="font-medium text-ink text-sm">{session?.user?.name}</p>
              <p className="text-xs text-muted">{session?.user?.email}</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('Nombre completo')}
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={t('Tu nombre')}
              />
              <Input
                label={t('Teléfono')}
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="+52 33 1234 5678"
              />
              <Input
                label={t('Empresa / Inmobiliaria')}
                type="text"
                value={company}
                onChange={e => setCompany(e.target.value)}
                placeholder={t('Nombre de tu empresa')}
              />
              <Input
                label={t('Ciudad')}
                type="text"
                value={city}
                onChange={e => setCity(e.target.value)}
                placeholder="Guadalajara, CDMX..."
              />
            </div>
            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" loading={saving} size="sm">
                {t('Guardar cambios')}
              </Button>
              {saved && <span className="text-xs text-green font-medium">{t('✓ Guardado')}</span>}
              {saveError && <span className="text-xs text-red-600">{saveError}</span>}
            </div>
          </form>
        </div>

        {/* ── Seguridad ─────────────────────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink text-sm mb-4">{t('Seguridad y notificaciones')}</h3>

          <div className="space-y-3">
            {/* Email — solo informativo */}
            <div className="flex items-center justify-between py-3 border-b border-line">
              <div>
                <p className="text-sm font-medium text-ink">Email</p>
                <p className="text-xs text-muted">{session?.user?.email}</p>
              </div>
            </div>

            {/* Contraseña */}
            <div className="py-3 border-b border-line">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-ink">{t('Contraseña')}</p>
                  <p className="text-xs text-muted">{t('Actualiza tu contraseña de acceso')}</p>
                </div>
                <button
                  onClick={() => { setShowPwForm(v => !v); setPwError(''); setPwSaved(false); }}
                  className="text-xs font-medium text-green hover:text-green-deep transition-colors"
                >
                  {showPwForm ? t('Cancelar') : t('Cambiar')}
                </button>
              </div>

              {showPwForm && (
                <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
                  <Input
                    label={t('Contraseña actual')}
                    type="password"
                    value={currentPw}
                    onChange={e => setCurrentPw(e.target.value)}
                    placeholder="••••••••"
                  />
                  <Input
                    label={t('Nueva contraseña')}
                    type="password"
                    value={newPw}
                    onChange={e => setNewPw(e.target.value)}
                    placeholder={t('Mínimo 8 caracteres')}
                  />
                  <Input
                    label={t('Confirmar nueva contraseña')}
                    type="password"
                    value={confirmPw}
                    onChange={e => setConfirmPw(e.target.value)}
                    placeholder={t('Repite la nueva contraseña')}
                  />
                  {pwError  && <p className="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{pwError}</p>}
                  {pwSaved  && <p className="text-xs text-green font-medium">{t('✓ Contraseña actualizada')}</p>}
                  <Button type="submit" loading={pwSaving} size="sm">
                    {t('Actualizar contraseña')}
                  </Button>
                </form>
              )}
            </div>

            {/* Notificaciones */}
            <div className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-medium text-ink">{t('Notificaciones por email')}</p>
                <p className="text-xs text-muted">
                  {savingNotifs ? t('Guardando…') : t('Recibe alertas de nuevos leads')}
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={emailNotifs}
                  onChange={e => handleToggleNotifs(e.target.checked)}
                />
                <div className="w-9 h-5 bg-line rounded-full peer peer-checked:bg-green transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-4" />
              </label>
            </div>

            {/* Bot de WhatsApp 24/7 */}
            <div className="flex items-center justify-between py-3 border-t border-line">
              <div>
                <p className="text-sm font-medium text-ink">{t('Bot de WhatsApp 24/7')}</p>
                <p className="text-xs text-muted">
                  {userPlan === 'pro' || userPlan === 'agencia'
                    ? (savingBot ? t('Guardando…') : t('Responde automáticamente a tus leads con IA mientras no estás'))
                    : t('Disponible en el plan Pro')}
                </p>
              </div>
              {userPlan === 'pro' || userPlan === 'agencia' ? (
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={botEnabled}
                    onChange={e => handleToggleBot(e.target.checked)}
                  />
                  <div className="w-9 h-5 bg-line rounded-full peer peer-checked:bg-green transition-colors" />
                  <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-4" />
                </label>
              ) : (
                <Link href="/pricing" className="text-xs font-medium text-green hover:text-green-deep transition-colors flex-shrink-0">
                  {t('Mejorar →')}
                </Link>
              )}
            </div>

            {/* Follow-up automático */}
            <div className="flex items-center justify-between py-3 border-t border-line">
              <div>
                <p className="text-sm font-medium text-ink">{t('Follow-up automático')}</p>
                <p className="text-xs text-muted">
                  {userPlan === 'pro' || userPlan === 'agencia'
                    ? (savingFollow ? t('Guardando…') : t('Envía una secuencia de correos a los leads nuevos con email'))
                    : t('Disponible en el plan Pro')}
                </p>
              </div>
              {userPlan === 'pro' || userPlan === 'agencia' ? (
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={followEnabled}
                    onChange={e => handleToggleFollow(e.target.checked)}
                  />
                  <div className="w-9 h-5 bg-line rounded-full peer peer-checked:bg-green transition-colors" />
                  <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-4" />
                </label>
              ) : (
                <Link href="/pricing" className="text-xs font-medium text-green hover:text-green-deep transition-colors flex-shrink-0">
                  {t('Mejorar →')}
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* ── Zona de peligro ───────────────────────────────────────────────── */}
        <div className="bg-card border border-red-100 dark:border-red-900/30 rounded-2xl p-6">
          <h3 className="font-semibold text-red-600 text-sm mb-2">{t('Zona de peligro')}</h3>
          <p className="text-xs text-muted mb-4">
            {t('Esta acción eliminará permanentemente tu cuenta, valuaciones, leads y todos tus datos. No se puede deshacer.')}
          </p>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="text-sm font-medium text-red-600 hover:text-red-700 border border-red-200 hover:border-red-400 px-4 py-2 rounded-full transition-colors"
          >
            {t('Eliminar mi cuenta')}
          </button>
        </div>

      </div>
    </AppLayout>
  );
}
