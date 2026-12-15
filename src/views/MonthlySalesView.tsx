import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Info, Calendar, TrendingUp, Clock, CheckCircle2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  InventoryItem,
  InventoryLocation,
  MonthlySaleRecord,
  MonthlySalesSheet,
  PendingEmailSale,
  SalesChannel,
} from '../types';
import { computeMonthlySheet, computePendingSalesFromMonthly } from '../utils/calculations';
import { formatPct, formatTry, formatTryExact } from '../utils/format';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';
import { ChartTooltip } from '../components/common/ChartTooltip';
import { EmailSalesInboxCard } from '../components/sales/EmailSalesInboxCard';

interface MonthlySalesViewProps {
  monthlySales: MonthlySalesSheet[];
  inventory: InventoryItem[];
  pendingEmailSales?: PendingEmailSale[];
  onApproveEmailSale?: (
    emailSaleId: string,
    monthId: string,
    record: Omit<MonthlySaleRecord, 'id'>,
    deductItems?: Array<{ game: string; qty: number; location?: InventoryLocation }>
  ) => Promise<void>;
  onDismissEmailSale?: (emailSaleId: string) => Promise<void>;
  onAddSaleRecord: (
    monthId: string,
    record: Omit<MonthlySaleRecord, 'id'>,
    deductItems?: Array<{ game: string; qty: number; location?: InventoryLocation }>
  ) => Promise<void>;
  onDeleteSaleRecord: (monthId: string, recordId: string, restoreInventory?: boolean) => Promise<void>;
  onToggleSalePaymentStatus: (monthId: string, recordId: string) => void;
  inventoryGameNames: string[];
}

interface SaleRowInput {
  id: string;
  game: string;
  qty: number;
  location?: InventoryLocation;
}

