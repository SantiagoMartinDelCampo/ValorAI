import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { signOut, useSession } from 'next-auth/react';
import { LayoutDashboard, Building2, Users, Settings, Lock, Menu, TrendingUp, ArrowLeftRight, FileSearch, Zap, Share2, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import Logo from '@/components/ui/Logo';
import ThemeToggle from '@/components/ui/ThemeToggle';
import LanguageToggle from '@/components/ui/LanguageToggle';
import CommandPalette from '@/components/ui/CommandPalette';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  trialLocked?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard',      label: 'Dashboard',      icon: LayoutDashboard },
  { href: '/valuations',     label: 'Valuaciones',    icon: Building2 },
  { href: '/crm',            label: 'CRM',            icon: Users,          trialLocked: true },
  { href: '/matching',       label: 'Matching IA',    icon: ArrowLeftRight, trialLocked: true },
  { href: '/market',         label: 'Mercado',        icon: TrendingUp,     trialLocked: true },
  { href: '/documents',      label: 'Documentos',     icon: FileSearch,     trialLocked: true },
  { href: '/social',         label: 'Redes',          icon: Share2,         trialLocked: true },
  { href: '/opportunities',  label: 'Oportunidades',  icon: Zap,            trialLocked: true },
  { href: '/settings',       label: 'Configuración',  icon: Settings },
];

interface AppLayoutProps {
  children: ReactNode;
  title?: string;
}

export default function AppLayout({ children, title }: AppLayoutProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(open => !open);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isTrial = (session?.user as any)?.plan === 'trial' || !(session?.user as any)?.plan;
  const userName = session?.user?.name ?? session?.user?.email ?? t('Agente');
  const initials = userName
    .split(' ')
    .slice(0, 2)
    .map((w: string) => w[0])
    .join('')
    .toUpperCase();

  function renderNavItem(item: NavItem, onClick?: () => void) {
    const active = router.pathname.startsWith(item.href);
    const showLock = item.trialLocked && isTrial;
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClick}
        className={cn(
          'flex items-center gap-3 h-9 px-3 rounded-lg text-sm transition-colors duration-150',
          active
            ? 'bg-soft text-ink font-medium'
            : 'text-muted hover:text-ink hover:bg-soft'
        )}
      >
        <Icon className="w-4 h-4 flex-shrink-0" />
        <span className="flex-1">{t(item.label)}</span>
        {showLock && (
          <Lock className="w-3 h-3 opacity-50 flex-shrink-0" />
        )}
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-soft flex">

      {/* ─── Sidebar ─────────────────────────────────────────────── */}
      <aside className="hidden md:flex flex-col w-56 bg-card border-r border-line flex-shrink-0 sticky top-0 h-screen overflow-y-auto">
        {/* Logo */}
        <div className="h-16 flex items-center px-5 border-b border-line">
          <Link href="/dashboard" className="text-ink">
            <Logo height={20} />
          </Link>
        </div>

        <div className="px-3 pt-3">
          <button
            onClick={() => setPaletteOpen(true)}
            className="w-full h-9 flex items-center gap-2 px-3 rounded-lg border border-line bg-soft text-sm text-muted hover:border-line-strong transition-colors duration-150"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="flex-1 text-left">{t('Buscar…')}</span>
            <kbd className="text-[10px] border border-line rounded px-1 py-px bg-card">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 flex flex-col gap-0.5">
          {NAV_ITEMS.map(item => renderNavItem(item))}
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-line">
          <button
            onClick={() => signOut({ callbackUrl: '/auth/login' })}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted hover:text-ink hover:bg-soft transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-soft border border-line text-ink flex items-center justify-center text-xs font-semibold flex-shrink-0">
              {initials}
            </div>
            <div className="flex-1 text-left overflow-hidden">
              <div className="truncate text-ink text-xs font-medium">{userName}</div>
              <div className="text-[10px] text-muted">{t('Cerrar sesión')}</div>
            </div>
          </button>
        </div>
      </aside>

      {/* ─── Main content ─────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <header className="h-16 bg-card border-b border-line flex items-center px-3 sm:px-5 md:px-8 gap-1 sm:gap-2 md:gap-4 sticky top-0 z-30">
          {/* Hamburger (móvil) */}
          <button
            className="md:hidden p-2 text-muted hover:text-ink"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={t('Menú')}
          >
            <Menu className="w-5 h-5" />
          </button>

          <h1 className="text-base font-semibold text-ink flex-1 truncate">
            {title}
          </h1>

          <button
            onClick={() => setPaletteOpen(true)}
            className="md:hidden p-2 text-muted hover:text-ink"
            aria-label={t('Buscar')}
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Language + theme toggles */}
          <LanguageToggle />
          <ThemeToggle />
        </header>

        {/* Menú móvil (overlay) */}
        {menuOpen && (
          <div
            className="md:hidden fixed inset-0 z-50 bg-black/40"
            onClick={() => setMenuOpen(false)}
          >
            <aside
              className="absolute left-0 top-0 bottom-0 w-56 bg-card border-r border-line flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-16 flex items-center px-5 border-b border-line">
                <Logo height={20} className="text-ink" />
              </div>
              <nav className="flex-1 p-3 flex flex-col gap-0.5">
                {NAV_ITEMS.map(item => renderNavItem(item, () => setMenuOpen(false)))}
              </nav>
            </aside>
          </div>
        )}

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} navItems={NAV_ITEMS} />

        {/* Page content */}
        <main className="flex-1 p-5 md:p-8 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
