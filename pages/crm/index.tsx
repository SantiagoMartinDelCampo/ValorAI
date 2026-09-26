/**
 * /crm — CRM Kanban
 * Board con 6 columnas: Nuevo · Contactado · Visita · Oferta · Cerrado · Perdido
 * Drag & drop nativo entre columnas (HTML5 DnD API, sin librerías extra)
 * Modal para crear / editar leads
 */
import { useState, useEffect, useRef, FormEvent } from 'react';
import { useRouter } from 'next/router';
import { LayoutGroup, motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import type { GetServerSideProps } from 'next';
import { useTranslation } from '@/lib/i18n';
import AppLayout from '@/components/layout/AppLayout';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import AIRationale from '@/components/ui/AIRationale';
import WhatsAppChat from '@/components/ui/WhatsAppChat';
import { cn } from '@/lib/utils';
import type { Lead, LeadStatus, PropertyType } from '@/lib/types';
import Link from 'next/link';
import { Users, Sparkles, Loader2, Plus } from 'lucide-react';

// ─── Config de columnas ───────────────────────────────────────────────────────
// Un solo acento: las etapas avanzan en escala de grises y solo "Cerrado" usa el verde.
const COLUMNS: { status: LeadStatus; label: string; dot: string }[] = [
  { status: 'nuevo',      label: 'Nuevo',      dot: 'bg-line-strong' },
  { status: 'contactado', label: 'Contactado', dot: 'bg-muted' },
  { status: 'visita',     label: 'Visita',     dot: 'bg-muted' },
  { status: 'oferta',     label: 'Oferta',     dot: 'bg-ink' },
  { status: 'cerrado',    label: 'Cerrado',    dot: 'bg-green' },
  { status: 'perdido',    label: 'Perdido',    dot: 'bg-line' },
];

const OPEN_STATUSES: LeadStatus[] = ['nuevo', 'contactado', 'visita', 'oferta'];

function leadValue(lead: Lead) {
  return lead.budget_max ?? lead.budget_min ?? 0;
}

function fmtMillions(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${n}`;
}

const SOURCES = ['manual', 'whatsapp', 'web', 'referido'] as const;
const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'casa',    label: 'Casa' },
  { value: 'depto',   label: 'Departamento' },
  { value: 'local',   label: 'Local' },
  { value: 'terreno', label: 'Terreno' },
  { value: 'oficina', label: 'Oficina' },
];

// ─── Tipos del formulario ─────────────────────────────────────────────────────
interface LeadFormState {
  name: string;
  email: string;
  phone: string;
  source: string;
  status: LeadStatus;
  budget_min: string;
  budget_max: string;
  property_type: PropertyType | '';
  notes: string;
  score: string;
}

const EMPTY_FORM: LeadFormState = {
  name: '', email: '', phone: '', source: 'manual',
  status: 'nuevo', budget_min: '', budget_max: '',
  property_type: '', notes: '', score: '0',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtBudget(min?: number | null, max?: number | null): string {
  if (!min && !max) return '';
  const fmt = (n: number) =>
    n >= 1_000_000
      ? `$${(n / 1_000_000).toFixed(1)}M`
      : `$${(n / 1_000).toFixed(0)}K`;
  if (min && max) return `${fmt(min)} – ${fmt(max)}`;
  if (min) return `desde ${fmt(min)}`;
  if (max) return `hasta ${fmt(max)}`;
  return '';
}

function initials(name: string) {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function CRMPage() {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const isTrial = (session?.user as any)?.plan === 'trial' || !(session?.user as any)?.plan;

  const [leads, setLeads]           = useState<Lead[]>([]);
  const [loading, setLoading]       = useState(true);
  const [modalOpen, setModalOpen]   = useState(false);
  const [editLead, setEditLead]     = useState<Lead | null>(null);
  const [form, setForm]             = useState<LeadFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof LeadFormState, string>>>({});
  const [saving, setSaving]         = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [scoring, setScoring]       = useState(false);
  const [scoreResult, setScoreResult] = useState<{ label: string; reasoning: string; actions: string[] } | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);

  // DnD state
  const dragId = useRef<string | null>(null);
  const [justMoved, setJustMoved] = useState<string | null>(null);
  const router = useRouter();

  // ── Carga inicial ───────────────────────────────────────────────────────────
  useEffect(() => { fetchLeads(); }, []);

  async function fetchLeads() {
    setLoading(true);
    try {
      const res  = await fetch('/api/leads');
      const json = await res.json();
      if (json.ok) setLeads(json.data ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  // Desde la paleta ⌘K: /crm?new=1 abre el formulario, /crm?lead=<id> abre ese lead.
  useEffect(() => {
    if (loading || !router.isReady) return;
    const { new: isNew, lead: leadId } = router.query;
    if (!isNew && !leadId) return;
    if (isNew) openCreate();
    else {
      const lead = leads.find(l => l.id === leadId);
      if (lead) openEdit(lead);
    }
    router.replace('/crm', undefined, { shallow: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, router.isReady, router.query]);

  // ── Abrir modal ─────────────────────────────────────────────────────────────
  function openCreate(defaultStatus: LeadStatus = 'nuevo') {
    setEditLead(null);
    setForm({ ...EMPTY_FORM, status: defaultStatus });
    setFormErrors({});
    setDeleteConfirm(false);
    setModalOpen(true);
  }

  function openEdit(lead: Lead) {
    setEditLead(lead);
    setForm({
      name:          lead.name,
      email:         lead.email ?? '',
      phone:         lead.phone ?? '',
      source:        lead.source,
      status:        lead.status,
      budget_min:    lead.budget_min?.toString() ?? '',
      budget_max:    lead.budget_max?.toString() ?? '',
      property_type: (lead.property_type as PropertyType) ?? '',
      notes:         lead.notes ?? '',
      score:         lead.score?.toString() ?? '0',
    });
    setFormErrors({});
    setDeleteConfirm(false);
    setScoreResult(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditLead(null);
    setDeleteConfirm(false);
  }

  function setField(key: keyof LeadFormState, val: string) {
    setForm(p => ({ ...p, [key]: val }));
    setFormErrors(p => ({ ...p, [key]: undefined }));
  }

  // ── Validación ──────────────────────────────────────────────────────────────
  function validate(): boolean {
    const errs: Partial<Record<keyof LeadFormState, string>> = {};
    if (form.name.trim().length < 2) errs.name = t('Nombre requerido');
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = t('Email inválido');
    if (form.budget_min && isNaN(Number(form.budget_min))) errs.budget_min = t('Número inválido');
    if (form.budget_max && isNaN(Number(form.budget_max))) errs.budget_max = t('Número inválido');
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  // ── Guardar ─────────────────────────────────────────────────────────────────
  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);

    const payload = {
      name:          form.name.trim(),
      email:         form.email.trim() || null,
      phone:         form.phone.trim() || null,
      source:        form.source,
      status:        form.status,
      budget_min:    form.budget_min ? Number(form.budget_min) : null,
      budget_max:    form.budget_max ? Number(form.budget_max) : null,
      property_type: form.property_type || null,
      notes:         form.notes.trim() || null,
      score:         Number(form.score) || 0,
    };

    try {
      const url    = editLead ? `/api/leads/${editLead.id}` : '/api/leads';
      const method = editLead ? 'PATCH' : 'POST';
      const res    = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      if (editLead) {
        setLeads(prev => prev.map(l => l.id === editLead.id ? json.data : l));
      } else {
        setLeads(prev => [json.data, ...prev]);
      }
      closeModal();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  // ── Eliminar ────────────────────────────────────────────────────────────────
  async function handleDelete(id: string) {
    await fetch(`/api/leads/${id}`, { method: 'DELETE' });
    setLeads(prev => prev.filter(l => l.id !== id));
    closeModal();
  }

  // ── AI Score ────────────────────────────────────────────────────────────────
  async function handleAiScore() {
    if (!editLead) return;
    setScoring(true);
    setScoreResult(null);
    setScoreError(null);
    try {
      const res = await fetch(`/api/leads/${editLead.id}/score`, { method: 'POST' });
      const json = await res.json();
      if (res.ok) {
        setField('score', String(json.score));
        setScoreResult({ label: json.label, reasoning: json.reasoning, actions: json.actions ?? [] });
        setLeads(prev => prev.map(l => l.id === editLead.id ? { ...l, score: json.score } : l));
      } else {
        setScoreError(json.error ?? t('No se pudo calcular el score. Intenta de nuevo.'));
      }
    } catch {
      setScoreError(t('Error de conexión al calcular el score.'));
    } finally {
      setScoring(false);
    }
  }

  // ── Drag & Drop ─────────────────────────────────────────────────────────────
  function onDragStart(leadId: string) {
    dragId.current = leadId;
  }

  async function onDrop(targetStatus: LeadStatus) {
    const id = dragId.current;
    if (!id) return;
    dragId.current = null;

    const lead = leads.find(l => l.id === id);
    if (!lead || lead.status === targetStatus) return;

    // Optimistic update
    setLeads(prev => prev.map(l => l.id === id ? { ...l, status: targetStatus } : l));
    setJustMoved(id);
    setTimeout(() => setJustMoved(cur => (cur === id ? null : cur)), 1200);

    try {
      await fetch(`/api/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: targetStatus }),
      });
    } catch {
      // Revert on error
      setLeads(prev => prev.map(l => l.id === id ? { ...l, status: lead.status } : l));
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  const openLeads = leads.filter(l => OPEN_STATUSES.includes(l.status));
  const pipelineValue = openLeads.reduce((sum, l) => sum + leadValue(l), 0);

  if (isTrial) {
    return (
      <AppLayout title="CRM">
        <div className="max-w-xl mx-auto mt-20 text-center">
          <Users className="w-12 h-12 text-muted mx-auto mb-5 opacity-40" />
          <h2 className="text-2xl font-bold text-ink mb-3">{t('CRM disponible en planes de pago')}</h2>
          <p className="text-muted text-sm mb-8 leading-relaxed">
            {t('El CRM con Kanban, seguimiento de leads y pipeline de ventas está disponible a partir del plan Starter. Activa tu plan para empezar a gestionar tus clientes.')}
          </p>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-ink text-card font-medium hover:opacity-90 transition-opacity"
          >
            {t('Ver planes')} →
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="CRM">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-medium text-ink tracking-tight">Pipeline</h2>
          <p className="text-muted text-sm mt-1">
            {loading ? (
              <Skeleton className="h-3 w-48 inline-block" />
            ) : (
              <>
                <span className="text-ink font-medium tabular">{fmtMillions(pipelineValue)}</span>{' '}
                {t('en negociación')} · {t('{n} leads activos', { n: openLeads.length })}
              </>
            )}
          </p>
        </div>
        <Button onClick={() => openCreate()}>
          <Plus className="w-4 h-4" /> {t('Nuevo lead')}
        </Button>
      </div>

      {/* Board */}
      {loading ? (
        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory md:snap-none pb-6 -mx-5 px-5 md:-mx-1 md:px-1 scroll-px-5 md:scroll-px-0">
          {COLUMNS.map(col => (
            <div
              key={col.status}
              className="w-[85%] max-w-[320px] flex-shrink-0 snap-start md:w-64 rounded-2xl bg-soft border border-line flex flex-col"
            >
              <div className="flex items-center gap-2 px-4 py-3">
                <span className={cn('w-2 h-2 rounded-full', col.dot)} />
                <span className="text-sm font-semibold text-ink">{t(col.label)}</span>
              </div>
              <div className="flex flex-col gap-2 p-3">
                {[0, 1].map(i => (
                  <div key={i} className="bg-card rounded-xl border border-line p-3">
                    <div className="flex items-start gap-2">
                      <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                      <div className="flex-1 flex flex-col gap-1.5">
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <LayoutGroup>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory md:snap-none pb-6 -mx-5 px-5 md:-mx-1 md:px-1 scroll-px-5 md:scroll-px-0">
            {COLUMNS.map(col => {
              const colLeads = leads.filter(l => l.status === col.status);
              return (
                <KanbanColumn
                  key={col.status}
                  col={col}
                  leads={colLeads}
                  justMoved={justMoved}
                  onDrop={onDrop}
                  onDragStart={onDragStart}
                  onEdit={openEdit}
                  onAddClick={() => openCreate(col.status)}
                />
              );
            })}
          </div>
        </LayoutGroup>
      )}

      {/* Modal */}
      {modalOpen && (
        <LeadModal
          form={form}
          errors={formErrors}
          saving={saving}
          isEdit={!!editLead}
          deleteConfirm={deleteConfirm}
          editLeadId={editLead?.id ?? null}
          scoring={scoring}
          scoreResult={scoreResult}
          scoreError={scoreError}
          setField={setField}
          onSave={handleSave}
          onClose={closeModal}
          onDeleteRequest={() => setDeleteConfirm(true)}
          onDeleteConfirm={() => editLead && handleDelete(editLead.id)}
          onDeleteCancel={() => setDeleteConfirm(false)}
          onAiScore={handleAiScore}
        />
      )}
    </AppLayout>
  );
}

// ─── KanbanColumn ─────────────────────────────────────────────────────────────
function KanbanColumn({
  col, leads, justMoved, onDrop, onDragStart, onEdit, onAddClick,
}: {
  col: typeof COLUMNS[number];
  leads: Lead[];
  justMoved: string | null;
  onDrop: (s: LeadStatus) => void;
  onDragStart: (id: string) => void;
  onEdit: (l: Lead) => void;
  onAddClick: () => void;
}) {
  const { t } = useTranslation();
  const [dragOver, setDragOver] = useState(false);

  return (
    <div
      className={cn(
        'w-[85%] max-w-[320px] flex-shrink-0 snap-start md:w-64 rounded-2xl bg-soft border flex flex-col transition-colors duration-150',
        dragOver ? 'border-line-strong' : 'border-line'
      )}
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={() => { setDragOver(false); onDrop(col.status); }}
    >
      {/* Column header */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <span className={cn('w-1.5 h-1.5 rounded-full', col.dot)} />
        <span className="text-sm font-medium text-ink">{t(col.label)}</span>
        <span className="text-xs text-muted tabular">{leads.length}</span>
        <span className="ml-auto text-xs text-muted tabular">
          {leads.length > 0 ? fmtMillions(leads.reduce((sum, l) => sum + leadValue(l), 0)) : ''}
        </span>
        <button
          onClick={onAddClick}
          className="w-6 h-6 flex items-center justify-center text-muted hover:text-ink hover:bg-card rounded-md transition-colors"
          aria-label={t('Agregar lead')}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-2 p-3 flex-1 min-h-[120px]">
        {leads.map(lead => (
          <LeadCard key={lead.id} lead={lead} highlight={lead.id === justMoved} onDragStart={onDragStart} onEdit={onEdit} />
        ))}
        {leads.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-xs text-muted py-4">
            {t('Sin leads')}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── LeadCard ─────────────────────────────────────────────────────────────────
function LeadCard({
  lead, highlight, onDragStart, onEdit,
}: {
  lead: Lead;
  highlight: boolean;
  onDragStart: (id: string) => void;
  onEdit: (l: Lead) => void;
}) {
  const budget = fmtBudget(lead.budget_min, lead.budget_max);

  // layoutId anima la tarjeta de su columna anterior a la nueva al soltarla.
  return (
    <motion.div layoutId={lead.id} transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
    <div
      draggable
      onDragStart={() => onDragStart(lead.id)}
      onClick={() => onEdit(lead)}
      className={cn(
        'bg-card rounded-xl border p-3 cursor-grab active:cursor-grabbing select-none transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-md',
        highlight ? 'border-green' : 'border-line hover:border-line-strong'
      )}
    >
      <div className="flex items-start gap-2">
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full bg-soft border border-line flex items-center justify-center text-xs font-semibold text-ink flex-shrink-0">
          {initials(lead.name)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{lead.name}</p>
          {lead.phone && (
            <p className="text-xs text-muted truncate">{lead.phone}</p>
          )}
          {lead.email && !lead.phone && (
            <p className="text-xs text-muted truncate">{lead.email}</p>
          )}
        </div>
      </div>

      {/* Budget + property type */}
      {(budget || lead.property_type) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {lead.property_type && (
            <span className="text-xs bg-soft text-muted rounded-full px-2 py-0.5 capitalize">
              {lead.property_type}
            </span>
          )}
          {budget && (
            <span className="text-xs bg-soft text-ink rounded-full px-2 py-0.5 tabular">
              {budget}
            </span>
          )}
        </div>
      )}

      {/* Score bar */}
      {lead.score > 0 && (
        <div className="mt-2 flex items-center gap-1">
          <div className="flex-1 h-1 rounded-full bg-line">
            <div
              className={cn('h-1 rounded-full transition-all', lead.score >= 80 ? 'bg-green' : 'bg-muted')}
              style={{ width: `${lead.score}%` }}
            />
          </div>
          <span className="text-xs text-muted">{lead.score}</span>
        </div>
      )}

      {/* Source badge */}
      <div className="mt-2">
        <span className="text-[10px] text-muted uppercase tracking-wide">{lead.source}</span>
      </div>
    </div>
    </motion.div>
  );
}

// ─── LeadModal ────────────────────────────────────────────────────────────────
function LeadModal({
  form, errors, saving, isEdit, deleteConfirm, editLeadId,
  scoring, scoreResult, scoreError,
  setField, onSave, onClose,
  onDeleteRequest, onDeleteConfirm, onDeleteCancel, onAiScore,
}: {
  form: LeadFormState;
  errors: Partial<Record<keyof LeadFormState, string>>;
  saving: boolean;
  isEdit: boolean;
  deleteConfirm: boolean;
  editLeadId: string | null;
  scoring: boolean;
  scoreResult: { label: string; reasoning: string; actions: string[] } | null;
  scoreError: string | null;
  setField: (k: keyof LeadFormState, v: string) => void;
  onSave: (e: FormEvent) => void;
  onClose: () => void;
  onDeleteRequest: () => void;
  onDeleteConfirm: () => void;
  onDeleteCancel: () => void;
  onAiScore: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line sticky top-0 bg-card rounded-t-2xl z-10">
          <h3 className="font-bold text-ink text-lg">
            {isEdit ? t('Editar lead') : t('Nuevo lead')}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-soft transition-colors text-xl leading-none"
          >
            ×
          </button>
        </div>

        <form onSubmit={onSave} className="p-6 flex flex-col gap-4">
          {/* Nombre */}
          <Input
            label={t('Nombre *')}
            type="text"
            placeholder="Juan García"
            value={form.name}
            onChange={e => setField('name', e.target.value)}
            error={errors.name}
            required
          />

          {/* Email + Teléfono */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Email"
              type="email"
              placeholder="juan@email.com"
              value={form.email}
              onChange={e => setField('email', e.target.value)}
              error={errors.email}
            />
            <Input
              label={t('Teléfono')}
              type="tel"
              placeholder="+52 55 1234 5678"
              value={form.phone}
              onChange={e => setField('phone', e.target.value)}
            />
          </div>

          {/* Fuente + Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-ink">{t('Fuente')}</label>
              <select
                value={form.source}
                onChange={e => setField('source', e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
              >
                {SOURCES.map(s => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-ink">{t('Estado')}</label>
              <select
                value={form.status}
                onChange={e => setField('status', e.target.value as LeadStatus)}
                className="w-full px-3 py-2.5 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
              >
                {COLUMNS.map(c => (
                  <option key={c.status} value={c.status}>{t(c.label)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Presupuesto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={t('Presupuesto mínimo (MXN)')}
              type="number"
              placeholder="1500000"
              value={form.budget_min}
              onChange={e => setField('budget_min', e.target.value)}
              error={errors.budget_min}
            />
            <Input
              label={t('Presupuesto máximo (MXN)')}
              type="number"
              placeholder="3000000"
              value={form.budget_max}
              onChange={e => setField('budget_max', e.target.value)}
              error={errors.budget_max}
            />
          </div>

          {/* Tipo de propiedad */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-ink">{t('Tipo de propiedad')}</label>
            <select
              value={form.property_type}
              onChange={e => setField('property_type', e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-line bg-card text-ink text-sm outline-none focus:border-line-strong focus:ring-2 focus:ring-line transition-colors"
            >
              <option value="">{t('Sin especificar')}</option>
              {PROPERTY_TYPES.map(pt => (
                <option key={pt.value} value={pt.value}>{pt.label}</option>
              ))}
            </select>
          </div>

          {/* Lead score */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-ink">
                Lead score: <span className="text-green font-bold">{form.score}</span>/100
              </label>
              {isEdit && (
                <button
                  type="button"
                  onClick={onAiScore}
                  disabled={scoring}
                  className="text-xs text-green hover:text-green-deep font-medium transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {scoring ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Analizando…</>
                  ) : (
                    <><Sparkles className="w-3.5 h-3.5" /> Score con IA</>
                  )}
                </button>
              )}
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={form.score}
              onChange={e => setField('score', e.target.value)}
              className="w-full accent-green"
            />
            {scoreError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mt-1">{scoreError}</p>
            )}
            {scoreResult && (
              <div className="bg-green-soft rounded-xl p-3 space-y-2 mt-1">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    'text-xs font-bold px-2 py-0.5 rounded-full border',
                    Number(form.score) >= 70
                      ? 'bg-green-soft text-green-deep border-green-line'
                      : Number(form.score) >= 40
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-soft text-muted border-line'
                  )}>
                    {scoreResult.label}
                  </span>
                </div>
                {scoreResult.actions.length > 0 && (
                  <ul className="space-y-1">
                    {scoreResult.actions.map(a => (
                      <li key={a} className="text-xs text-green-deep flex gap-1.5">
                        <span>→</span>{a}
                      </li>
                    ))}
                  </ul>
                )}
                {scoreResult.reasoning && (
                  <AIRationale text={scoreResult.reasoning} label={t('Ver razonamiento del score')} />
                )}
              </div>
            )}
          </div>

          {/* Notas */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-ink">{t('Notas')}</label>
            <textarea
              placeholder={t('Interesado en zona norte, busca propiedad con jardín...')}
              value={form.notes}
              onChange={e => setField('notes', e.target.value)}
              rows={3}
              maxLength={3000}
              className="w-full px-4 py-3 rounded-lg border border-line bg-card text-ink text-sm outline-none placeholder:text-muted focus:border-line-strong focus:ring-2 focus:ring-line resize-none transition-colors"
            />
          </div>

          {/* WhatsApp */}
          {isEdit && editLeadId && (
            <WhatsAppChat leadId={editLeadId} phone={form.phone} />
          )}

          {/* Acciones */}
          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" loading={saving} className="flex-1">
              {isEdit ? t('Guardar cambios') : t('Crear lead')}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm text-muted hover:text-ink transition-colors"
            >
              Cancelar
            </button>
          </div>

          {/* Eliminar */}
          {isEdit && (
            <div className="border-t border-line pt-4">
              {deleteConfirm ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-red-600 flex-1">{t('¿Eliminar este lead?')}</span>
                  <button
                    type="button"
                    onClick={onDeleteConfirm}
                    className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Eliminar
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteCancel}
                    className="px-4 py-2 text-sm text-muted hover:text-ink transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onDeleteRequest}
                  className="text-sm text-red-500 hover:text-red-700 transition-colors"
                >
                  {t('Eliminar lead')}
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (!session) {
    return { redirect: { destination: '/auth/login', permanent: false } };
  }
  return { props: {} };
};
