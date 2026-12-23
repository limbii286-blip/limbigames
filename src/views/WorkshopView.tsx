import React, { useMemo, useState } from 'react';
import {
  Printer,
  CreditCard,
  Calculator,
  TrendingUp,
  Plus,
  Trash2,
  ExternalLink,
  RotateCcw,
  Minus,
  CheckCircle2,
  Info,
  Package,
} from 'lucide-react';
import {
  InvoicesAndCostsState,
  WorkshopItemCategory,
  WorkshopItemStatus,
  WorkshopPurchaseItem,
  WorkshopState,
  WorkshopUnitCostConfig,
} from '../types';
import { DEFAULT_WORKSHOP_STATE, getWorkshopState } from '../data/defaultWorkshop';
import { formatNumber, formatTry, formatTryExact } from '../utils/format';
import { KpiCard } from '../components/common/KpiCard';
import { Modal } from '../components/common/Modal';
import { BadgeTone, StatusBadge } from '../components/common/StatusBadge';

interface WorkshopViewProps {
  invoicesAndCosts: InvoicesAndCostsState;
  onUpdateInvoicesAndCosts: (next: InvoicesAndCostsState) => Promise<void>;
  onNotify: (msg: string) => void;
}

const CATEGORY_META: Record<WorkshopItemCategory, { label: string; tone: BadgeTone }> = {
  cihaz: { label: 'Cihaz', tone: 'navy' },
  sarf: { label: 'Sarf', tone: 'emerald' },
  toner: { label: 'Toner', tone: 'violet' },
  diger: { label: 'Diğer', tone: 'slate' },
};

const STATUS_META: Record<WorkshopItemStatus, { label: string; tone: BadgeTone }> = {
  alindi: { label: 'Alındı', tone: 'emerald' },
  siparis: { label: 'Sipariş', tone: 'amber' },
  planlandi: { label: 'Planlandı', tone: 'sky' },
};

const NEXT_STATUS: Record<WorkshopItemStatus, WorkshopItemStatus> = {
  alindi: 'siparis',
  siparis: 'planlandi',
  planlandi: 'alindi',
};

