import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Calendar,
  Menu,
  Search,
  AlertTriangle,
  AlertCircle,
  Info,
  LogOut,
  FileSpreadsheet,
  X,
  CornerDownLeft,
  ArrowRight,
  Wallet,
  Boxes,
  FileText,
  Tags,
  TrendingUp,
  Calculator,
  Copy,
  Check,
} from 'lucide-react';
import { NavRoute, PortalSnapshot } from '../../types';
import { formatTry, normalizeTrLower } from '../../utils/format';

interface TopBarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenMobileMenu: () => void;
  snapshot: PortalSnapshot;
  saveState: 'idle' | 'saving' | 'saved';
  lastSavedAt: string;
  onExportFullExcel: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

interface SearchResultItem {
  id: string;
  categoryLabel: string;
  label: string;
  sub: string;
  route: NavRoute;
  copyText?: string;
  kind: 'module' | 'inventory' | 'listing' | 'pricing' | 'finance' | 'sales';
}

export const TopBar: React.FC<TopBarProps> = React.memo(({
  activeRoute,
  onNavigate,
  onOpenMobileMenu,
  snapshot,
  saveState,
  lastSavedAt,
  onExportFullExcel,
  onLogout,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readAll, setReadAll] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    setActiveIndex(0);
    const raf = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [searchOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const savedTimeLabel = useMemo(() => {
    try {
      const d = new Date(lastSavedAt);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }, [lastSavedAt]);

  const formattedDate = useMemo(() => {
    return new Date().toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      weekday: 'long',
    });
  }, []);

  const routeTitle = useMemo(() => {
    const map: Record<NavRoute, string> = {
      dashboard: 'Kontrol Paneli',
      finance: 'Finans Takibi',
      inventory: 'Envanter (Sakarya & İzmir)',
      'sales-monthly': 'Satış Analizi / Aylık Satışlar',
      'sales-summary': 'Satış Analizi / Tiflis Sonrası Özet',
      'profit-analysis': 'Maliyet & Kâr / Aylık & Satış Bazlı',
      'batch-roi': 'Sefer Yatırımları (Parti Bazlı Geri Dönüş)',
      'invoices-costs': 'Maliyet & Kâr / Fatura & Oyun Maliyeti',
      workshop: 'Atölye · Üretim, Maliyet & Taksitler',
      'channel-pricing': 'Kanal Bazlı Satış Fiyatları',
      listings: 'İlan Metinleri (73 Oyun)',
      settings: 'Ayarlar & Yedekleme',
    };
    return map[activeRoute] || 'Kontrol Paneli';
  }, [activeRoute]);

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; severity: 'critical' | 'warning' | 'info'; route: NavRoute }> = [];

    for (const cc of snapshot.finance.creditCards) {
      if (!cc.isPaid && cc.remainingAmount > 0) {
        items.push({
          id: `cc-${cc.id}`,
          title: `${cc.bank} Son Ödeme: ${cc.dueDate}`,
          detail: `Kalan borç: ${formatTry(cc.remainingAmount)} (Kesim: ${cc.cutoffDate})`,
          severity: cc.remainingAmount >= 20000 ? 'critical' : 'warning',
          route: 'finance',
        });
      }
    }

    for (const exp of snapshot.finance.fixedExpenses) {
      if (!exp.isPaid) {
        items.push({
          id: `exp-${exp.id}`,
          title: `${exp.title} Ödemesi (${exp.dueDateLabel})`,
          detail: `${formatTry(exp.amount)} · ${exp.statusNote}`,
          severity: 'warning',
          route: 'finance',
        });
      }
    }

    for (const inc of snapshot.finance.otherIncome) {
      if (!inc.isReceived) {
        items.push({
          id: `inc-${inc.id}`,
          title: `${inc.title} — ${inc.dueNote}`,
          detail: `Beklenen giriş: ${formatTry(inc.amount)}`,
          severity: 'info',
          route: 'finance',
        });
      }
    }

    return items;
  }, [snapshot.finance]);

  const unreadCount = readAll ? 0 : notifications.length;

  const moduleEntries = useMemo<SearchResultItem[]>(
    () => [
      {
        id: 'mod-dashboard',
        categoryLabel: 'Modül',
        label: 'Kontrol Paneli',
        sub: 'Finansal Özet, Envanter Özeti ve Grafikler',
        route: 'dashboard',
        kind: 'module',
      },
      {
        id: 'mod-finance',
        categoryLabel: 'Modül',
        label: 'Finans Takibi',
        sub: 'Anlık Nakit, KK Borçları, Sabit Giderler, Yatırım',
        route: 'finance',
        kind: 'finance',
      },
      {
        id: 'mod-inventory',
        categoryLabel: 'Modül',
        label: 'Envanter',
        sub: `Sakarya & İzmir Stok (${snapshot.inventory.length} satır)`,
        route: 'inventory',
        kind: 'inventory',
      },
      {
        id: 'mod-sales-monthly',
        categoryLabel: 'Modül',
        label: 'Aylık Satışlar (Şub–Ara 2026)',
        sub: 'Dolap, Gardrops, Sahibinden günlük kayıtlar',
        route: 'sales-monthly',
        kind: 'sales',
      },
      {
        id: 'mod-sales-summary',
        categoryLabel: 'Modül',
        label: 'Tiflis Sonrası Satış Özeti',
        sub: 'Ay ay toplamlar, platform payları ve kümülatif ciro',
        route: 'sales-summary',
        kind: 'sales',
      },
      {
        id: 'mod-profit',
        categoryLabel: 'Modül',
        label: 'Aylık Kâr & Satış Bazlı Maliyet',
        sub: 'Ağustos–Ekim net kâr ve 14 Ekim partisi ROI',
        route: 'profit-analysis',
        kind: 'sales',
      },
      {
        id: 'mod-batch-roi',
        categoryLabel: 'Modül',
        label: 'Sefer Yatırımları',
        sub: `${snapshot.invoicesAndCosts.invoices.length} satın alma seferi · geri dönüş ve amortisman analizi`,
        route: 'batch-roi',
        kind: 'finance',
      },
      {
        id: 'mod-invoices',
        categoryLabel: 'Modül',
        label: 'Fatura & Oyun Başı Ortalama Maliyet',
        sub: 'Board Games Corner faturaları (GEL → TL)',
        route: 'invoices-costs',
        kind: 'finance',
      },
      {
        id: 'mod-workshop',
        categoryLabel: 'Modül',
        label: 'Atölye',
        sub: 'Canon LBP673Cdw, Leitz laminasyon, giyotin, kuşe, toner ve taksit takibi',
        route: 'workshop',
        kind: 'inventory',
      },
      {
        id: 'mod-pricing',
        categoryLabel: 'Modül',
        label: 'Kanal Bazlı Satış Fiyatları',
        sub: '%100 – %300 kâr hedefli Dolap / Gardrops / Sahibinden listesi',
        route: 'channel-pricing',
        kind: 'pricing',
      },
      {
        id: 'mod-listings',
        categoryLabel: 'Modül',
        label: 'İlan Metinleri',
        sub: `${snapshot.listings.length} oyun · tek tıkla kopyala`,
        route: 'listings',
        kind: 'listing',
      },
    ],
    [snapshot.inventory.length, snapshot.listings.length, snapshot.invoicesAndCosts.invoices.length]
  );

  const searchableIndex = useMemo(() => {
    const entries: Array<SearchResultItem & { searchKey: string }> = [];
    for (const m of moduleEntries) {
      entries.push({ ...m, searchKey: normalizeTrLower(`${m.label} ${m.sub}`) });
    }
    for (const inv of snapshot.inventory) {
      entries.push({
        id: `sr-inv-${inv.id}`,
        categoryLabel: `Envanter · ${inv.location}`,
        label: inv.game,
        sub: `${inv.qty} adet · Tahmini Getiri: ${formatTry(inv.estimatedRevenue)}`,
        route: 'inventory',
        kind: 'inventory',
        searchKey: normalizeTrLower(`${inv.game} ${inv.location}`),
      });
    }
    for (const lst of snapshot.listings) {
      entries.push({
        id: `sr-lst-${lst.id}`,
        categoryLabel: 'İlan Metni',
        label: `#${lst.no} ${lst.game}`,
        sub: lst.description.slice(0, 90) + '...',
        route: 'listings',
        copyText: lst.description,
        kind: 'listing',
        searchKey: normalizeTrLower(`${lst.game} ${lst.description}`),
      });
    }
    for (const prc of snapshot.channelPricing) {
      entries.push({
        id: `sr-prc-${prc.id}`,
        categoryLabel: 'Kanal Fiyatı',
        label: prc.game,
        sub: `Dolap %150: ${formatTry(prc.dolap[1])} · Gardrops %150: ${formatTry(prc.gardrops[1])} · Sahibinden %150: ${formatTry(prc.sahibinden[1])}`,
        route: 'channel-pricing',
        kind: 'pricing',
        searchKey: normalizeTrLower(prc.game),
      });
    }
    return entries;
  }, [moduleEntries, snapshot.inventory, snapshot.listings, snapshot.channelPricing]);

  const searchResults = useMemo<SearchResultItem[]>(() => {
    if (!searchOpen) return [];
    const q = normalizeTrLower(query.trim());
    if (!q) return moduleEntries;

    const results: SearchResultItem[] = [];
    for (const item of searchableIndex) {
      if (item.searchKey.includes(q)) {
        results.push(item);
        if (results.length >= 18) break;
      }
    }
    return results;
  }, [searchOpen, query, moduleEntries, searchableIndex]);

  const handleSelectResult = (item: SearchResultItem) => {
    onNavigate(item.route);
    setSearchOpen(false);
    setQuery('');
  };

  const handleCopyFromSearch = async (e: React.MouseEvent, item: SearchResultItem) => {
    e.stopPropagation();
    if (!item.copyText) return;
    await navigator.clipboard.writeText(item.copyText);
    setCopiedId(item.id);
    onNotify(`${item.label} ilan metni kopyalandı!`);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const renderKindIcon = (kind: SearchResultItem['kind']) => {
    if (kind === 'finance') return <Wallet className="w-4 h-4 text-[#0B1D3A]" />;
    if (kind === 'inventory') return <Boxes className="w-4 h-4 text-emerald-700" />;
    if (kind === 'listing') return <FileText className="w-4 h-4 text-[#A81B33]" />;
    if (kind === 'pricing') return <Tags className="w-4 h-4 text-amber-600" />;
    if (kind === 'sales') return <TrendingUp className="w-4 h-4 text-sky-700" />;
    return <Calculator className="w-4 h-4 text-slate-600" />;
  };

  return (
    <>
      <header className="sticky top-0 z-20 bg-[#0B1D3A]/95 lg:bg-white/95 backdrop-blur-md border-b border-white/10 lg:border-slate-200/90 pt-[env(safe-area-inset-top)] lg:pt-0">
        <div className="px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 rounded-xl text-white/90 hover:bg-white/10"
            aria-label="Menüyü aç"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-white lg:text-[#0B1D3A] tracking-tight truncate">
              {routeTitle}
            </h1>
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-300 lg:text-slate-500">
              <Calendar className="w-3 h-3" />
              <span>{formattedDate}</span>
              <span>·</span>
              <span className="text-slate-400">Veri: {snapshot.lastUpdatedLabel}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Global Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 lg:bg-slate-100 lg:hover:bg-slate-200/80 lg:text-slate-600 lg:border-slate-200/70 text-xs font-medium transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-slate-200 lg:text-slate-500" />
            <span className="hidden md:inline">Oyun, ilan, fiyat ara...</span>
            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white rounded border border-slate-200 text-slate-400">
              ⌘K
            </kbd>
          </button>

          {/* Save Status Pill */}
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold">
            <span
              className={`w-2 h-2 rounded-full ${
                saveState === 'saving'
                  ? 'bg-amber-500 animate-pulse'
                  : saveState === 'saved'
                  ? 'bg-emerald-500'
                  : 'bg-slate-400'
              }`}
            />
            <span className="text-slate-600">
              {saveState === 'saving'
                ? 'Kaydediliyor...'
                : savedTimeLabel
                ? `Kaydedildi · ${savedTimeLabel}`
                : 'Bulut Senkron'}
            </span>
          </div>

          {/* Excel Export */}
          <button
            type="button"
            onClick={onExportFullExcel}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
            title="Tüm verileri kurumsal Excel olarak indir"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Excel İndir</span>
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white lg:bg-slate-100 lg:hover:bg-slate-200/80 lg:text-slate-700 transition-colors"
              aria-label="Bildirimler"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#A81B33] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0B1D3A] lg:ring-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
                <div className="px-4 py-3 bg-[#0B1D3A] text-white flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Ödeme & Finans Hatırlatıcıları
                    </h3>
                    <p className="text-[11px] text-slate-300">{notifications.length} aktif kayıt</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReadAll(true)}
                    className="text-[11px] font-semibold text-amber-300 hover:text-amber-200"
                  >
                    Okundu İşaretle
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Bekleyen ödeme veya hatırlatıcı yok.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onNavigate(n.route);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start gap-3 transition-colors"
                      >
                        {n.severity === 'critical' ? (
                          <AlertCircle className="w-4 h-4 text-[#A81B33] shrink-0 mt-0.5" />
                        ) : n.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900">{n.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{n.detail}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="hidden sm:inline-flex p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white lg:bg-slate-100 lg:hover:bg-red-50 lg:text-slate-600 lg:hover:text-[#A81B33] transition-colors"
            title="Çıkış Yap"
            aria-label="Çıkış Yap"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        </div>
      </header>

      {/* Global Search Modal */}
      {searchOpen &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-start justify-center pt-14 sm:pt-24 p-3 sm:p-4">
            <div
              className="limbi-backdrop-in fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={() => setSearchOpen(false)}
            />
            <div className="limbi-modal-in relative z-10 w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
                <Search className="w-5 h-5 text-slate-400 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setSearchOpen(false);
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setActiveIndex((i) => Math.min(searchResults.length - 1, i + 1));
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setActiveIndex((i) => Math.max(0, i - 1));
                    }
                    if (e.key === 'Enter' && searchResults[activeIndex]) {
                      handleSelectResult(searchResults[activeIndex]);
                    }
                  }}
                  placeholder="Oyun adı, ilan metni, lokasyon veya modül ara..."
                  className="flex-1 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="p-1 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
                {searchResults.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    &ldquo;{query}&rdquo; için sonuç bulunamadı.
                  </div>
                ) : (
                  searchResults.map((item, idx) => (
                    <div
                      key={item.id}
                      onClick={() => handleSelectResult(item)}
                      className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        idx === activeIndex ? 'bg-[#0B1D3A]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                          {renderKindIcon(item.kind)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {item.categoryLabel}
                            </span>
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {item.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">{item.sub}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.copyText && (
                          <button
                            type="button"
                            onClick={(e) => handleCopyFromSearch(e, item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-[11px] font-semibold"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Kopyalandı</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Kopyala</span>
                              </>
                            )}
                          </button>
                        )}
                        <ArrowRight className="w-4 h-4 text-slate-300" />
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <CornerDownLeft className="w-3 h-3" /> Seçmek için Enter
                </span>
                <span>Kapatmak için Esc</span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
});
