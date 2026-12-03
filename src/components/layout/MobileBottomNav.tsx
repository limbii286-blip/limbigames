import React from 'react';
import { Home, Wallet, Boxes, TrendingUp, LayoutGrid } from 'lucide-react';
import { NavRoute } from '../../types';

interface MobileBottomNavProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = React.memo(({
  activeRoute,
  onNavigate,
  onOpenMenu,
}) => {
  const isSalesTab = activeRoute === 'sales-monthly' || activeRoute === 'sales-summary';
  const isMenuTab =
    activeRoute === 'profit-analysis' ||
    activeRoute === 'batch-roi' ||
    activeRoute === 'invoices-costs' ||
    activeRoute === 'channel-pricing' ||
    activeRoute === 'listings' ||
    activeRoute === 'settings';

  const items: Array<{
    id: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'Panel',
      icon: Home,
      active: activeRoute === 'dashboard',
      onClick: () => onNavigate('dashboard'),
    },
    {
      id: 'finance',
      label: 'Finans',
      icon: Wallet,
      active: activeRoute === 'finance',
      onClick: () => onNavigate('finance'),
    },
    {
      id: 'inventory',
      label: 'Envanter',
      icon: Boxes,
      active: activeRoute === 'inventory',
      onClick: () => onNavigate('inventory'),
    },
    {
      id: 'sales',
      label: 'Satışlar',
      icon: TrendingUp,
      active: isSalesTab,
      onClick: () => onNavigate('sales-monthly'),
    },
    {
      id: 'menu',
      label: 'Menü',
      icon: LayoutGrid,
      active: isMenuTab,
      onClick: onOpenMenu,
    },
  ];

  return (
    <nav
      aria-label="Mobil Alt Menü"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(11,29,58,0.08)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${
                item.active ? 'text-[#0B1D3A] font-bold' : 'text-slate-500 font-medium'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#C41E3A]" />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10.5px] leading-none truncate max-w-[68px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});