export const WorkshopView: React.FC<WorkshopViewProps> = ({
  invoicesAndCosts,
  onUpdateInvoicesAndCosts,
  onNotify,
}) => {
  const workshop = useMemo(
    () => getWorkshopState(invoicesAndCosts),
    [invoicesAndCosts]
  );

  const [categoryFilter, setCategoryFilter] = useState<'all' | WorkshopItemCategory>('all');
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add item form state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<WorkshopItemCategory>('sarf');
  const [newVendor, setNewVendor] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newUnitPrice, setNewUnitPrice] = useState('');
  const [newInstallments, setNewInstallments] = useState('1');
  const [newStatus, setNewStatus] = useState<WorkshopItemStatus>('alindi');
  const [newNote, setNewNote] = useState('');

  const saveWorkshop = (nextWorkshop: WorkshopState) => {
    void onUpdateInvoicesAndCosts({
      ...invoicesAndCosts,
      workshop: nextWorkshop,
    });
  };

  const updateItem = (id: string, patch: Partial<WorkshopPurchaseItem>) => {
    const nextItems = workshop.items.map((item) => {
      if (item.id !== id) return item;
      const merged: WorkshopPurchaseItem = { ...item, ...patch };
      merged.qty = Math.max(1, Number(merged.qty) || 1);
      merged.unitPrice = Math.max(0, Number(merged.unitPrice) || 0);
      merged.totalPrice = Number((merged.qty * merged.unitPrice).toFixed(2));
      merged.installments = Math.max(1, Math.floor(Number(merged.installments) || 1));
      merged.paidInstallments = Math.min(
        merged.installments,
        Math.max(0, Math.floor(Number(merged.paidInstallments) || 0))
      );
      return merged;
    });
    saveWorkshop({ ...workshop, items: nextItems });
  };

  const handleCycleStatus = (item: WorkshopPurchaseItem) => {
    const nextStatus = NEXT_STATUS[item.status];
    updateItem(item.id, { status: nextStatus });
    onNotify(`${item.name} → ${STATUS_META[nextStatus].label}`);
  };

  const handleDeleteItem = (item: WorkshopPurchaseItem) => {
    if (!window.confirm(`"${item.name}" kalemini silmek istediğinize emin misiniz?`)) return;
    saveWorkshop({
      ...workshop,
      items: workshop.items.filter((i) => i.id !== item.id),
    });
    onNotify('Atölye kalemi silindi.');
  };

  const handleResetDefaults = () => {
    if (
      !window.confirm(
        'Atölye tablosunu ve birim maliyet ayarlarını varsayılan kurulum verilerine sıfırlamak istiyor musunuz?'
      )
    ) {
      return;
    }
    saveWorkshop(DEFAULT_WORKSHOP_STATE);
    onNotify('Atölye verileri varsayılana sıfırlandı.');
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const qty = Math.max(1, Number(newQty) || 1);
    const unitPrice = Math.max(0, Number(newUnitPrice) || 0);
    const installments = Math.max(1, Math.floor(Number(newInstallments) || 1));
    const created: WorkshopPurchaseItem = {
      id: `ws-${Date.now()}`,
      name: newName.trim(),
      category: newCategory,
      vendor: newVendor.trim() || 'Genel Tedarik',
      ...(newUrl.trim() ? { url: newUrl.trim() } : {}),
      qty,
      unitPrice,
      totalPrice: Number((qty * unitPrice).toFixed(2)),
      installments,
      paidInstallments: installments === 1 && newStatus === 'alindi' ? 1 : 0,
      purchaseDate: new Date().toISOString().slice(0, 10),
      status: newStatus,
      ...(newNote.trim() ? { note: newNote.trim() } : {}),
    };
    saveWorkshop({ ...workshop, items: [...workshop.items, created] });
    setNewName('');
    setNewVendor('');
    setNewUrl('');
    setNewQty('1');
    setNewUnitPrice('');
    setNewInstallments('1');
    setNewStatus('alindi');
    setNewNote('');
    setAddModalOpen(false);
    onNotify(`"${created.name}" atölyeye eklendi.`);
  };

  const updateConfig = (patch: Partial<WorkshopUnitCostConfig>) => {
    saveWorkshop({
      ...workshop,
      unitCostConfig: { ...workshop.unitCostConfig, ...patch },
    });
  };

  // Summary calculations
  const totals = useMemo(() => {
    let deviceTotal = 0;
    let deviceCount = 0;
    let sarfTotal = 0;
    let tonerTotal = 0;
    let otherTotal = 0;
    let grandTotal = 0;
    let activeMonthlyInstallment = 0;
    let remainingInstallmentDebt = 0;
    let firstDayCashOut = 0;

    for (const item of workshop.items) {
      grandTotal += item.totalPrice;
      if (item.category === 'cihaz') {
        deviceTotal += item.totalPrice;
        deviceCount += 1;
      } else if (item.category === 'sarf') {
        sarfTotal += item.totalPrice;
      } else if (item.category === 'toner') {
        tonerTotal += item.totalPrice;
      } else {
        otherTotal += item.totalPrice;
      }

      if (item.status !== 'planlandi') {
        firstDayCashOut += item.totalPrice;
      }

      const inst = Math.max(1, item.installments || 1);
      const paid = Math.min(inst, Math.max(0, item.paidInstallments || 0));
      if (inst > 1 && paid < inst) {
        const monthly = item.totalPrice / inst;
        activeMonthlyInstallment += monthly;
        remainingInstallmentDebt += Math.max(0, item.totalPrice - monthly * paid);
      }
    }

    return {
      deviceTotal,
      deviceCount,
      sarfTotal,
      tonerTotal,
      otherTotal,
      grandTotal,
      firstDayCashOut,
      activeMonthlyInstallment,
      remainingInstallmentDebt,
    };
  }, [workshop.items]);

  const installmentItems = useMemo(
    () => workshop.items.filter((i) => i.installments > 1),
    [workshop.items]
  );

  const visibleItems = useMemo(() => {
    if (categoryFilter === 'all') return workshop.items;
    return workshop.items.filter((i) => i.category === categoryFilter);
  }, [workshop.items, categoryFilter]);

  const cfg = workshop.unitCostConfig;
  const economics = useMemo(() => {
    const cardsPerA4 = Math.max(1, Number(cfg.cardsPerA4) || 10);
    const paperPerA4 =
      cfg.paperPackSheets > 0 ? cfg.paperPackPrice / cfg.paperPackSheets : 0;
    const lamPerA4 =
      cfg.laminationPackSheets > 0
        ? cfg.laminationPackPrice / cfg.laminationPackSheets
        : 0;
    const tonerSheets = cfg.useDarkMode
      ? Math.max(1, cfg.tonerSheetsDark || 315)
      : Math.max(1, cfg.tonerSheetsBalanced || 525);
    const tonerPerA4 = cfg.tonerSetPrice / tonerSheets;

    const totalPerA4 = paperPerA4 + lamPerA4 + tonerPerA4;
    const paperPerCard = paperPerA4 / cardsPerA4;
    const lamPerCard = lamPerA4 / cardsPerA4;
    const tonerPerCard = tonerPerA4 / cardsPerA4;
    const totalPerCard = totalPerA4 / cardsPerA4;

    const set100Cost = totalPerCard * 100;
    const set100Revenue = Math.max(0, Number(cfg.sellPricePer100Cards) || 0);
    const set100Profit = set100Revenue - set100Cost;
    const unitSellPrice = set100Revenue / 100;

    const monthlyCards = Math.max(0, Number(cfg.monthlyCardTarget) || 0);
    const monthlyA4 = monthlyCards / cardsPerA4;
    const monthlyRevenue = monthlyCards * unitSellPrice;
    const monthlyConsumables = monthlyCards * totalPerCard;
    const monthlyProfitAfterInstallment =
      monthlyRevenue - monthlyConsumables - totals.activeMonthlyInstallment;
    const monthlyProfitNoInstallment = monthlyRevenue - monthlyConsumables;

    const paybackMonths =
      monthlyProfitNoInstallment > 0 && totals.deviceTotal > 0
        ? totals.deviceTotal / monthlyProfitNoInstallment
        : null;

    return {
      cardsPerA4,
      tonerSheets,
      paperPerA4,
      lamPerA4,
      tonerPerA4,
      totalPerA4,
      paperPerCard,
      lamPerCard,
      tonerPerCard,
      totalPerCard,
      set100Cost,
      set100Revenue,
      set100Profit,
      monthlyCards,
      monthlyA4,
      monthlyRevenue,
      monthlyConsumables,
      monthlyProfitAfterInstallment,
      monthlyProfitNoInstallment,
      paybackMonths,
    };
  }, [cfg, totals.activeMonthlyInstallment, totals.deviceTotal]);

  const categoryCounts = useMemo(() => {
    return {
      all: workshop.items.length,
      cihaz: workshop.items.filter((i) => i.category === 'cihaz').length,
      sarf: workshop.items.filter((i) => i.category === 'sarf').length,
      toner: workshop.items.filter((i) => i.category === 'toner').length,
      diger: workshop.items.filter((i) => i.category === 'diger').length,
    };
  }, [workshop.items]);

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          title="Sabit Cihaz Kurulumu"
          value={formatTryExact(totals.deviceTotal)}
          subtitle={`${totals.deviceCount} cihaz · Sarf: ${formatTryExact(totals.sarfTotal)}`}
          icon={Printer}
          accent="navy"
        />
        <KpiCard
          title="Aktif Aylık Taksit"
          value={`${formatTry(totals.activeMonthlyInstallment)} / ay`}
          subtitle={`Kalan borç: ${formatTryExact(totals.remainingInstallmentDebt)}`}
          icon={CreditCard}
          accent="crimson"
        />
        <KpiCard
          title="1 Oyun Kartı Maliyeti"
          value={formatTry(economics.totalPerCard, 2)}
          subtitle={`100 kart: ${formatTryExact(economics.set100Cost)} → kâr ${formatTryExact(
            economics.set100Profit
          )}`}
          icon={Calculator}
          accent="emerald"
        />
        <KpiCard
          title="Aylık Net Kâr (Taksitli)"
          value={formatTryExact(economics.monthlyProfitAfterInstallment)}
          subtitle={
            economics.paybackMonths !== null
              ? `Amorti: ~${economics.paybackMonths.toFixed(1).replace('.', ',')} ay`
              : 'Amorti hesaplanamadı'
          }
          icon={TrendingUp}
          accent="amber"
        />
      </div>

      {/* Main Purchase & Cost Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B1D3A]/10 text-[#0B1D3A] flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Atölye Alım & Maliyet Tablosu
              </h2>
              <p className="text-xs text-slate-500">
                Adet veya birim fiyatı doğrudan güncelleyebilirsiniz; durum rozetine tıklayarak
                değiştirebilirsiniz
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Varsayılana Sıfırla</span>
            </button>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Yeni Kalem Ekle</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Tümü' },
              { id: 'cihaz', label: 'Cihazlar' },
              { id: 'sarf', label: 'Sarf' },
              { id: 'toner', label: 'Toner' },
              { id: 'diger', label: 'Diğer' },
            ] as const
          ).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#0B1D3A] text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {categoryCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10.5px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 min-w-[240px]">Ürün / Satıcı</th>
                <th className="px-3 py-3">Kategori</th>
                <th className="px-3 py-3">Durum</th>
                <th className="px-3 py-3 text-right">Adet</th>
                <th className="px-3 py-3 text-right">Birim Fiyat</th>
                <th className="px-3 py-3 text-right">Toplam</th>
                <th className="px-3 py-3">Taksit</th>
                <th className="px-3 py-3 min-w-[140px]">Ödenen Taksit</th>
                <th className="px-3 py-3 text-center">Sil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Bu kategoride henüz kayıt yok.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const inst = Math.max(1, item.installments || 1);
                  const paid = Math.min(inst, Math.max(0, item.paidInstallments || 0));
                  const monthly = item.totalPrice / inst;
                  const pct = inst > 0 ? Math.round((paid / inst) * 100) : 0;
                  const cat = CATEGORY_META[item.category];
                  const st = STATUS_META[item.status];

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 align-top">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-1.5">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 leading-snug">
                              {item.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span>{item.vendor}</span>
                              {item.url && (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-[#0B1D3A] hover:text-[#A81B33] font-semibold"
                                >
                                  <span>Link</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            {item.note && (
                              <p className="mt-1 text-[10.5px] text-slate-400 leading-snug max-w-[340px]">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge label={cat.label} tone={cat.tone} />
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => handleCycleStatus(item)}
                          title="Durumu değiştirmek için tıklayın"
                          className="cursor-pointer transition-transform active:scale-95"
                        >
                          <StatusBadge label={st.label} tone={st.tone} dot />
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={item.qty}
                          onChange={(e) =>
                            updateItem(item.id, { qty: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-16 px-2 py-1 text-right font-semibold tabular-nums rounded-lg border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                        />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItem(item.id, {
                              unitPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-24 px-2 py-1 text-right font-semibold tabular-nums rounded-lg border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                        />
                      </td>
                      <td className="px-3 py-3 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatTryExact(item.totalPrice)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {inst > 1 ? (
                          <div>
                            <div className="font-bold text-[#A81B33]">{inst} Taksit</div>
                            <div className="text-[10.5px] text-slate-500 tabular-nums">
                              {formatTry(monthly)} / ay
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500 font-medium">Peşin</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={paid <= 0}
                            onClick={() => updateItem(item.id, { paidInstallments: paid - 1 })}
                            className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-600"
                            aria-label="Ödenen taksiti azalt"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[34px] text-center font-bold tabular-nums text-slate-800">
                            {paid}/{inst}
                          </span>
                          <button
                            type="button"
                            disabled={paid >= inst}
                            onClick={() => updateItem(item.id, { paidInstallments: paid + 1 })}
                            className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-600"
                            aria-label="Ödenen taksiti artır"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              paid >= inst ? 'bg-emerald-500' : 'bg-[#0B1D3A]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#A81B33] hover:bg-red-50 transition-colors"
                          aria-label={`${item.name} sil`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Totals */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <div className="text-[10.5px] font-semibold text-slate-500 uppercase">Cihazlar</div>
            <div className="font-extrabold text-[#0B1D3A] tabular-nums mt-0.5">
              {formatTryExact(totals.deviceTotal)}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-slate-500 uppercase">İlk Sarf</div>
            <div className="font-extrabold text-emerald-700 tabular-nums mt-0.5">
              {formatTryExact(totals.sarfTotal)}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-slate-500 uppercase">Planlanan Toner</div>
            <div className="font-extrabold text-violet-700 tabular-nums mt-0.5">
              {formatTryExact(totals.tonerTotal)}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-slate-500 uppercase">Genel Toplam</div>
            <div className="font-extrabold text-slate-900 tabular-nums mt-0.5">
              {formatTryExact(totals.grandTotal)}
            </div>
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-slate-500 uppercase">
              Kalan Taksit Borcu
            </div>
            <div className="font-extrabold text-[#A81B33] tabular-nums mt-0.5">
              {formatTryExact(totals.remainingInstallmentDebt)}
            </div>
          </div>
        </div>
      </div>

      {/* Installment Schedule Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#A81B33]/10 text-[#A81B33] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Taksit Planı & Kalan Ödemeler
            </h2>
            <p className="text-xs text-slate-500">
              Ödediğiniz taksit kutucuğuna tıklayarak ilerlemeyi kaydedebilirsiniz
            </p>
          </div>
        </div>
        <div className="p-4 sm:p-5 space-y-4">
          {installmentItems.length === 0 ? (
            <p className="text-xs text-slate-500">Aktif taksitli alım bulunmuyor.</p>
          ) : (
            installmentItems.map((item) => {
              const inst = Math.max(1, item.installments || 1);
              const paid = Math.min(inst, Math.max(0, item.paidInstallments || 0));
              const monthly = item.totalPrice / inst;
              const paidAmount = monthly * paid;
              const remainingAmount = Math.max(0, item.totalPrice - paidAmount);
              const remainingCount = inst - paid;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.vendor} · Toplam {formatTryExact(item.totalPrice)} ·{' '}
                        <span className="font-bold text-[#A81B33]">
                          {inst} × {formatTry(monthly)} / ay
                        </span>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-bold text-emerald-700">
                        Ödenen: {formatTryExact(paidAmount)} ({paid}/{inst})
                      </div>
                      <div className="font-bold text-[#A81B33]">
                        Kalan: {formatTryExact(remainingAmount)} ({remainingCount} ay)
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
                    {Array.from({ length: inst }, (_, idx) => {
                      const monthNo = idx + 1;
                      const isDone = monthNo <= paid;
                      return (
                        <button
                          key={monthNo}
                          type="button"
                          onClick={() =>
                            updateItem(item.id, {
                              paidInstallments: isDone ? monthNo - 1 : monthNo,
                            })
                          }
                          className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-[11px] font-bold transition-all active:scale-95 ${
                            isDone
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#0B1D3A]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            {isDone && <CheckCircle2 className="w-3 h-3" />}
                            {monthNo}. Taksit
                          </span>
                          <span
                            className={`text-[10px] mt-0.5 tabular-nums ${
                              isDone ? 'text-emerald-100' : 'text-slate-400'
                            }`}
                          >
                            {formatTry(monthly)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Unit Cost & Monthly Profit / Payback Calculator */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Oyun Kartı Birim Maliyet & Aylık Kâr / Amorti Hesaplayıcı
              </h2>
              <p className="text-xs text-slate-500">
                130 gr kuşe + 100 mikron laminasyon + Canon CRG-069H (%15 muadil fire payı dahil)
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => updateConfig({ useDarkMode: false })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                !cfg.useDarkMode ? 'bg-white text-[#0B1D3A] shadow-sm' : 'text-slate-500'
              }`}
            >
              Dengeli Renkli (~{cfg.tonerSheetsBalanced} A4)
            </button>
            <button
              type="button"
              onClick={() => updateConfig({ useDarkMode: true })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                cfg.useDarkMode ? 'bg-[#0B1D3A] text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              Çok Koyu Zemin (~{cfg.tonerSheetsDark} A4)
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Editable Parameters */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Hesap Parametreleri
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">
                  1 A4&apos;teki Kart Sayısı
                </span>
                <input
                  type="number"
                  min={1}
                  value={cfg.cardsPerA4}
                  onChange={(e) =>
                    updateConfig({ cardsPerA4: Math.max(1, Number(e.target.value) || 10) })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">
                  Aylık Satış Hedefi (Kart)
                </span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={cfg.monthlyCardTarget}
                  onChange={(e) =>
                    updateConfig({ monthlyCardTarget: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">
                  Kuşe Paket Fiyatı ({cfg.paperPackSheets} A4)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={cfg.paperPackPrice}
                  onChange={(e) =>
                    updateConfig({ paperPackPrice: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">
                  Laminasyon Paket ({cfg.laminationPackSheets} A4)
                </span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={cfg.laminationPackPrice}
                  onChange={(e) =>
                    updateConfig({
                      laminationPackPrice: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">
                  4&apos;lü Toner Set Fiyatı (TL)
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={cfg.tonerSetPrice}
                  onChange={(e) =>
                    updateConfig({ tonerSetPrice: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600">
                  100 Kart Satış Fiyatı (TL)
                </span>
                <input
                  type="number"
                  min={0}
                  step="10"
                  value={cfg.sellPricePer100Cards}
                  onChange={(e) =>
                    updateConfig({
                      sellPricePer100Cards: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
                />
              </label>
            </div>
          </div>

          {/* Breakdown Output */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                Birim Maliyet Dağılımı ({economics.tonerSheets} çift taraflı A4 / set)
              </h3>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-left">Kalem</th>
                      <th className="px-3 py-2 text-right">1 A4 Maliyeti</th>
                      <th className="px-3 py-2 text-right">1 Kart Maliyeti</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-700">130 gr Kuşe Kağıt</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTry(economics.paperPerA4, 2)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTry(economics.paperPerCard, 3)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-700">
                        100 Mikron Laminasyon
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTry(economics.lamPerA4, 2)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTry(economics.lamPerCard, 3)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 font-medium text-slate-700">
                        Toner (CRG-069H Çipli)
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTry(economics.tonerPerA4, 2)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTry(economics.tonerPerCard, 3)}
                      </td>
                    </tr>
                    <tr className="bg-[#0B1D3A]/5 font-extrabold text-[#0B1D3A]">
                      <td className="px-3 py-2.5">Toplam Üretim Maliyeti</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {formatTry(economics.totalPerA4, 2)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {formatTry(economics.totalPerCard, 2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[10.5px] font-bold text-slate-500 uppercase">
                  100 Kartlık 1 Set
                </div>
                <div className="mt-1 space-y-0.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Maliyet:</span>
                    <span className="font-bold text-slate-800">
                      {formatTryExact(economics.set100Cost)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Satış:</span>
                    <span className="font-bold text-[#0B1D3A]">
                      {formatTryExact(economics.set100Revenue)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-200">
                    <span className="font-bold text-emerald-700">Set Kârı:</span>
                    <span className="font-extrabold text-emerald-700">
                      {formatTryExact(economics.set100Profit)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <div className="text-[10.5px] font-bold text-emerald-800 uppercase">
                  Aylık ({formatNumber(economics.monthlyCards)} kart ·{' '}
                  {formatNumber(economics.monthlyA4)} A4)
                </div>
                <div className="mt-1 space-y-0.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Ciro:</span>
                    <span className="font-bold text-slate-900">
                      {formatTryExact(economics.monthlyRevenue)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Sarf:</span>
                    <span className="font-bold text-slate-700">
                      -{formatTryExact(economics.monthlyConsumables)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Taksit:</span>
                    <span className="font-bold text-[#A81B33]">
                      -{formatTryExact(totals.activeMonthlyInstallment)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-emerald-200">
                    <span className="font-bold text-emerald-800">Taksitli Net:</span>
                    <span className="font-extrabold text-emerald-800">
                      {formatTryExact(economics.monthlyProfitAfterInstallment)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-emerald-700">Taksit Sonrası:</span>
                    <span className="font-bold text-emerald-700">
                      {formatTryExact(economics.monthlyProfitNoInstallment)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Workshop Notes */}
      <div className="bg-amber-50/70 rounded-2xl border border-amber-200/80 p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
              Atölye Kurulum & Baskı Notları
            </h3>
            <ul className="space-y-1 text-xs text-amber-900/90 list-disc list-inside">
              {workshop.notes.map((n, idx) => (
                <li key={idx}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Add Item Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Atölyeye Yeni Kalem Ekle"
      >
        <form onSubmit={handleAddItem} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Ürün Adı *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Örn: 170 gr Kuşe Kağıt (250'li)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kategori</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as WorkshopItemCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
              >
                <option value="cihaz">Cihaz</option>
                <option value="sarf">Sarf</option>
                <option value="toner">Toner</option>
                <option value="diger">Diğer</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Durum</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as WorkshopItemStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
              >
                <option value="alindi">Alındı</option>
                <option value="siparis">Sipariş</option>
                <option value="planlandi">Planlandı</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Satıcı</label>
              <input
                type="text"
                value={newVendor}
                onChange={(e) => setNewVendor(e.target.value)}
                placeholder="Örn: Hepsiburada"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Taksit Sayısı</label>
              <input
                type="number"
                min={1}
                max={36}
                value={newInstallments}
                onChange={(e) => setNewInstallments(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Adet</label>
              <input
                type="number"
                min={1}
                step={1}
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Birim Fiyat (TL) *</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={newUnitPrice}
                onChange={(e) => setNewUnitPrice(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Ürün Linki (Opsiyonel)</label>
            <input
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Not (Opsiyonel)</label>
            <textarea
              rows={2}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Örn: Kargo bedava, kupon uygulandı..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white font-bold"
            >
              Kaydet
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
