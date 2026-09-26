import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, CornerDownLeft, Plus, Search, UserPlus, Users } from 'lucide-react';
import { cn, formatMXN } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import type { Lead, Valuation } from '@/lib/types';

export interface PaletteNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: PaletteNavItem[];
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

const MAX_RESULTS = 6;

export default function CommandPalette({ open, onClose, navItems }: CommandPaletteProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [valuations, setValuations] = useState<Valuation[] | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    requestAnimationFrame(() => inputRef.current?.focus());
    if (valuations === null) {
      fetch('/api/valuations?limit=50')
        .then(r => (r.ok ? r.json() : null))
        .then(j => setValuations(j?.data ?? []))
        .catch(() => setValuations([]));
    }
    if (leads === null) {
      fetch('/api/leads')
        .then(r => (r.ok ? r.json() : null))
        .then(j => setLeads(j?.data ?? []))
        .catch(() => setLeads([]));
    }
  }, [open, valuations, leads]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const match = (...fields: (string | null | undefined)[]) =>
      !q || fields.some(f => f?.toLowerCase().includes(q));

    const actions: PaletteItem[] = [
      { id: 'new-valuation', group: t('Acciones'), label: t('Nueva valuación'), icon: Plus, href: '/valuations/new' },
      { id: 'new-lead', group: t('Acciones'), label: t('Agregar lead'), icon: UserPlus, href: '/crm?new=1' },
    ].filter(a => match(a.label));

    const nav: PaletteItem[] = navItems
      .map(n => ({ id: `nav-${n.href}`, group: t('Ir a'), label: t(n.label), icon: n.icon, href: n.href }))
      .filter(n => match(n.label));

    const vals: PaletteItem[] = (valuations ?? [])
      .filter(v => match(v.title, v.address, v.city))
      .slice(0, q ? MAX_RESULTS : 3)
      .map(v => ({
        id: `v-${v.id}`,
        group: t('Valuaciones'),
        label: v.title || v.address,
        hint: v.price_estimate ? formatMXN(v.price_estimate) : undefined,
        icon: Building2,
        href: `/valuations/${v.id}`,
      }));

    const lds: PaletteItem[] = (leads ?? [])
      .filter(l => match(l.name, l.email, l.phone))
      .slice(0, q ? MAX_RESULTS : 3)
      .map(l => ({
        id: `l-${l.id}`,
        group: t('Leads'),
        label: l.name,
        hint: l.phone ?? l.email ?? undefined,
        icon: Users,
        href: `/crm?lead=${l.id}`,
      }));

    return [...actions, ...vals, ...lds, ...nav];
  }, [query, valuations, leads, navItems, t]);

  useEffect(() => {
    setActive(i => Math.min(i, Math.max(0, items.length - 1)));
  }, [items.length]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function go(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(i => (i + 1) % Math.max(1, items.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(i => (i - 1 + items.length) % Math.max(1, items.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(items[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }

  let lastGroup = '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('Buscar')}
            className="relative w-full max-w-xl rounded-2xl border border-line bg-card shadow-pop overflow-hidden"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
              <Search className="w-4 h-4 text-muted flex-shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => { setQuery(e.target.value); setActive(0); }}
                placeholder={t('Busca un lead, una dirección o una acción…')}
                aria-label={t('Buscar')}
                aria-controls="command-results"
                aria-activedescendant={items[active] ? `cmd-${items[active].id}` : undefined}
                className="flex-1 bg-transparent outline-none text-[15px] text-ink placeholder:text-muted"
              />
              <kbd className="text-[11px] text-muted border border-line rounded-md px-1.5 py-0.5">esc</kbd>
            </div>

            <div ref={listRef} id="command-results" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted">{t('Sin resultados')}</p>
              ) : (
                items.map((item, index) => {
                  const showGroup = item.group !== lastGroup;
                  lastGroup = item.group;
                  const Icon = item.icon;
                  const selected = index === active;
                  return (
                    <div key={item.id}>
                      {showGroup && (
                        <div className="px-3 pt-3 pb-1.5 text-[11px] uppercase tracking-wider text-muted">
                          {item.group}
                        </div>
                      )}
                      <button
                        id={`cmd-${item.id}`}
                        role="option"
                        aria-selected={selected}
                        data-index={index}
                        onMouseMove={() => setActive(index)}
                        onClick={() => go(item)}
                        className={cn(
                          'w-full h-11 flex items-center gap-3 px-3 rounded-xl text-left text-sm transition-colors duration-100',
                          selected ? 'bg-soft text-ink' : 'text-ink'
                        )}
                      >
                        <span className="w-7 h-7 rounded-lg border border-line flex items-center justify-center flex-shrink-0 text-muted">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.hint && <span className="text-xs text-muted tabular truncate max-w-[40%]">{item.hint}</span>}
                        {selected && <CornerDownLeft className="w-3.5 h-3.5 text-muted flex-shrink-0" />}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
