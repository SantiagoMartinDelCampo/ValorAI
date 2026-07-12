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
    const base = 'inline-flex items-center justify-center gap-2 font-medium rounded-full transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

    const variants = {
      primary: 'bg-green text-white hover:bg-green-deep active:scale-[0.98]',
      secondary: 'bg-ink text-white hover:bg-black active:scale-[0.98]',
      outline: 'border border-line text-ink hover:border-ink bg-card active:scale-[0.98]',
      ghost: 'text-muted hover:text-ink hover:bg-soft active:scale-[0.98]',
    };

    const sizes = {
      sm: 'px-4 py-2 text-sm',
      md: 'px-6 py-3 text-sm',
      lg: 'px-8 py-4 text-base',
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
