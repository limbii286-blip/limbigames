import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { CheckCircle2, Lock, X } from 'lucide-react';
import { auth } from './firebase';
import { db } from './firestoreClient';
import {
  DeductedInventoryItem,
  FinanceState,
  InventoryItem,
  InventoryLocation,
  InvoicesAndCostsState,
  ListingItem,
  MonthlySaleRecord,
  MonthlySalesSheet,
  NavRoute,
  PendingEmailSale,
  PortalProfile,
  PortalSnapshot,
  ProfitAnalysisState,
  ChannelPricingRow,
} from './types';
import { computeInventory } from './utils/calculations';
import { getWorkshopState } from './data/defaultWorkshop';
import { exportLimbigamesWorkbook } from './utils/excel';
import { applyMonthlyFinanceRollover } from './utils/financeRollover';
import { checkAndSendLocalPaymentReminders } from './utils/notifications';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { DashboardView } from './views/DashboardView';

const FinanceView = lazy(() =>
  import('./views/FinanceView').then((m) => ({ default: m.FinanceView }))
);
const InventoryView = lazy(() =>
  import('./views/InventoryView').then((m) => ({ default: m.InventoryView }))
);
const ListingsView = lazy(() =>
  import('./views/ListingsView').then((m) => ({ default: m.ListingsView }))
);
const ChannelPricingView = lazy(() =>
  import('./views/ChannelPricingView').then((m) => ({ default: m.ChannelPricingView }))
);
const MonthlySalesView = lazy(() =>
  import('./views/MonthlySalesView').then((m) => ({ default: m.MonthlySalesView }))
);
const SalesSummaryView = lazy(() =>
  import('./views/SalesSummaryView').then((m) => ({ default: m.SalesSummaryView }))
);
const ProfitAnalysisView = lazy(() =>
  import('./views/ProfitAnalysisView').then((m) => ({ default: m.ProfitAnalysisView }))
);
const BatchRoiView = lazy(() =>
  import('./views/BatchRoiView').then((m) => ({ default: m.BatchRoiView }))
);
const InvoicesCostView = lazy(() =>
  import('./views/InvoicesCostView').then((m) => ({ default: m.InvoicesCostView }))
);
const WorkshopView = lazy(() =>
  import('./views/WorkshopView').then((m) => ({ default: m.WorkshopView }))
);
const SettingsView = lazy(() =>
  import('./views/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map(stripUndefined) as unknown as T;
  }
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return val;
}

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity lock

