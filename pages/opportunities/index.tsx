import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import AppLayout from '@/components/layout/AppLayout';
import { Zap } from 'lucide-react';

export default function OpportunitiesPage() {
  return (
    <AppLayout title="Oportunidades">
      <div className="max-w-5xl mx-auto">

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-ink tracking-tight">Detección de oportunidades</h2>
          <p className="text-muted text-sm mt-1">La IA monitorea el mercado y te alerta cuando aparece una oportunidad.</p>
        </div>

        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-14 h-14 rounded-2xl bg-green-soft flex items-center justify-center mb-5">
            <Zap className="w-7 h-7 text-green-deep" />
          </div>
          <h3 className="text-lg font-semibold text-ink mb-2">Sin alertas activas</h3>
          <p className="text-muted text-sm max-w-sm leading-relaxed">
            Cuando conectemos el monitoreo de portales, aquí aparecerán propiedades con bajas de precio,
            mucho tiempo publicadas o con dueño sin agente activo — listas para que tú actúes primero.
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
