import { useState, FormEvent } from 'react';
import { signIn } from 'next-auth/react';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { useRouter } from 'next/router';
import Link from 'next/link';
import type { GetServerSideProps } from 'next';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Logo from '@/components/ui/Logo';
import AuthLayout from '@/components/layout/AuthLayout';
import { useTranslation } from '@/lib/i18n';

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const callbackUrl = (router.query.callbackUrl as string) ?? '/dashboard';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await signIn('credentials', {
      email: email.trim().toLowerCase(),
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError(result.error);
    } else {
      router.push(callbackUrl);
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-sm mx-auto">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex justify-center text-ink py-2" aria-label="ValorAI">
            <Logo height={26} />
          </Link>
          <p className="text-muted text-sm mt-3">{t('Inicia sesión en tu cuenta')}</p>
        </div>

        {/* Card */}
        <div className="bg-card border border-line rounded-2xl p-5 sm:p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <Input
              label="Email"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-ink">{t('Contraseña')}</label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs text-green-deep hover:text-ink font-medium py-2 -my-2"
                >
                  {t('¿Olvidaste tu contraseña?')}
                </Link>
              </div>
              <Input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                error={error || undefined}
              />
            </div>

            <Button type="submit" loading={loading} className="w-full mt-1">
              {t('Entrar')}
            </Button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-muted mt-6">
          {t('¿No tienes cuenta?')}{' '}
          <Link href="/auth/signup" className="text-green hover:text-green-deep font-medium">
            {t('Regístrate gratis')}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

// Si ya está autenticado, redirigir al dashboard
export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (session) {
    return { redirect: { destination: '/dashboard', permanent: false } };
  }
  return { props: {} };
};
