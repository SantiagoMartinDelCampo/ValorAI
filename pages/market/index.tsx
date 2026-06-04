import { GetServerSideProps } from 'next';
import { getSession } from 'next-auth/react';
import AppLayout from '@/components/layout/AppLayout';
import { TrendingUp } from 'lucide-react';

export default function MarketPage() {
  return (
    <AppLayout title="Análisis de mercado">
      <div className="max-w-5xl mx-auto">

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-ink tracking-tight">Análisis de mercado</h2>
          <p className="text-muted text-sm mt-1">Inteligencia de zona actualizada con datos reales de tu mercado.</p>
        </div>

        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-14 h-14 rounded-2xl bg-green-soft flex items-center justify-center mb-5">
            <TrendingUp className="w-7 h-7 text-green-deep" />
          </div>
          <h3 className="text-lg font-semibold text-ink mb-2">Próximamente</h3>
          <p className="text-muted text-sm max-w-sm leading-relaxed">
            El análisis de mercado por zona estará disponible en cuanto conectemos las fuentes de datos.
            Verás precios promedio, volumen de ventas, días en mercado y tendencias por colonia.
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