export function ProtectedDashboard() {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<PortalSnapshot | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | undefined>(undefined);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('saved');
  const [toast, setToast] = useState<string | null>(null);

  const snapshotRef = useRef<PortalSnapshot | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyOrSavingRef = useRef(false);
  const rolloverCheckedCycleRef = useRef<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = 'tr';
    document.title = 'Limbigames | Yönetim & Kontrol Paneli';
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeRoute]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    const apply = (raw: PortalSnapshot) => {
      snapshotRef.current = raw;
      setSnapshot(raw);
    };

    getDoc(doc(db, 'portal_state', 'main'))
      .then((snap) => {
        if (snap.exists() && !isDirtyOrSavingRef.current) {
          apply(snap.data() as PortalSnapshot);
        }
      })
      .catch(() => {});

    const unsub = onSnapshot(
      doc(db, 'portal_state', 'main'),
      (snap) => {
        if (snap.metadata.hasPendingWrites || isDirtyOrSavingRef.current) return;
        if (snap.exists()) apply(snap.data() as PortalSnapshot);
      },
      () => {}
    );

    getDoc(doc(db, 'portal_assets', 'images'))
      .then((assetSnap) => {
        if (assetSnap.exists()) {
          const data = assetSnap.data() as { logoUrl?: string };
          setLogoUrl(data.logoUrl);
        }
      })
      .catch(() => {});

    return () => unsub();
  }, []);

  // Mailden gelen (Gmail Apps Script) onay bekleyen satışlar
  const [pendingEmailSales, setPendingEmailSales] = useState<PendingEmailSale[]>([]);
  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'portal_email_sales'), where('status', '==', 'pending')),
      (qs) => {
        const list = qs.docs
          .map((d) => ({ ...(d.data() as Omit<PendingEmailSale, 'id'>), id: d.id }))
          .sort((a, b) => (a.receivedAt || '').localeCompare(b.receivedAt || ''));
        setPendingEmailSales(list);
      },
      () => setPendingEmailSales([])
    );
    return () => unsub();
  }, []);

  // Ayın 18'inden sonra maaş, sabit giderler ve kredi kartlarını otomatik bir sonraki aya taşı
  useEffect(() => {
    if (!snapshot) return;
    const key = snapshot.finance.lastRolloverCycle || 'none';
    if (rolloverCheckedCycleRef.current === key) return;
    rolloverCheckedCycleRef.current = key;

    const result = applyMonthlyFinanceRollover(snapshot.finance);
    if (result.changed) {
      rolloverCheckedCycleRef.current = result.nextFinance.lastRolloverCycle || key;
      void persistSnapshot({ ...snapshot, finance: result.nextFinance }).then(() => {
        notify(`Finans dönemi otomatik güncellendi: ${result.targetLabel}`);
      });
    }
  }, [snapshot]);

  // Sadece 3, 2, 1 gün kala ve son gün olan ödenmemiş ödemeler için bildirim kontrolü
  useEffect(() => {
    if (!snapshot) return;
    void checkAndSendLocalPaymentReminders(snapshot.finance);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && snapshotRef.current) {
        void checkAndSendLocalPaymentReminders(snapshotRef.current.finance);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [snapshot]);

  // Preload lazy route chunks on idle so tab switches are instantaneous
  useEffect(() => {
    const preload = () => {
      void import('./views/FinanceView');
      void import('./views/InventoryView');
      void import('./views/ListingsView');
      void import('./views/ChannelPricingView');
      void import('./views/MonthlySalesView');
      void import('./views/SalesSummaryView');
      void import('./views/ProfitAnalysisView');
      void import('./views/BatchRoiView');
      void import('./views/InvoicesCostView');
      void import('./views/WorkshopView');
      void import('./views/SettingsView');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(preload, { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(preload, 600);
    return () => clearTimeout(t);
  }, []);

  // 30-minute inactivity auto-logout
  useEffect(() => {
    let idleTimer: ReturnType<typeof setTimeout>;
    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        signOut(auth).catch(() => {});
        window.history.replaceState(null, '', '/');
      }, IDLE_TIMEOUT_MS);
    };
    resetIdle();
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, resetIdle, { passive: true });
    }
    return () => {
      clearTimeout(idleTimer);
      for (const ev of events) {
        window.removeEventListener(ev, resetIdle);
      }
    };
  }, []);

  const persistSnapshot = useCallback(async (next: PortalSnapshot) => {
    const now = new Date();
    const label = `${now.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })}, ${now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;
    const stamped: PortalSnapshot = stripUndefined({
      ...next,
      lastUpdatedLabel: label,
      lastSavedAt: now.toISOString(),
    });
    snapshotRef.current = stamped;
    setSnapshot(stamped);
    isDirtyOrSavingRef.current = true;
    setSaveState('saving');
    try {
      await setDoc(doc(db, 'portal_state', 'main'), stamped);
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    } finally {
      isDirtyOrSavingRef.current = false;
    }
  }, []);

  const persistDebounced = useCallback(
    (next: PortalSnapshot) => {
      snapshotRef.current = next;
      setSnapshot(next);
      isDirtyOrSavingRef.current = true;
      setSaveState('saving');
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        if (snapshotRef.current) persistSnapshot(snapshotRef.current);
      }, 450);
    },
    [persistSnapshot]
  );

  const handleLogout = useCallback(async () => {
    await signOut(auth);
    window.history.replaceState(null, '', '/');
  }, []);

  const handleOpenMobileMenu = useCallback(() => setMobileMenuOpen(true), []);
  const handleCloseMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const handleExportFullExcel = useCallback(() => {
    if (!snapshotRef.current) return;
    exportLimbigamesWorkbook(snapshotRef.current);
    notify('Excel raporu indiriliyor...');
  }, [notify]);

  const invSummary = useMemo(
    () => (snapshot ? computeInventory(snapshot.inventory) : { totalQty: 0, sakaryaQty: 0, izmirQty: 0 }),
    [snapshot]
  );

  const workshopCount = useMemo(
    () => (snapshot ? getWorkshopState(snapshot.invoicesAndCosts).items.length : 0),
    [snapshot]
  );

  const unpaidFinanceCount = useMemo(() => {
    if (!snapshot) return 0;
    const cc = snapshot.finance.creditCards.filter((c) => !c.isPaid && c.remainingAmount > 0).length;
    const exp = snapshot.finance.fixedExpenses.filter((e) => !e.isPaid).length;
    return cc + exp;
  }, [snapshot]);

  const inventoryGameNames = useMemo(() => {
    if (!snapshot) return [];
    return Array.from(new Set(snapshot.inventory.map((i) => i.game))).sort((a, b) =>
      a.localeCompare(b, 'tr')
    );
  }, [snapshot]);

  // Handlers
  const handleUpdateFinance = async (nextFin: FinanceState) => {
    if (!snapshotRef.current) return;
    persistDebounced({ ...snapshotRef.current, finance: nextFin });
  };

  const handleToggleExpensePaid = (id: string) => {
    if (!snapshotRef.current) return;
    const nextFin: FinanceState = {
      ...snapshotRef.current.finance,
      fixedExpenses: snapshotRef.current.finance.fixedExpenses.map((e) =>
        e.id === id ? { ...e, isPaid: !e.isPaid } : e
      ),
    };
    persistSnapshot({ ...snapshotRef.current, finance: nextFin });
  };

  const handleToggleIncomeReceived = (id: string) => {
    if (!snapshotRef.current) return;
    const nextFin: FinanceState = {
      ...snapshotRef.current.finance,
      otherIncome: snapshotRef.current.finance.otherIncome.map((i) =>
        i.id === id ? { ...i, isReceived: !i.isReceived } : i
      ),
    };
    persistSnapshot({ ...snapshotRef.current, finance: nextFin });
  };

  const handleToggleCreditCardPaid = (id: string) => {
    if (!snapshotRef.current) return;
    const nextFin: FinanceState = {
      ...snapshotRef.current.finance,
      creditCards: snapshotRef.current.finance.creditCards.map((c) =>
        c.id === id ? { ...c, isPaid: !c.isPaid } : c
      ),
    };
    persistSnapshot({ ...snapshotRef.current, finance: nextFin });
  };

  const handleUpdateInventory = async (nextInv: InventoryItem[]) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, inventory: nextInv });
  };

  const handleUpdateListings = async (nextListings: ListingItem[]) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, listings: nextListings });
  };

  const handleUpdatePricing = async (nextPricing: ChannelPricingRow[]) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, channelPricing: nextPricing });
  };

  const handleAddSaleRecord = async (
    monthId: string,
    record: Omit<MonthlySaleRecord, 'id'>,
    deductItems?: Array<{ game: string; qty: number; location?: InventoryLocation }>
  ) => {
    if (!snapshotRef.current) return;
    const cur = snapshotRef.current;

    let nextInventory = cur.inventory;
    const actualDeducted: DeductedInventoryItem[] = [];

    if (deductItems && deductItems.length > 0) {
      nextInventory = cur.inventory.map((item) => ({ ...item }));
      for (const d of deductItems) {
        let remaining = Math.max(0, Math.floor(Number(d.qty) || 0));
        if (remaining <= 0) continue;

        const deductPass = (matchLocation?: InventoryLocation) => {
          for (const invItem of nextInventory) {
            if (remaining <= 0) break;
            if (
              invItem.game === d.game &&
              invItem.qty > 0 &&
              (!matchLocation || invItem.location === matchLocation)
            ) {
              const take = Math.min(invItem.qty, remaining);
              const unitEst = invItem.qty > 0 ? invItem.estimatedRevenue / invItem.qty : 0;
              invItem.qty -= take;
              invItem.estimatedRevenue = Math.max(0, Math.round(unitEst * invItem.qty));
              remaining -= take;
              actualDeducted.push({
                inventoryId: invItem.id,
                game: invItem.game,
                location: invItem.location,
                qty: take,
                unitEstimatedRevenue: Math.round(unitEst),
              });
            }
          }
        };

        if (d.location) {
          deductPass(d.location);
        }
        if (remaining > 0) {
          deductPass();
        }
      }
    }

    const created: MonthlySaleRecord = {
      ...record,
      id: `${monthId}-${Date.now()}`,
      ...(actualDeducted.length > 0 ? { deductedItems: actualDeducted } : {}),
    };
    let baseMonthly = cur.monthlySales;
    if (!baseMonthly.some((m) => m.id === monthId)) {
      const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
      const [yStr, mStr] = monthId.split('-');
      const monthName = MONTHS_TR[Number(mStr) - 1] || mStr;
      const newSheet: MonthlySalesSheet = {
        id: monthId,
        monthName,
        year: Number(yStr),
        title: `${monthName} ${yStr} Satışları`,
        dataSourceType: 'sales_log',
        sourceLabel: 'Panel satış kayıtları',
        bannerNote: '',
        records: [],
      };
      baseMonthly = [...baseMonthly, newSheet];
    }
    const nextMonthly = baseMonthly.map((m) =>
      m.id === monthId ? { ...m, records: [...m.records, created] } : m
    );

    await persistSnapshot({ ...cur, monthlySales: nextMonthly, inventory: nextInventory });
    notify(`Satış kaydı (${record.item}) eklendi.`);
  };

  const handleApproveEmailSale = async (
    emailSaleId: string,
    monthId: string,
    record: Omit<MonthlySaleRecord, 'id'>,
    deductItems?: Array<{ game: string; qty: number; location?: InventoryLocation }>
  ) => {
    await handleAddSaleRecord(monthId, record, deductItems);
    try {
      await updateDoc(doc(db, 'portal_email_sales', emailSaleId), { status: 'approved' });
    } catch {
      notify('Satış eklendi ama mail kaydı güncellenemedi.');
    }
  };

  const handleDismissEmailSale = async (emailSaleId: string) => {
    try {
      await updateDoc(doc(db, 'portal_email_sales', emailSaleId), { status: 'dismissed' });
      notify('Mail satışı yoksayıldı.');
    } catch {
      notify('Mail kaydı güncellenemedi.');
    }
  };

  const handleDeleteSaleRecord = async (
    monthId: string,
    recordId: string,
    restoreInventory = true
  ) => {
    if (!snapshotRef.current) return;
    const cur = snapshotRef.current;
    const targetSheet = cur.monthlySales.find((m) => m.id === monthId);
    const targetRecord = targetSheet?.records.find((r) => r.id === recordId);

    const nextMonthly = cur.monthlySales.map((m) =>
      m.id === monthId ? { ...m, records: m.records.filter((r) => r.id !== recordId) } : m
    );

    let nextInventory = cur.inventory;
    const restoredLabels: string[] = [];

    if (
      restoreInventory &&
      targetRecord?.deductedItems &&
      targetRecord.deductedItems.length > 0
    ) {
      nextInventory = cur.inventory.map((item) => ({ ...item }));
      for (const d of targetRecord.deductedItems) {
        const idx = nextInventory.findIndex(
          (item) =>
            item.id === d.inventoryId ||
            (item.game === d.game && item.location === d.location)
        );
        const addEst = Math.max(0, Math.round((Number(d.unitEstimatedRevenue) || 0) * d.qty));
        if (idx >= 0) {
          nextInventory[idx].qty += d.qty;
          nextInventory[idx].estimatedRevenue = Math.max(
            0,
            Math.round(nextInventory[idx].estimatedRevenue + addEst)
          );
        } else {
          nextInventory.push({
            id: d.inventoryId,
            location: d.location,
            game: d.game,
            qty: d.qty,
            estimatedRevenue: addEst,
          });
        }
        restoredLabels.push(`${d.game} (+${d.qty} · ${d.location})`);
      }
    }

    await persistSnapshot({ ...cur, monthlySales: nextMonthly, inventory: nextInventory });
    notify(
      restoredLabels.length > 0
        ? `Satış iptal edildi ve stok geri eklendi: ${restoredLabels.join(', ')}`
        : 'Satış kaydı silindi.'
    );
  };

  const handleToggleSalePaymentStatus = async (monthId: string, recordId: string) => {
    if (!snapshotRef.current) return;
    const cur = snapshotRef.current;
    let nextStatus: 'pending' | 'received' = 'received';
    const nextMonthly = cur.monthlySales.map((m) => {
      if (m.id !== monthId) return m;
      return {
        ...m,
        records: m.records.map((r) => {
          if (r.id !== recordId) return r;
          nextStatus = r.paymentStatus === 'pending' ? 'received' : 'pending';
          return { ...r, paymentStatus: nextStatus };
        }),
      };
    });
    await persistSnapshot({ ...cur, monthlySales: nextMonthly });
    notify(
      nextStatus === 'received'
        ? 'Ödeme geldi olarak işaretlendi ve beklenen oyun parasından düşüldü.'
        : 'Ödeme bekliyor olarak işaretlendi ve gelecek oyun parasına eklendi.'
    );
  };

  const handleUpdateProfitAnalysis = async (nextPA: ProfitAnalysisState) => {
    if (!snapshotRef.current) return;
    await persistSnapshot({ ...snapshotRef.current, profitAnalysis: nextPA });
    notify('Kâr analizi güncellendi.');
  };

  const handleUpdateInvoicesAndCosts = async (nextIC: InvoicesAndCostsState) => {
    if (!snapshotRef.current) return;
    persistDebounced({ ...snapshotRef.current, invoicesAndCosts: nextIC });
  };

  const handleSaveProfile = (patch: Partial<PortalProfile>) => {
    if (!snapshotRef.current) return;
    persistDebounced({
      ...snapshotRef.current,
      profile: { ...snapshotRef.current.profile, ...patch },
    });
  };

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#061226] flex flex-col items-center justify-center text-white p-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 animate-pulse">
          <Lock className="w-5 h-5 text-slate-200" />
        </div>
        <p className="text-xs font-medium text-slate-300">Veriler buluttan yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-900 flex flex-col lg:flex-row">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        unpaidFinanceCount={unpaidFinanceCount}
        totalInventoryQty={invSummary.totalQty}
        listingsCount={snapshot.listings.length}
        invoicesCount={snapshot.invoicesAndCosts.invoices.length}
        workshopCount={workshopCount}
        pendingEmailCount={pendingEmailSales.length}
        sakaryaQty={invSummary.sakaryaQty}
        izmirQty={invSummary.izmirQty}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={handleCloseMobileMenu}
        managerName={snapshot.profile.managerName}
        managerRole={snapshot.profile.managerRole}
        logoUrl={logoUrl}
        onLogout={handleLogout}
      />

      <div className="flex-1 lg:pl-[268px] flex flex-col min-w-0">
        <TopBar
          activeRoute={activeRoute}
          onNavigate={setActiveRoute}
          onOpenMobileMenu={handleOpenMobileMenu}
          snapshot={snapshot}
          saveState={saveState}
          lastSavedAt={snapshot.lastSavedAt}
          onExportFullExcel={handleExportFullExcel}
          onLogout={handleLogout}
          onNotify={notify}
        />

        <main className="flex-1 p-3.5 sm:p-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8 max-w-[1600px] w-full mx-auto">
          <div key={activeRoute} className="limbi-view-enter">
            <Suspense
              fallback={
                <div className="p-12 text-center text-xs font-semibold text-slate-500">
                  Modül yükleniyor...
                </div>
              }
            >
            {activeRoute === 'dashboard' && (
              <DashboardView
                snapshot={snapshot}
                onNavigate={setActiveRoute}
                onQuickAddSale={() => setActiveRoute('sales-monthly')}
                onToggleExpensePaid={handleToggleExpensePaid}
                onToggleIncomeReceived={handleToggleIncomeReceived}
                onToggleCreditCardPaid={handleToggleCreditCardPaid}
                onToggleSalePaymentStatus={handleToggleSalePaymentStatus}
              />
            )}
            {activeRoute === 'finance' && (
              <FinanceView
                finance={snapshot.finance}
                monthlySales={snapshot.monthlySales}
                onUpdateFinance={handleUpdateFinance}
                onNavigate={setActiveRoute}
              />
            )}
            {activeRoute === 'inventory' && (
              <InventoryView
                inventory={snapshot.inventory}
                invoicesAndCosts={snapshot.invoicesAndCosts}
                onUpdateInventory={handleUpdateInventory}
                onNotify={notify}
              />
            )}
            {activeRoute === 'listings' && (
              <ListingsView
                listings={snapshot.listings}
                onUpdateListings={handleUpdateListings}
                onNotify={notify}
              />
            )}
            {activeRoute === 'channel-pricing' && (
              <ChannelPricingView
                pricing={snapshot.channelPricing}
                onUpdatePricing={handleUpdatePricing}
                onNotify={notify}
              />
            )}
            {activeRoute === 'sales-monthly' && (
              <MonthlySalesView
                monthlySales={snapshot.monthlySales}
                inventory={snapshot.inventory}
                pendingEmailSales={pendingEmailSales}
                onApproveEmailSale={handleApproveEmailSale}
                onDismissEmailSale={handleDismissEmailSale}
                onAddSaleRecord={handleAddSaleRecord}
                onDeleteSaleRecord={handleDeleteSaleRecord}
                onToggleSalePaymentStatus={handleToggleSalePaymentStatus}
                inventoryGameNames={inventoryGameNames}
              />
            )}
            {activeRoute === 'sales-summary' && (
              <SalesSummaryView
                monthlySales={snapshot.monthlySales}
                notes={snapshot.tiflisSummaryNotes}
              />
            )}
            {activeRoute === 'profit-analysis' && (
              <ProfitAnalysisView
                profitAnalysis={snapshot.profitAnalysis}
                onUpdateProfitAnalysis={handleUpdateProfitAnalysis}
                onNavigate={setActiveRoute}
              />
            )}
            {activeRoute === 'batch-roi' && (
              <BatchRoiView
                invoicesAndCosts={snapshot.invoicesAndCosts}
                monthlySales={snapshot.monthlySales}
              />
            )}
            {activeRoute === 'invoices-costs' && (
              <InvoicesCostView
                invoicesAndCosts={snapshot.invoicesAndCosts}
                onUpdateInvoicesAndCosts={handleUpdateInvoicesAndCosts}
              />
            )}
            {activeRoute === 'workshop' && (
              <WorkshopView
                invoicesAndCosts={snapshot.invoicesAndCosts}
                onUpdateInvoicesAndCosts={handleUpdateInvoicesAndCosts}
                onNotify={notify}
              />
            )}
            {activeRoute === 'settings' && (
              <SettingsView
                snapshot={snapshot}
                onSaveProfile={handleSaveProfile}
                onRestoreBackup={persistSnapshot}
                onNotify={notify}
              />
            )}
          </Suspense>
          </div>
        </main>
      </div>

      <MobileBottomNav
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        onOpenMenu={handleOpenMobileMenu}
      />

      {toast && (
        <div className="limbi-toast-in fixed bottom-20 lg:bottom-6 right-4 z-[90] flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#0B1D3A] text-white text-xs font-bold shadow-xl border border-white/15">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white ml-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default ProtectedDashboard;
