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

interface FormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  general?: string;
}

export default function SignupPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);

  function validate(): boolean {
    const errs: FormErrors = {};
    if (name.trim().length < 2) errs.name = t('Nombre muy corto');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = t('Email inválido');
    if (password.length < 8) errs.password = t('Mínimo 8 caracteres');
    if (password !== confirmPassword) errs.confirmPassword = t('Las contraseñas no coinciden');
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setErrors({});

    // 1. Registrar usuario
    const registerRes = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password }),
    });

    const registerData = await registerRes.json();

    if (!registerRes.ok) {
      setLoading(false);
      setErrors({ general: registerData.error ?? t('Error al crear cuenta') });
      return;
    }

    // 2. Iniciar sesión automáticamente
    const result = await signIn('credentials', {
      email: email.trim().toLowerCase(),
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setErrors({ general: t('Cuenta creada. Por favor inicia sesión.') });
      router.push('/auth/login');
    } else {
      router.push('/pricing?welcome=1');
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
          <p className="text-muted text-sm mt-3">{t('Crea tu cuenta — gratis por 14 días')}</p>
        </div>

        {/* Card */}
        <div className="bg-card border border-line rounded-2xl p-5 sm:p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <Input
              label={t('Nombre completo')}
              type="text"
              placeholder="Juan Pérez"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              error={errors.name}
              required
            />

            <Input
              label="Email"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              error={errors.email}
              required
            />

            <Input
              label={t('Contraseña')}
              type="password"
              placeholder={t('Mínimo 8 caracteres')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              error={errors.password}
              hint={t('Mínimo 8 caracteres')}
              required
            />

            <Input
              label={t('Confirmar contraseña')}
              type="password"
              placeholder={t('Repite tu contraseña')}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              error={errors.confirmPassword}
              required
            />

            {errors.general && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
                {errors.general}
              </div>
            )}

            <Button type="submit" loading={loading} className="w-full mt-1">
              {t('Crear cuenta gratis')}
            </Button>

            <p className="text-xs text-muted text-center">
              {t('Al registrarte aceptas nuestros')}{' '}
              <Link href="/terms" className="text-green hover:underline">{t('Términos de uso')}</Link>
              {' '}{t('y')}{' '}
              <Link href="/privacy" className="text-green hover:underline">{t('Política de privacidad')}</Link>
            </p>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-muted mt-6">
          {t('¿Ya tienes cuenta?')}{' '}
          <Link href="/auth/login" className="text-green hover:text-green-deep font-medium">
            {t('Inicia sesión')}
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
