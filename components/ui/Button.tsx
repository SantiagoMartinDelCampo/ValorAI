import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, children, className, disabled, ...props }, ref) => {
    const { t } = useTranslation();
    const base = 'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-[background-color,border-color,color,opacity,transform] duration-150 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-strong';

    const variants = {
      primary: 'bg-ink text-card hover:opacity-90 active:scale-[0.98]',
      secondary: 'bg-green text-[#052E1F] hover:opacity-90 active:scale-[0.98]',
      outline: 'border border-line text-ink hover:border-line-strong hover:bg-soft bg-card active:scale-[0.98]',
      ghost: 'text-muted hover:text-ink hover:bg-soft active:scale-[0.98]',
    };

    const sizes = {
      sm: 'h-9 px-3.5 text-sm',
      md: 'h-10 px-4 text-sm',
      lg: 'h-12 px-6 text-base',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading ? (
          <>
            <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            <span>{t('Cargando…')}</span>
          </>
        ) : children}
      </button>
    );
  }
);

Button.displayName = 'Button';
export default Button;
