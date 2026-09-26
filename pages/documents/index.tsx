import { GetServerSideProps } from 'next';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { useState, useRef, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { useTranslation } from '@/lib/i18n';
import { Upload, FileText, CheckCircle, Clock, ChevronDown, ChevronUp } from 'lucide-react';

interface ExtractedField {
  label: string;
  value: string;
  confidence: 'alta' | 'media' | 'baja';
}

interface ProcessedDoc {
  id: string;
  name: string;
  type: string;
  date: string;
  status: 'procesado' | 'procesando' | 'error';
  fields: ExtractedField[];
}

function normalize(raw: { id: string; name: string; doc_type?: string; fields?: ExtractedField[]; status: string; created_at: string }): ProcessedDoc {
  return {
    id: raw.id,
    name: raw.name,
    type: raw.doc_type ? raw.doc_type.charAt(0).toUpperCase() + raw.doc_type.slice(1) : 'Documento',
    date: (raw.created_at ?? new Date().toISOString()).split('T')[0],
    status: raw.status === 'procesado' ? 'procesado' : 'error',
    fields: Array.isArray(raw.fields) ? raw.fields : [],
  };
}

export default function DocumentsPage() {
  const { t } = useTranslation();
  const [docs, setDocs] = useState<ProcessedDoc[]>([]);
  const [dragging, setDragging] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/documents');
        const json = await res.json();
        if (json.ok) setDocs(json.data.map(normalize));
      } catch {
        /* silencioso: lista vacía */
      }
    })();
  }, []);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  }

  async function addFiles(files: File[]) {
    setError('');
    for (const f of files) {
      const tempId = `tmp-${Date.now()}-${f.name}`;
      setDocs(prev => [
        { id: tempId, name: f.name, type: t('Procesando…'), date: new Date().toISOString().split('T')[0], status: 'procesando', fields: [] },
        ...prev,
      ]);

      try {
        const fd = new FormData();
        fd.append('file', f);
        const res = await fetch('/api/documents', { method: 'POST', body: fd });
        const json = await res.json();

        if (!res.ok) {
          setError(json.error ?? t('Error al procesar el documento'));
          setDocs(prev => prev.filter(d => d.id !== tempId));
          continue;
        }
        setDocs(prev => prev.map(d => (d.id === tempId ? normalize(json.data) : d)));
      } catch {
        setError(t('Error de conexión al procesar el documento'));
        setDocs(prev => prev.map(d => (d.id === tempId ? { ...d, status: 'error', type: t('Error') } : d)));
      }
    }
  }

  return (
    <AppLayout title={t('Documentos OCR')}>
      <div className="max-w-5xl mx-auto">

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-ink tracking-tight">{t('Documentos')}</h2>
          <p className="text-muted text-sm mt-1">{t('Sube escrituras, prediales o contratos — la IA extrae los datos automáticamente.')}</p>
        </div>

        {/* Upload zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`mb-6 rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition-all ${
            dragging ? 'border-green bg-green-soft' : 'border-line hover:border-green-line hover:bg-soft'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            multiple
            className="hidden"
            onChange={e => e.target.files && addFiles(Array.from(e.target.files))}
          />
          <Upload className="w-8 h-8 text-muted mx-auto mb-3" />
          <p className="text-sm font-medium text-ink mb-1">{t('Arrastra documentos aquí o haz clic para seleccionar')}</p>
          <p className="text-xs text-muted">{t('PDF, JPG o PNG · Escrituras, prediales, contratos, comprobantes')}</p>
        </div>

        {error && (
          <div className="mb-6 text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        {/* How it works */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-8">
          {[
            { icon: Upload, step: '1', title: 'Sube el documento', desc: 'PDF o imagen de escritura, predial o contrato' },
            { icon: FileText, step: '2', title: 'IA extrae los datos', desc: 'OCR + IA detecta campos clave en segundos' },
            { icon: CheckCircle, step: '3', title: 'Datos listos', desc: 'Superficies, valores, adeudos: todo al sistema' },
          ].map(({ icon: Icon, step, title, desc }) => (
            <div key={step} className="bg-card border border-line rounded-2xl p-4 sm:p-5 flex items-start gap-3 text-left sm:block sm:text-center">
              <div className="w-8 h-8 rounded-full bg-green-soft text-green-deep flex items-center justify-center flex-shrink-0 sm:mx-auto sm:mb-3 text-xs font-bold">{step}</div>
              <Icon className="hidden sm:block w-5 h-5 text-green-deep mx-auto mb-2" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink mb-1">{t(title)}</p>
                <p className="text-xs text-muted leading-relaxed">{t(desc)}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Document list */}
        {docs.length > 0 && (
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-ink">{t('Documentos procesados')}</h3>
            {docs.map(doc => (
              <div key={doc.id} className="bg-card border border-line rounded-2xl overflow-hidden">
                <button
                  className="w-full flex items-center gap-4 p-4 hover:bg-soft transition-colors text-left"
                  onClick={() => setExpandedId(expandedId === doc.id ? null : doc.id)}
                >
                  <div className="w-9 h-9 rounded-xl bg-green-soft flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-green-deep" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{doc.name}</p>
                    <p className="text-xs text-muted">{t(doc.type)} · {doc.date}</p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {doc.status === 'procesado' ? (
                      <span className="flex items-center gap-1.5 text-xs text-green-deep font-medium">
                        <CheckCircle className="w-3.5 h-3.5" /> {t('Procesado')}
                      </span>
                    ) : doc.status === 'procesando' ? (
                      <span className="flex items-center gap-1.5 text-xs text-amber-600 font-medium">
                        <Clock className="w-3.5 h-3.5" /> {t('Procesando…')}
                      </span>
                    ) : (
                      <span className="text-xs text-red-500 font-medium">{t('Error')}</span>
                    )}
                    {expandedId === doc.id ? <ChevronUp className="w-4 h-4 text-muted" /> : <ChevronDown className="w-4 h-4 text-muted" />}
                  </div>
                </button>

                {expandedId === doc.id && doc.fields.length > 0 && (
                  <div className="border-t border-line">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-line">
                      {doc.fields.map((f, i) => (
                        <div key={i} className="bg-card p-4">
                          <p className="text-xs text-muted mb-1">{t(f.label)}</p>
                          <p className="text-sm font-semibold text-ink">{f.value}</p>
                          <ConfidenceBadge level={f.confidence} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {expandedId === doc.id && doc.status === 'procesando' && (
                  <div className="border-t border-line p-6 text-center">
                    <div className="w-6 h-6 border-2 border-green border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted">{t('Extrayendo datos del documento…')}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      </div>
    </AppLayout>
  );
}

function ConfidenceBadge({ level }: { level: 'alta' | 'media' | 'baja' }) {
  const { t } = useTranslation();
  const styles = { alta: 'text-green-deep', media: 'text-amber-600', baja: 'text-red-500' };
  return <span className={`text-[10px] font-medium mt-1 block ${styles[level]}`}>{t('Confianza {nivel}', { nivel: t(level) })}</span>;
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) return { redirect: { destination: '/auth/login', permanent: false } };
  return { props: {} };
};
