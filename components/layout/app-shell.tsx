'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { ChevronsLeft, ChevronsRight, Menu, Plus, X } from 'lucide-react';
import { Logo, LogoMark } from '@/components/ui/logo';
import { cn } from '@/lib/utils';
import { signOut } from '@/server/actions/auth';
import { MovementProvider, useMovementSheet } from '@/components/movements/movement-provider';
import { AppInfoProvider, type AppInfo } from './app-context';
import { NAV } from './nav';
import { OrgSwitcher } from './org-switcher';
import { GlobalSearch } from './global-search';
import { UserMenu } from './user-menu';
import { Sheet } from '@/components/ui/sheet';

interface ShellProps {
  info: AppInfo;
  userName: string;
  userEmail: string;
  organizations: { id: string; name: string; role: string }[];
  alerts: number;
  banner: { kind: 'trial' | 'readonly'; text: string } | null;
  children: React.ReactNode;
}

function isActive(pathname: string, href: string) {
  return href === '/app' ? pathname === '/app' : pathname === href || pathname.startsWith(href + '/');
}

function AlertBadge({ n }: { n: number }) {
  const prev = React.useRef(n);
  const [pop, setPop] = React.useState(0);
  React.useEffect(() => {
    if (n > prev.current) setPop((p) => p + 1);
    prev.current = n;
  }, [n]);
  if (n <= 0) return null;
  return (
    <motion.span key={pop} initial={pop ? { scale: 1.6 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}
      className="ml-auto grid min-w-[20px] place-items-center rounded-full bg-low-bg px-1.5 text-xs font-semibold text-low" aria-label={`${n} itens em alerta`}>
      {n > 99 ? '99+' : n}
    </motion.span>
  );
}

function MoveButton({ className, compact }: { className?: string; compact?: boolean }) {
  const { open } = useMovementSheet();
  return (
    <motion.button type="button" whileTap={{ scale: 0.96, rotate: 2 }} onClick={() => open()}
      className={cn('touch inline-flex items-center justify-center gap-2 rounded-full bg-signature font-semibold text-white shadow-[0_10px_30px_-8px_rgb(47_91_255/0.65)]', compact ? 'h-14 w-14' : 'h-12 px-5', className)}
      aria-label="Movimentar (atalho: N)">
      <Plus className="h-6 w-6" strokeWidth={2.25} aria-hidden />
      {!compact && 'Movimentar'}
    </motion.button>
  );
}

function Shell({ info, userName, userEmail, organizations, alerts, banner, children }: ShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [more, setMore] = React.useState(false);
  const items = NAV.filter((i) => !i.show || (i.show === 'admin' ? info.isAdmin : info.role === 'owner'));

  React.useEffect(() => setCollapsed(localStorage.getItem('st-sidebar') === '1'), []);
  const toggle = () => setCollapsed((c) => { localStorage.setItem('st-sidebar', c ? '0' : '1'); return !c; });
  React.useEffect(() => setMore(false), [pathname]);

  const mobileLeft = items.filter((i) => ['/app', '/app/produtos'].includes(i.href));
  const mobileRight = items.filter((i) => i.href === '/app/movimentacoes');
  const moreItems = items.filter((i) => !['/app', '/app/produtos', '/app/movimentacoes'].includes(i.href));

  const mobileLink = (i: (typeof items)[number]) => (
    <Link key={i.href} href={i.href} aria-current={isActive(pathname, i.href) ? 'page' : undefined}
      className={cn('touch flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive(pathname, i.href) ? 'text-link' : 'text-muted')}>
      <i.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />{i.label}
    </Link>
  );

  return (
    <div className="min-h-dvh md:flex">
      {/* sidebar desktop */}
      <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-white/5 bg-brand-900 text-white transition-[width] duration-200 ease-out-expo md:flex', collapsed ? 'w-[72px]' : 'w-64')}>
        <div className={cn('flex h-16 items-center px-4', collapsed && 'justify-center px-0')}>
          <Link href="/app" aria-label="Início">{collapsed ? <LogoMark /> : <Logo light />}</Link>
        </div>
        <nav aria-label="Principal" className="flex-1 space-y-1 px-3 py-2">
          {items.map((i) => {
            const active = isActive(pathname, i.href);
            return (
              <Link key={i.href} href={i.href} title={collapsed ? i.label : undefined} aria-current={active ? 'page' : undefined}
                className={cn('relative flex h-11 items-center gap-3 rounded-control px-3 text-[15px] font-medium transition-colors', active ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white', collapsed && 'justify-center px-0')}>
                {active && <motion.span layoutId="nav-active" className="absolute inset-y-2 left-0 w-1 rounded-full bg-signature" />}
                <i.icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
                {!collapsed && <span>{i.label}</span>}
                {!collapsed && i.badge === 'alerts' && <AlertBadge n={alerts} />}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-2 p-3">
          <MoveButton className={cn('w-full', collapsed && 'px-0')} compact={collapsed} />
          <button onClick={toggle} className="touch flex w-full items-center justify-center gap-2 rounded-control text-sm text-white/60 hover:bg-white/5 hover:text-white" aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}>
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" />Recolher</>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-3 backdrop-blur md:h-16 md:px-6">
          <Link href="/app" className="md:hidden" aria-label="Início"><LogoMark className="h-8 w-8" /></Link>
          <OrgSwitcher current={info.orgId} organizations={organizations} />
          <div className="ml-auto flex items-center gap-1 md:gap-2"><GlobalSearch /><UserMenu name={userName} email={userEmail} onSignOut={() => signOut()} /></div>
        </header>
        {banner && (
          <div role="status" className={cn('flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm md:px-6', banner.kind === 'readonly' ? 'bg-loss-bg text-loss' : 'bg-low-bg text-low')}>
            <span>{banner.text}</span>
            {info.role === 'owner' && <Link href="/app/assinatura" className="font-semibold underline">Ver planos</Link>}
          </div>
        )}
        <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 md:px-6 md:pb-10 md:pt-8">{children}</main>
      </div>

      {/* barra inferior mobile */}
      <nav aria-label="Principal" className="safe-bottom fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-border bg-surface/95 backdrop-blur md:hidden">
        {mobileLeft.map(mobileLink)}
        <div className="relative flex flex-1 items-start justify-center"><MoveButton compact className="absolute -top-6" /></div>
        {mobileRight.map(mobileLink)}
        <button onClick={() => setMore(true)} className="touch flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted" aria-label="Mais opções">
          <span className="relative"><Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden />{alerts > 0 && <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-low" />}</span>Mais
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="Mais">
        <ul className="space-y-1">
          {moreItems.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="flex h-12 items-center gap-3 rounded-control px-2 font-medium hover:bg-surface-2">
                <i.icon className="h-5 w-5 text-muted" strokeWidth={1.75} aria-hidden />{i.label}{i.badge === 'alerts' && <AlertBadge n={alerts} />}
              </Link>
            </li>
          ))}
          <li><form action={signOut}><button className="flex h-12 w-full items-center gap-3 rounded-control px-2 text-left font-medium text-loss hover:bg-surface-2"><X className="h-5 w-5" aria-hidden />Sair</button></form></li>
        </ul>
      </Sheet>
    </div>
  );
}

export function AppShell(props: ShellProps) {
  return (
    <AppInfoProvider value={props.info}>
      <MovementProvider>
        <Shell {...props} />
      </MovementProvider>
    </AppInfoProvider>
  );
}
