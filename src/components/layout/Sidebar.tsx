import React, { useEffect, useRef, useState } from 'react';
import {
  Home,
  Wallet,
  Boxes,
  FileText,
  Tags,
  TrendingUp,
  Calculator,
  Settings,
  ChevronRight,
  ChevronDown,
  X,
  LogOut,
  BarChart3,
  Receipt,
  Rocket,
} from 'lucide-react';
import { NavRoute } from '../../types';
import { LimbiLogo } from '../brand/LimbiLogo';

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  unpaidFinanceCount: number;
  totalInventoryQty: number;
  listingsCount: number;
  invoicesCount: number;
  sakaryaQty: number;
  izmirQty: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  managerName?: string;
  managerRole?: string;
  logoUrl?: string;
  onLogout: () => void;
}

const SidebarShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const asideRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;

    const onWheel = (e: WheelEvent) => {
      const nav = aside.querySelector('nav');
      if (!nav || nav.scrollHeight <= nav.clientHeight) {
        e.preventDefault();
        return;
      }
      if (!nav.contains(e.target as Node)) {
        e.preventDefault();
        nav.scrollTop += e.deltaY;
        return;
      }
      const atTop = e.deltaY < 0 && nav.scrollTop <= 0;
      const atBottom =
        e.deltaY > 0 && nav.scrollTop + nav.clientHeight >= nav.scrollHeight - 1;
      if (atTop || atBottom) {
        e.preventDefault();
      }
    };

    aside.addEventListener('wheel', onWheel, { passive: false });
    return () => aside.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <aside
      ref={asideRef}
      className="w-[268px] h-full flex flex-col bg-gradient-to-b from-[#0B1D3A] via-[#091730] to-[#061022] text-white border-r border-white/10 select-none overscroll-contain"
    >
      {children}
    </aside>
  );
};

