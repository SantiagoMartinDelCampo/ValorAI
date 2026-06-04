import { cn } from '@/lib/utils';

interface NumberStepperProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  error?: string;
}

export default function NumberStepper({
  label, value, onChange, min = 0, max = 99, step = 1, hint, error,
}: NumberStepperProps) {
  const num = parseFloat(value) || 0;

  function decrement() {
    const next = Math.max(min, parseFloat((num - step).toFixed(2)));
    onChange(String(next));
  }

  function increment() {
    const next = Math.min(max, parseFloat((num + step).toFixed(2)));
    onChange(String(next));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-ink">{label}</label>
      <div className={cn(
        'flex items-center rounded-lg border overflow-hidden transition-colors',
        error ? 'border-red-400' : 'border-line hover:border-muted',
      )}>
        <button
          type="button"
          onClick={decrement}
          disabled={num <= min}
          className="w-11 h-11 flex items-center justify-center text-muted hover:text-ink hover:bg-soft disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex-shrink-0 border-r border-line"
        >
          <svg width="14" height="14" viewBox="0 0 14 2" fill="none">
            <path d="M1 1h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>
        <input
          type="number"
          value={value}
          onChange={e => onChange(e.target.value)}
          min={min}
          max={max}
          step={step}
          className="flex-1 text-center bg-card text-ink text-sm py-3 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={increment}
          disabled={num >= max}
          className="w-11 h-11 flex items-center justify-center text-muted hover:text-ink hover:bg-soft disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex-shrink-0 border-l border-line"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>
      </div>
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
