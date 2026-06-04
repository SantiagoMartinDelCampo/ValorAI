import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import AppLayout from '@/components/layout/AppLayout';
import { ArrowLeftRight } from 'lucide-react';

export default function MatchingPage() {
  return (
    <AppLayout title="Matching IA">
      <div className="max-w-5xl mx-auto">

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-ink tracking-tight">Matching inteligente</h2>
          <p className="text-muted text-sm mt-1">La IA cruza tus leads con tu inventario y detecta los pares perfectos.</p>
        </div>

        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-14 h-14 rounded-2xl bg-green-soft flex items-center justify-center mb-5">
            <ArrowLeftRight className="w-7 h-7 text-green-deep" />
          </div>
          <h3 className="text-lg font-semibold text-ink mb-2">Sin matches todavía</h3>
          <p className="text-muted text-sm max-w-sm leading-relaxed">
            Agrega leads a tu CRM y registra valuaciones en el sistema.
            Una vez que tengas ambos, la IA los cruzará automáticamente y te mostrará los pares con mayor compatibilidad.
          </p>
        </div>

      </div>
    </AppLayout>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getSession(ctx);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