export const Sidebar: React.FC<SidebarProps> = React.memo(({
  activeRoute,
  onNavigate,
  unpaidFinanceCount,
  totalInventoryQty,
  listingsCount,
  invoicesCount,
  sakaryaQty,
  izmirQty,
  mobileOpen,
  onCloseMobile,
  managerName,
  managerRole,
  logoUrl,
  onLogout,
}) => {
  const [salesOpen, setSalesOpen] = useState(true);
  const [profitOpen, setProfitOpen] = useState(true);

  const isSalesActive = activeRoute === 'sales-monthly' || activeRoute === 'sales-summary';
  const isProfitActive = activeRoute === 'profit-analysis' || activeRoute === 'invoices-costs';

  useEffect(() => {
    if (!mobileOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleNav = (route: NavRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
      active
        ? 'bg-gradient-to-r from-[#9A162D] to-[#C41E3A] text-white shadow-md shadow-red-950/40'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  const subItemClass = (active: boolean) =>
    `w-full flex items-center gap-2.5 pl-9 pr-3 py-2 rounded-lg text-[12.5px] font-medium transition-all ${
      active
        ? 'bg-white/15 text-white font-semibold border-l-2 border-[#C41E3A]'
        : 'text-slate-300/90 hover:text-white hover:bg-white/5'
    }`;

  const sidebarContent = (
    <SidebarShell>
      {/* Curved White Crest Pocket */}
      <div className="relative bg-white pt-3.5 pb-4 px-4 rounded-br-[36px] shadow-lg">
        <button
          onClick={onCloseMobile}
          className="lg:hidden absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Menüyü kapat"
        >
          <X className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleNav('dashboard')}
          className="w-full flex justify-center focus:outline-none"
          title="Limbigames Kontrol Paneli"
        >
          <LimbiLogo logoUrl={logoUrl} />
        </button>
        <div className="mt-2.5 h-1 w-24 mx-auto rounded-full bg-gradient-to-r from-[#0B1D3A] via-[#A81B33] to-[#C59B5F]" />
        {managerName && (
          <div className="lg:hidden mt-2.5 pt-2 border-t border-slate-100 text-center">
            <div className="text-xs font-extrabold text-[#0B1D3A]">{managerName}</div>
            {managerRole && <div className="text-[10.5px] text-slate-500">{managerRole}</div>}
          </div>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3 py-4 space-y-1">
        <button
          onClick={() => handleNav('dashboard')}
          className={navItemClass(activeRoute === 'dashboard')}
        >
          <span className="flex items-center gap-3">
            <Home className="w-4 h-4 shrink-0" />
            <span>Kontrol Paneli</span>
          </span>
        </button>

        <button
          onClick={() => handleNav('finance')}
          className={navItemClass(activeRoute === 'finance')}
        >
          <span className="flex items-center gap-3">
            <Wallet className="w-4 h-4 shrink-0" />
            <span>Finans Takibi</span>
          </span>
          {unpaidFinanceCount > 0 && (
            <span className="px-2 py-0.5 text-[10.5px] font-bold rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
              {unpaidFinanceCount}
            </span>
          )}
        </button>

        <button
          onClick={() => handleNav('inventory')}
          className={navItemClass(activeRoute === 'inventory')}
        >
          <span className="flex items-center gap-3">
            <Boxes className="w-4 h-4 shrink-0" />
            <span>Envanter</span>
          </span>
          <span className="px-2 py-0.5 text-[10.5px] font-bold rounded-full bg-white/10 text-slate-200">
            {totalInventoryQty}
          </span>
        </button>

        {/* Satış Analizi (Expandable) */}
        <div className="pt-0.5">
          <div className={navItemClass(isSalesActive)}>
            <button
              type="button"
              onClick={() => {
                setSalesOpen(true);
                if (!isSalesActive) handleNav('sales-monthly');
              }}
              className="flex-1 flex items-center gap-3 text-left min-w-0"
            >
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span className="truncate">Satış Analizi</span>
            </button>
            <button
              type="button"
              onClick={() => setSalesOpen((o) => !o)}
              aria-expanded={salesOpen}
              aria-label="Satış alt menüsünü aç/kapat"
              className="p-1.5 -mr-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            >
              {salesOpen ? (
                <ChevronDown className="w-4 h-4 opacity-85" />
              ) : (
                <ChevronRight className="w-4 h-4 opacity-85" />
              )}
            </button>
          </div>
          {salesOpen && (
            <div className="mt-1 space-y-0.5">
              <button
                onClick={() => handleNav('sales-monthly')}
                className={subItemClass(activeRoute === 'sales-monthly')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="truncate">Aylık Satışlar (Şub–Ara)</span>
              </button>
              <button
                onClick={() => handleNav('sales-summary')}
                className={subItemClass(activeRoute === 'sales-summary')}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                <span className="truncate">Tiflis Sonrası Özet</span>
              </button>
            </div>
          )}
        </div>

        {/* Maliyet & Kâr (Expandable) */}
        <div className="pt-0.5">
          <div className={navItemClass(isProfitActive)}>
            <button
              type="button"
              onClick={() => {
                setProfitOpen(true);
                if (!isProfitActive) handleNav('profit-analysis');
              }}
              className="flex-1 flex items-center gap-3 text-left min-w-0"
            >
              <Calculator className="w-4 h-4 shrink-0" />
              <span className="truncate">Maliyet & Kâr</span>
            </button>
            <button
              type="button"
              onClick={() => setProfitOpen((o) => !o)}
              aria-expanded={profitOpen}
              aria-label="Maliyet alt menüsünü aç/kapat"
              className="p-1.5 -mr-1.5 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            >
              {profitOpen ? (
                <ChevronDown className="w-4 h-4 opacity-85" />
              ) : (
                <ChevronRight className="w-4 h-4 opacity-85" />
              )}
            </button>
          </div>
          {profitOpen && (
            <div className="mt-1 space-y-0.5">
              <button
                onClick={() => handleNav('profit-analysis')}
                className={subItemClass(activeRoute === 'profit-analysis')}
              >
                <BarChart3 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">Aylık Kâr & Satış Bazlı</span>
              </button>
              <button
                onClick={() => handleNav('invoices-costs')}
                className={subItemClass(activeRoute === 'invoices-costs')}
              >
                <Receipt className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span className="truncate">Fatura & Oyun Maliyeti</span>
              </button>
            </div>
          )}
        </div>

        <button
          onClick={() => handleNav('batch-roi')}
          className={navItemClass(activeRoute === 'batch-roi')}
        >
          <span className="flex items-center gap-3">
            <Rocket className="w-4 h-4 shrink-0" />
            <span>Sefer Yatırımları</span>
          </span>
          <span className="px-2 py-0.5 text-[10.5px] font-bold rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
            {invoicesCount}
          </span>
        </button>

        <button
          onClick={() => handleNav('channel-pricing')}
          className={navItemClass(activeRoute === 'channel-pricing')}
        >
          <span className="flex items-center gap-3">
            <Tags className="w-4 h-4 shrink-0" />
            <span>Kanal Fiyat Listesi</span>
          </span>
        </button>

        <button
          onClick={() => handleNav('listings')}
          className={navItemClass(activeRoute === 'listings')}
        >
          <span className="flex items-center gap-3">
            <FileText className="w-4 h-4 shrink-0" />
            <span>İlan Metinleri</span>
          </span>
          <span className="px-2 py-0.5 text-[10.5px] font-bold rounded-full bg-white/10 text-slate-200">
            {listingsCount}
          </span>
        </button>

        <button
          onClick={() => handleNav('settings')}
          className={navItemClass(activeRoute === 'settings')}
        >
          <span className="flex items-center gap-3">
            <Settings className="w-4 h-4 shrink-0" />
            <span>Ayarlar & Yedekleme</span>
          </span>
        </button>
      </nav>

      {/* Bottom Stock Summary & Logout */}
      <div className="p-3.5 border-t border-white/10 space-y-2.5 bg-black/20">
        <div className="rounded-xl bg-white/5 border border-white/10 p-3">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
            Aktif Stok Dağılımı
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-200 font-semibold">Sakarya: {sakaryaQty}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-200 font-semibold">İzmir: {izmirQty}</span>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-[#A81B33]/80 text-slate-200 hover:text-white text-xs font-semibold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Güvenli Çıkış</span>
        </button>
      </div>
    </SidebarShell>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <div className="hidden lg:block fixed inset-y-0 left-0 z-30 w-[268px]">
        {sidebarContent}
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-[60] flex">
          <div
            className="limbi-backdrop-in fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="limbi-slide-left-in relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
});