export const MonthlySalesView: React.FC<MonthlySalesViewProps> = ({
  monthlySales,
  inventory,
  pendingEmailSales = [],
  onApproveEmailSale,
  onDismissEmailSale,
  onAddSaleRecord,
  onDeleteSaleRecord,
  onToggleSalePaymentStatus,
  inventoryGameNames,
}) => {
  // Default to December 2026 or latest
  const orderedSheets = useMemo(
    () => [...monthlySales].sort((a, b) => b.id.localeCompare(a.id)),
    [monthlySales]
  );

  const [selectedId, setSelectedId] = useState<string>(
    () => orderedSheets[0]?.id || '2026-12'
  );
  const [channelFilter, setChannelFilter] = useState<'all' | SalesChannel>('all');

  const [addOpen, setAddOpen] = useState(false);
  const [formChannel, setFormChannel] = useState<SalesChannel>('Dolap');
  const [formDay, setFormDay] = useState(String(new Date().getDate()));
  const [saleRows, setSaleRows] = useState<SaleRowInput[]>([
    { id: 'sale-row-1', game: '', qty: 1 },
  ]);
  const [formListPrice, setFormListPrice] = useState('');
  const [formNetAmount, setFormNetAmount] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formPaymentStatus, setFormPaymentStatus] = useState<'pending' | 'received'>('pending');
  const [autoDeductInventory, setAutoDeductInventory] = useState(true);

  const activeSheet = useMemo(
    () => orderedSheets.find((s) => s.id === selectedId) || orderedSheets[0],
    [orderedSheets, selectedId]
  );

  const isDecemberSheet = activeSheet?.id === '2026-12';

  const computed = useMemo(
    () => (activeSheet ? computeMonthlySheet(activeSheet) : null),
    [activeSheet]
  );

  const pendingStats = useMemo(
    () => (activeSheet ? computePendingSalesFromMonthly(monthlySales, activeSheet.id) : null),
    [monthlySales, activeSheet]
  );

  const filteredRecords = useMemo(() => {
    if (!activeSheet) return [];
    if (channelFilter === 'all') return activeSheet.records;
    return activeSheet.records.filter((r) => r.channel === channelFilter);
  }, [activeSheet, channelFilter]);

  const dailyChartData = useMemo(() => {
    if (!activeSheet) return [];
    const byDay = new Map<
      string,
      { day: string; fullName: string; Dolap: number; Gardrops: number; Sahibinden: number }
    >();
    for (const r of activeSheet.records) {
      if (!r.netAmount || r.day === '—') continue;
      const d = r.day.padStart(2, '0');
      const cur = byDay.get(d) || {
        day: d,
        fullName: `${d} ${activeSheet.monthName} ${activeSheet.year}`,
        Dolap: 0,
        Gardrops: 0,
        Sahibinden: 0,
      };
      cur[r.channel] += r.netAmount;
      byDay.set(d, cur);
    }
    return Array.from(byDay.values()).sort((a, b) => Number(a.day) - Number(b.day));
  }, [activeSheet]);

  const inventoryNameSet = useMemo(() => new Set(inventoryGameNames), [inventoryGameNames]);

  const stockByGame = useMemo(() => {
    const map = new Map<string, { Sakarya: number; İzmir: number }>();
    for (const item of inventory) {
      const qty = Number(item.qty) || 0;
      if (qty <= 0) continue;
      const cur = map.get(item.game) || { Sakarya: 0, İzmir: 0 };
      if (item.location === 'Sakarya') cur.Sakarya += qty;
      else cur.İzmir += qty;
      map.set(item.game, cur);
    }
    return map;
  }, [inventory]);

  const totalModalGames = useMemo(
    () => saleRows.reduce((s, r) => s + (r.game.trim() ? Math.max(1, Math.floor(r.qty) || 1) : 0), 0),
    [saleRows]
  );

  const matchedDeductItems = useMemo(() => {
    const map = new Map<string, { game: string; qty: number; location?: InventoryLocation }>();
    for (const r of saleRows) {
      const name = r.game.trim();
      if (!name || !inventoryNameSet.has(name)) continue;
      const qty = Math.max(1, Math.floor(Number(r.qty) || 1));
      const stock = stockByGame.get(name);
      const inBoth = Boolean(stock && stock.Sakarya > 0 && stock.İzmir > 0);
      const resolvedLocation: InventoryLocation | undefined = inBoth
        ? r.location || 'Sakarya'
        : stock && stock.Sakarya > 0
        ? 'Sakarya'
        : stock && stock.İzmir > 0
        ? 'İzmir'
        : undefined;
      const key = `${name}::${resolvedLocation || 'auto'}`;
      const existing = map.get(key);
      if (existing) {
        existing.qty += qty;
      } else {
        map.set(key, { game: name, qty, location: resolvedLocation });
      }
    }
    return Array.from(map.values());
  }, [saleRows, inventoryNameSet, stockByGame]);

  const handleAddSaleRow = () => {
    setSaleRows((prev) => [
      ...prev,
      { id: `sale-row-${Date.now()}-${prev.length + 1}`, game: '', qty: 1 },
    ]);
  };

  const handleRemoveSaleRow = (id: string) => {
    setSaleRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleUpdateSaleRow = (
    id: string,
    patch: Partial<Pick<SaleRowInput, 'game' | 'qty' | 'location'>>
  ) => {
    setSaleRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const openAddModal = () => {
    setFormPaymentStatus(isDecemberSheet ? 'pending' : 'received');
    setAddOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSheet) return;
    const validRows = saleRows
      .map((r) => ({
        game: r.game.trim(),
        qty: Math.max(1, Math.floor(Number(r.qty) || 1)),
      }))
      .filter((r) => r.game.length > 0);
    if (validRows.length === 0) return;

    const itemLabel = validRows
      .map((r) => (r.qty > 1 ? `${r.game} (x${r.qty})` : r.game))
      .join(' + ');
    const totalGameCount = validRows.reduce((s, r) => s + r.qty, 0);
    const netAmount = Number(formNetAmount) || 0;
    const listPrice = formListPrice ? Number(formListPrice) : null;

    await onAddSaleRecord(
      activeSheet.id,
      {
        channel: formChannel,
        day: formDay.trim() || '1',
        item: itemLabel,
        listPrice,
        netAmount,
        ratio: listPrice && listPrice > 0 ? netAmount / listPrice : null,
        note: formNote.trim() || undefined,
        paymentStatus: isDecemberSheet ? formPaymentStatus : 'received',
        gameCount: totalGameCount > 1 ? totalGameCount : undefined,
      },
      autoDeductInventory && matchedDeductItems.length > 0 ? matchedDeductItems : undefined
    );
    setSaleRows([{ id: 'sale-row-1', game: '', qty: 1 }]);
    setFormListPrice('');
    setFormNetAmount('');
    setFormNote('');
    setAutoDeductInventory(true);
    setFormPaymentStatus(isDecemberSheet ? 'pending' : 'received');
    setAddOpen(false);
  };

  if (!activeSheet || !computed) {
    return <div className="p-8 text-center text-xs text-slate-500">Satış verisi bulunamadı.</div>;
  }

  return (
    <div className="space-y-5">
      {/* Email Sales Approval Queue */}
      {pendingEmailSales.length > 0 && onApproveEmailSale && onDismissEmailSale && (
        <EmailSalesInboxCard
          pendingSales={pendingEmailSales}
          inventory={inventory}
          inventoryGameNames={inventoryGameNames}
          onApproveSale={onApproveEmailSale}
          onDismissSale={onDismissEmailSale}
        />
      )}

      {/* Month Pills */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
        <Calendar className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
        {orderedSheets.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSelectedId(s.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              s.id === activeSheet.id
                ? 'bg-[#0B1D3A] text-white shadow-sm'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {s.monthName} {s.year}
          </button>
        ))}
      </div>

      {/* Header + Add Sale */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {activeSheet.title}
            </h2>
            <p className="text-xs text-slate-500">
              Veri Kaynağı: {activeSheet.sourceLabel} · {computed.totalRecords} kayıt
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A81B33] hover:bg-[#8E162B] text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Yeni Satış Ekle
          </button>
        </div>

        {/* Channel Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(['Dolap', 'Gardrops', 'Sahibinden'] as SalesChannel[]).map((ch) => {
            const c = computed.byChannel[ch];
            const chPending =
              ch === 'Dolap'
                ? pendingStats?.dolap || 0
                : ch === 'Gardrops'
                ? pendingStats?.gardrops || 0
                : pendingStats?.sahibinden || 0;
            return (
              <div
                key={ch}
                onClick={() => setChannelFilter(channelFilter === ch ? 'all' : ch)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  channelFilter === ch
                    ? 'border-[#0B1D3A] bg-[#0B1D3A]/5 ring-1 ring-[#0B1D3A]'
                    : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800">{ch}</span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {activeSheet.dataSourceType === 'bank'
                      ? `${c.recordCount} giriş`
                      : `${c.gameCount} oyun`}
                  </span>
                </div>
                <div className="mt-1.5 text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatTryExact(c.netTotal)}
                </div>
                {c.listTotal > 0 && (
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Liste: {formatTry(c.listTotal)} ({formatPct(c.ratio)})
                  </div>
                )}
                {isDecemberSheet && chPending > 0 && (
                  <div className="mt-1 text-[11px] font-bold text-amber-700 tabular-nums">
                    Bekleyen: {formatTryExact(chPending)}
                  </div>
                )}
              </div>
            );
          })}

          <div className="p-3.5 rounded-xl bg-[#0B1D3A] text-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">TOPLAM</span>
              <span className="text-[11px] text-slate-300">
                {activeSheet.dataSourceType === 'bank'
                  ? `${computed.totalRecords} giriş`
                  : `${computed.totalGames} oyun`}
              </span>
            </div>
            <div className="mt-1.5 text-lg font-extrabold text-emerald-300 tabular-nums">
              {formatTryExact(computed.totalNetAmount)}
            </div>
            {computed.totalListPrice > 0 && (
              <div className="text-[11px] text-slate-300 tabular-nums">
                Liste: {formatTry(computed.totalListPrice)} ({formatPct(computed.overallRatio)})
              </div>
            )}
            {isDecemberSheet && pendingStats && pendingStats.total > 0 && (
              <div className="mt-1 text-[11px] font-bold text-amber-300 tabular-nums">
                Gelecek Para: {formatTryExact(pendingStats.total)} ({pendingStats.pendingCount} bekliyor)
              </div>
            )}
          </div>
        </div>

        {activeSheet.bannerNote && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-2 text-[11.5px] text-slate-600">
            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>{activeSheet.bannerNote}</span>
          </div>
        )}
      </div>

      {/* Daily Channel Chart */}
      {dailyChartData.length > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-[#0B1D3A]" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {activeSheet.monthName} {activeSheet.year} Günlük Satış Grafiği
            </h3>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                key={activeSheet.id}
                data={dailyChartData}
                margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${Math.round(val / 1000)}B` : String(val)
                  }
                />
                <Tooltip
                  isAnimationActive={false}
                  offset={14}
                  wrapperStyle={{ pointerEvents: 'none', outline: 'none' }}
                  cursor={{ fill: 'rgba(11, 29, 58, 0.06)' }}
                  content={<ChartTooltip showTotal />}
                />
                <Bar
                  dataKey="Sahibinden"
                  stackId="a"
                  fill="#0B1D3A"
                  isAnimationActive={false}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="Dolap"
                  stackId="a"
                  fill="#A81B33"
                  isAnimationActive={false}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="Gardrops"
                  stackId="a"
                  fill="#C59B5F"
                  isAnimationActive={false}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Records Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Kanal</th>
                <th className="px-4 py-3">Gün</th>
                <th className="px-4 py-3">
                  {activeSheet.dataSourceType === 'bank' ? 'Ödeme Kaynağı' : 'Oyun / İşlem'}
                </th>
                <th className="px-4 py-3 text-right">
                  {activeSheet.dataSourceType === 'bank' ? 'Yöntem' : 'Liste Fiyatı'}
                </th>
                <th className="px-4 py-3 text-right">Cebime Giren (TL)</th>
                {isDecemberSheet && <th className="px-4 py-3 text-center">Ödeme Durumu</th>}
                <th className="px-4 py-3 text-right">Oran / Not</th>
                <th className="px-4 py-3 text-right">Sil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((rec) => {
                const isPending = rec.paymentStatus === 'pending';
                return (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <StatusBadge
                        label={rec.channel}
                        tone={
                          rec.channel === 'Dolap'
                            ? 'crimson'
                            : rec.channel === 'Gardrops'
                            ? 'amber'
                            : 'navy'
                        }
                      />
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">{rec.day}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-900">{rec.item}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {activeSheet.dataSourceType === 'bank'
                        ? rec.method || '—'
                        : rec.listPrice
                        ? formatTry(rec.listPrice)
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-emerald-700 tabular-nums">
                      {rec.netAmount !== null && rec.netAmount !== undefined
                        ? formatTryExact(rec.netAmount)
                        : '—'}
                    </td>
                    {isDecemberSheet && (
                      <td className="px-4 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleSalePaymentStatus(activeSheet.id, rec.id)}
                          title={
                            isPending
                              ? 'Ödeme geldiyse tıklayın'
                              : 'Bekliyor olarak işaretlemek için tıklayın'
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            isPending
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {isPending ? (
                            <>
                              <Clock className="w-3 h-3 shrink-0" />
                              <span className="tabular-nums">
                                {formatTryExact(rec.netAmount)} bekliyor
                              </span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              <span>Geldi</span>
                            </>
                          )}
                        </button>
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right text-slate-500">
                      {rec.ratio ? formatPct(rec.ratio) : rec.note || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const hasDeducted = Boolean(
                            rec.deductedItems && rec.deductedItems.length > 0
                          );
                          const stockLines = hasDeducted
                            ? `\n\nİade edilecek stok:\n${rec.deductedItems!
                                .map((d) => `• ${d.game} (+${d.qty} adet · ${d.location})`)
                                .join('\n')}`
                            : '';
                          const ok = window.confirm(
                            `"${rec.item}" satış kaydını iptal etmek / silmek istediğinize emin misiniz?${stockLines}\n\nBu işlem geri alınamaz.`
                          );
                          if (ok) onDeleteSaleRecord(activeSheet.id, rec.id, hasDeducted);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Kaydı sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Sale Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={`${activeSheet.monthName} ${activeSheet.year} — Yeni Satış Ekle`}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kanal</label>
              <select
                value={formChannel}
                onChange={(e) => setFormChannel(e.target.value as SalesChannel)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Dolap">Dolap</option>
                <option value="Gardrops">Gardrops</option>
                <option value="Sahibinden">Sahibinden</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Gün</label>
              <input
                type="text"
                required
                value={formDay}
                onChange={(e) => setFormDay(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-700">
                Oyunlar {totalModalGames > 1 ? `(${totalModalGames} adet)` : ''}
              </label>
              <button
                type="button"
                onClick={handleAddSaleRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1D3A]/10 hover:bg-[#0B1D3A]/15 text-[#0B1D3A] font-bold text-[11px] transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Oyun Ekle</span>
              </button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
              {saleRows.map((row, idx) => {
                const stock = stockByGame.get(row.game.trim());
                const inBothLocations = Boolean(stock && stock.Sakarya > 0 && stock.İzmir > 0);
                const selectedLoc: InventoryLocation = row.location || 'Sakarya';
                return (
                  <div key={row.id} className="space-y-1.5">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-8">
                        <input
                          type="text"
                          required={idx === 0}
                          list="inv-games-list"
                          value={row.game}
                          onChange={(e) => handleUpdateSaleRow(row.id, { game: e.target.value })}
                          placeholder={idx === 0 ? 'Örn: Catan (Replica)' : `Oyun ${idx + 1}`}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={row.qty}
                          onChange={(e) =>
                            handleUpdateSaleRow(row.id, {
                              qty: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                            })
                          }
                          aria-label="Adet"
                          title="Adet"
                          className="w-full px-2 py-2 rounded-xl border border-slate-300 text-center font-bold tabular-nums"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={saleRows.length <= 1}
                          onClick={() => handleRemoveSaleRow(row.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none"
                          title="Satırı kaldır"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {autoDeductInventory && inBothLocations && stock && (
                      <div className="flex items-center gap-1.5 pl-1">
                        <span className="text-[10.5px] font-bold text-slate-500">Lokasyon:</span>
                        {(['Sakarya', 'İzmir'] as InventoryLocation[]).map((loc) => {
                          const active = selectedLoc === loc;
                          const count = loc === 'Sakarya' ? stock.Sakarya : stock.İzmir;
                          return (
                            <button
                              key={loc}
                              type="button"
                              onClick={() => handleUpdateSaleRow(row.id, { location: loc })}
                              className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition-colors ${
                                active
                                  ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {loc} ({count} adet)
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <datalist id="inv-games-list">
              {inventoryGameNames.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {totalModalGames > 1 ? 'Toplam Satış / Liste Fiyatı (TL)' : 'Satış / Liste Fiyatı (TL)'}
              </label>
              <input
                type="number"
                value={formListPrice}
                onChange={(e) => setFormListPrice(e.target.value)}
                placeholder="Opsiyonel"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {totalModalGames > 1 ? 'Toplam Cebime Giren (TL)' : 'Cebime Giren (TL)'}
              </label>
              <input
                type="number"
                required
                step="0.01"
                value={formNetAmount}
                onChange={(e) => setFormNetAmount(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1">
            <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDeductInventory}
                onChange={(e) => setAutoDeductInventory(e.target.checked)}
                className="rounded border-slate-300 text-[#0B1D3A] focus:ring-[#0B1D3A]"
              />
              <span>Envanterde eşleşen oyunları stoktan düş</span>
            </label>
            {autoDeductInventory && (
              <p className="text-[11px] text-slate-500 pl-6">
                {matchedDeductItems.length > 0
                  ? `Düşülecek: ${matchedDeductItems
                      .map((d) => `${d.game} (-${d.qty}${d.location ? ` · ${d.location}` : ''})`)
                      .join(', ')}`
                  : 'Listeden oyun seçildiğinde adet kadar stoktan düşülür.'}
              </p>
            )}
          </div>
          {isDecemberSheet && (
            <div>
              <label className="block font-bold text-slate-700 mb-1.5">Ödeme Durumu</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormPaymentStatus('pending')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                    formPaymentStatus === 'pending'
                      ? 'bg-amber-50 border-amber-400 text-amber-900 ring-1 ring-amber-400'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Bekliyor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormPaymentStatus('received')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                    formPaymentStatus === 'received'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-800 ring-1 ring-emerald-400'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Geldi</span>
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Bekliyor seçiliyse tutar Kontrol Paneli ve Finans ekranındaki Gelecek Oyun Parası toplamına otomatik eklenir.
              </p>
            </div>
          )}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Not (Opsiyonel)</label>
            <input
              type="text"
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#A81B33] text-white font-bold hover:bg-[#8E162B]"
          >
            Satışı Kaydet
          </button>
        </form>
      </Modal>
    </div>
  );
};
