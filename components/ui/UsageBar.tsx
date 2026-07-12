import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

interface UsageBarProps {
  label: string;
  used: number;
  limit: number;
  suffix?: string;   // ej: '/mes', ' leads'
  monthly?: boolean; // si es false, no muestra el reset date
}

export default function UsageBar({ label, used, limit, suffix = '/mes', monthly = true }: UsageBarProps) {
  const { t } = useTranslation();
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  const barColor =
    pct >= 90 ? 'bg-red-500' :
    pct >= 70 ? 'bg-amber-400' :
    'bg-green';

  const textColor =
    pct >= 90 ? 'text-red-600' :
    pct >= 70 ? 'text-amber-600' :
    'text-muted';

  if (limit === 0) {
    return (
      <div className="flex items-center justify-between text-xs text-muted py-0.5">
        <span>{label}</span>
        <span className="font-medium">{t('No disponible en este plan')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-ink font-medium">{label}</span>
        <span className={cn('text-xs font-semibold tabular-nums', textColor)}>
          {used} / {limit}{suffix}
        </span>
      </div>
      <div className="w-full bg-soft rounded-full h-1.5 overflow-hidden">
        <div
          className={cn('h-1.5 rounded-full transition-all duration-500', barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
