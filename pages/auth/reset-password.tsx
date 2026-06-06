import { useState, FormEvent } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import type { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Logo from '@/components/ui/Logo';
import AuthLayout from '@/components/layout/AuthLayout';

export default function ResetPasswordPage() {
  const router = useRouter();
  const token = (router.query.token as string) ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('El enlace es inválido. Solicita uno nuevo.');
      return;
    }
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Error al restablecer la contraseña');
      setDone(true);
      setTimeout(() => router.push('/auth/login'), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al restablecer la contraseña');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-sm mx-auto">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex justify-center text-ink">
            <Logo height={26} />
          </Link>
          <p className="text-muted text-sm mt-3">Crea una nueva contraseña</p>
        </div>

        <div className="bg-card border border-line rounded-2xl p-5 sm:p-8 shadow-sm">
          {done ? (
            <div className="text-center">
              <h1 className="text-lg font-semibold text-ink mb-2">Contraseña actualizada</h1>
              <p className="text-sm text-muted leading-relaxed">
                Tu contraseña se restableció correctamente. Te redirigimos para iniciar sesión…
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <Input
                label="Nueva contraseña"
                type="password"
                placeholder="Mínimo 8 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <Input
                label="Confirmar contraseña"
                type="password"
                placeholder="Repite la contraseña"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                error={error || undefined}
                required
              />
              <Button type="submit" loading={loading} className="w-full mt-1">
                Restablecer contraseña
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-muted mt-6">
          <Link href="/auth/login" className="text-green hover:text-green-deep font-medium">
            ← Volver a iniciar sesión
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (session) {
    return { redirect: { destination: '/dashboard', permanent: false } };
  }
  return { props: {} };
};
