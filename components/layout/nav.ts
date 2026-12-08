import { BarChart3, Boxes, History, Home, Settings, ShoppingCart, Users, WalletCards } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  show?: 'admin' | 'owner';
  badge?: 'alerts';
}

export const NAV: NavItem[] = [
  { href: '/app', label: 'Início', icon: Home },
  { href: '/app/produtos', label: 'Produtos', icon: Boxes },
  { href: '/app/movimentacoes', label: 'Histórico', icon: History },
  { href: '/app/repor', label: 'Repor', icon: ShoppingCart, badge: 'alerts' },
  { href: '/app/equipe', label: 'Equipe', icon: Users, show: 'admin' },
  { href: '/app/configuracoes', label: 'Configurações', icon: Settings, show: 'admin' },
  { href: '/app/assinatura', label: 'Assinatura', icon: WalletCards, show: 'owner' },
];

export { BarChart3 };
