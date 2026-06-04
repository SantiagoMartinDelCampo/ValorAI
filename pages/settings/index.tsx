/**
 * /settings
 * Configuración de la cuenta: perfil, plan (con Stripe), y opciones de cuenta.
 */
import AppLayout from '@/components/layout/AppLayout';
import { useSession } from 'next-auth/react';
import { useState, FormEvent, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { PLANS } from '@/lib/stripe';
import { cn } from '@/lib/utils';
import type { PlanKey } from '@/lib/usage';

export default function SettingsPage() {
  const { data: session, update } = useSession();
  const router = useRouter();

  const [name, setName] = useState(session?.user?.name ?? '');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [city, setCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState('');

  // Mostrar toast si viene de upgrade exitoso
  const upgraded = router.query.upgraded === '1';
  const [showUpgradeToast, setShowUpgradeToast] = useState(false);

  useEffect(() => {
    if (upgraded) {
      setShowUpgradeToast(true);
      const t = setTimeout(() => setShowUpgradeToast(false), 5000);
      return () => clearTimeout(t);
    }
  }, [upgraded]);

  // Cargar perfil actual desde Supabase al montar
  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await fetch('/api/profile');
        const json = await res.json();
        if (json.ok) {
          setName(json.data.name ?? '');
          setPhone(json.data.phone ?? '');
          setCompany(json.data.company ?? '');
          setCity(json.data.city ?? '');
        }
      } catch (e) {
        console.error('[settings:loadProfile]', e);
      }
    }
    loadProfile();
  }, []);

  const userPlan = ((session?.user as any)?.plan ?? 'trial') as PlanKey;
  const planConfig = PLANS.find(p => p.key === userPlan) ?? PLANS[0];

  const initials = (session?.user?.name ?? 'A')
    .split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:    name.trim() || undefined,
          phone:   phone.trim() || null,
          company: company.trim() || null,
          city:    city.trim() || null,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? 'Error al guardar');
      // Actualizar el nombre en la sesión de NextAuth
      if (name.trim()) {
        await update({ name: name.trim() });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  async function handleManageBilling() {
    setPortalError('');
    setPortalLoading(true);

    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error ?? 'Error al abrir portal');

      window.location.href = data.url;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      setPortalError(msg);
      setPortalLoading(false);
    }
  }

  return (
    <AppLayout title="Configuración">

      {/* Toast de upgrade exitoso */}
      {showUpgradeToast && (
        <div className="fixed top-4 right-4 z-50 bg-green text-white text-sm font-medium px-5 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <span>🎉</span>
          <span>¡Plan activado correctamente! Bienvenido al plan {planConfig.name}.</span>
        </div>
      )}

      <div className="max-w-2xl mx-auto space-y-5">

        {/* Header */}
        <div className="mb-2">
          <h2 className="text-2xl font-bold text-ink tracking-tight">Configuración</h2>
          <p className="text-muted text-sm mt-1">Administra tu cuenta y suscripción.</p>
        </div>

        {/* ── Plan actual ──────────────────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <h3 className="font-semibold text-ink text-sm">Tu plan</h3>
            <Link
              href="/pricing"
              className="text-xs font-medium text-green hover:text-green-deep transition-colors"
            >
              Ver todos los planes →
            </Link>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              {/* Badge del plan */}
              <div className="flex items-center gap-2 mb-2">
                <span className={cn(
                  'text-xs font-bold px-2.5 py-1 rounded-full border',
                  userPlan === 'trial'   && 'bg-amber-50 text-amber-700 border-amber-200',
                  userPlan === 'starter' && 'bg-blue-50 text-blue-700 border-blue-200',
                  userPlan === 'pro'     && 'bg-green-soft text-green-deep border-green-line',
                  userPlan === 'agencia' && 'bg-purple-50 text-purple-700 border-purple-200',
                )}>
                  {planConfig.name}
                </span>
                {userPlan !== 'trial' && (
                  <span className="text-xs text-muted">
                    ${planConfig.priceMXN.toLocaleString('es-MX')} MXN/mes
                  </span>
                )}
              </div>

              {/* Límites */}
              <div className="flex flex-wrap gap-3 text-xs text-muted">
                <span>{typeof planConfig.valuations === 'number' ? planConfig.valuations : '∞'} valuaciones/mes</span>
                <span>·</span>
                <span>{typeof planConfig.descriptions === 'number' ? planConfig.descriptions : '∞'} descripciones/mes</span>
                <span>·</span>
                <span>{typeof planConfig.leads === 'number' ? planConfig.leads : '∞'} leads CRM</span>
              </div>
            </div>

            {/* Botón de acción */}
            {userPlan === 'trial' ? (
              <Link
                href="/pricing"
                className="flex-shrink-0 text-sm font-semibold bg-green text-white px-4 py-2 rounded-full hover:bg-green-deep transition-colors"
              >
                Mejorar plan
              </Link>
            ) : (
              <button
                onClick={handleManageBilling}
                disabled={portalLoading}
                className="flex-shrink-0 text-sm font-medium text-muted hover:text-ink border border-line hover:border-muted px-4 py-2 rounded-full transition-colors disabled:opacity-50"
              >
                {portalLoading ? 'Cargando…' : 'Gestionar suscripción'}
              </button>
            )}
          </div>

          {portalError && (
            <p className="mt-3 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              {portalError}
            </p>
          )}

          {/* Barra de uso (trial) */}
          {userPlan === 'trial' && (
            <div className="mt-5 pt-5 border-t border-line">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted">Valuaciones usadas</span>
                <span className="text-xs font-semibold text-ink">— / 5</span>
              </div>
              <div className="w-full bg-soft rounded-full h-1.5">
                <div className="bg-green h-1.5 rounded-full" style={{ width: '0%' }} />
              </div>
              <p className="text-xs text-muted mt-2">
                Tu trial expira 14 días después del registro.{' '}
                <Link href="/pricing" className="text-green hover:underline font-medium">
                  Activa un plan para no perder acceso.
                </Link>
              </p>
            </div>
          )}
        </div>

        {/* ── Perfil ───────────────────────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink text-sm mb-5">Perfil</h3>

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
                label="Nombre completo"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
              />
              <Input
                label="Teléfono"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+52 33 1234 5678"
              />
              <Input
                label="Empresa / Inmobiliaria"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Nombre de tu empresa"
              />
              <Input
                label="Ciudad"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Guadalajara, CDMX..."
              />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" loading={saving} size="sm">
                Guardar cambios
              </Button>
              {saved && (
                <span className="text-xs text-green font-medium">✓ Guardado correctamente</span>
              )}
              {saveError && (
                <span className="text-xs text-red-600">{saveError}</span>
              )}
            </div>
          </form>
        </div>

        {/* ── Cuenta ───────────────────────────────────────────────────────── */}
        <div className="bg-card border border-line rounded-2xl p-6">
          <h3 className="font-semibold text-ink text-sm mb-4">Cuenta</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-line">
              <div>
                <p className="text-sm font-medium text-ink">Email</p>
                <p className="text-xs text-muted">{session?.user?.email}</p>
              </div>
              <button className="text-xs text-muted hover:text-ink transition-colors">Cambiar</button>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-line">
              <div>
                <p className="text-sm font-medium text-ink">Contraseña</p>
                <p className="text-xs text-muted">Última actualización: —</p>
              </div>
              <button className="text-xs text-muted hover:text-ink transition-colors">Cambiar</button>
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-ink">Notificaciones por email</p>
                <p className="text-xs text-muted">Recibe alertas de nuevos leads</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" defaultChecked className="sr-only peer" />
                <div className="w-9 h-5 bg-line rounded-full peer peer-checked:bg-green transition-colors" />
                <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-4" />
              </label>
            </div>
          </div>
        </div>

        {/* ── Zona de peligro ──────────────────────────────────────────────── */}
        <div className="bg-card border border-red-100 rounded-2xl p-6">
          <h3 className="font-semibold text-red-600 text-sm mb-3">Zona de peligro</h3>
          <p className="text-xs text-muted mb-4">
            Estas acciones son permanentes y no se pueden deshacer.
          </p>
          <button className="text-sm font-medium text-red-600 hover:text-red-700 border border-red-200 hover:border-red-400 px-4 py-2 rounded-full transition-colors">
            Eliminar cuenta
          </button>
        </div>

      </div>
    </AppLayout>
  );
}
