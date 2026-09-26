import { useState, FormEvent } from 'react';
import Link from 'next/link';
import type { GetServerSideProps } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Logo from '@/components/ui/Logo';
import AuthLayout from '@/components/layout/AuthLayout';
import { useTranslation } from '@/lib/i18n';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? t('Error al enviar el enlace'));
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Error al enviar el enlace'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-sm mx-auto">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex justify-center text-ink py-2" aria-label="ValorAI">
            <Logo height={26} />
          </Link>
          <p className="text-muted text-sm mt-3">{t('Recupera el acceso a tu cuenta')}</p>
        </div>

        <div className="bg-card border border-line rounded-2xl p-5 sm:p-8 shadow-sm">
          {sent ? (
            <div className="text-center">
              <h1 className="text-lg font-semibold text-ink mb-2">{t('Revisa tu correo')}</h1>
              <p className="text-sm text-muted leading-relaxed">
                {t('Si existe una cuenta con')} <span className="text-ink font-medium">{email.trim().toLowerCase()}</span>{t(', te enviamos un enlace para restablecer tu contraseña. Expira en 1 hora.')}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <p className="text-sm text-muted">
                {t('Ingresa tu email y te enviaremos un enlace para crear una nueva contraseña.')}
              </p>
              <Input
                label="Email"
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                error={error || undefined}
                required
              />
              <Button type="submit" loading={loading} className="w-full mt-1">
                {t('Enviar enlace')}
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-muted mt-6">
          <Link href="/auth/login" className="text-green hover:text-green-deep font-medium">
            {t('← Volver a iniciar sesión')}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (session) {
    return { redirect: { destination: '/dashboard', permanent: false } };
  }
  return { props: {} };
};
