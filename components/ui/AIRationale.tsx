import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

interface Props {
  text: string;
  label?: string;
}

export default function AIRationale({ text, label = 'Ver razonamiento IA' }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div className="border-t border-line mt-3 pt-3">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 text-xs text-muted hover:text-ink transition-colors w-full text-left group"
      >
        <span className={cn(
          'inline-flex items-center justify-center w-4 h-4 rounded-full border border-line text-muted transition-transform duration-200 flex-shrink-0',
          open && 'rotate-180'
        )}>
          ▾
        </span>
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-green-deep" />
          {t(label)}
        </span>
      </button>

      {open && (
        <div className="mt-3 bg-soft rounded-xl p-4 border border-line">
          <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3" /> {t('Razonamiento de la IA')}
          </p>
          <p className="text-sm text-ink leading-relaxed whitespace-pre-line">{text}</p>
        </div>
      )}
    </div>
  );
}
