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
    activeRoute === 'workshop' ||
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
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0B1D3A]/95 backdrop-blur-md border-t border-white/10 shadow-[0_-6px_24px_rgba(6,18,38,0.28)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-14">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${
                item.active ? 'text-white font-bold' : 'text-slate-400 font-medium'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-amber-400" />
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
