import React, { useMemo, useState } from 'react';
import {
  Rocket,
  TrendingUp,
  CheckCircle2,
  Clock,
  Package,
  BarChart3,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { InvoicesAndCostsState, MonthlySalesSheet } from '../types';
import { computeBatchRoi } from '../utils/calculations';
import { formatNumber, formatPct, formatTry, formatTryExact } from '../utils/format';
import { KpiCard } from '../components/common/KpiCard';
import { ChartTooltip } from '../components/common/ChartTooltip';

interface BatchRoiViewProps {
  invoicesAndCosts: InvoicesAndCostsState;
  monthlySales: MonthlySalesSheet[];
}

export const BatchRoiView: React.FC<BatchRoiViewProps> = ({
  invoicesAndCosts,
  monthlySales,
}) => {
  const batches = useMemo(
    () => computeBatchRoi(invoicesAndCosts, monthlySales),
    [invoicesAndCosts, monthlySales]
  );

  const [mode, setMode] = useState<'full' | 'first15'>('full');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'amorti' | 'kismi' | 'aktif'>('all');
  const [selectedInvoiceNo, setSelectedInvoiceNo] = useState<string>(
    () => batches[batches.length - 1]?.invoiceNo || ''
  );

  const categoryCounts = useMemo(() => {
    let amorti = 0;
    let kismi = 0;
    let aktif = 0;
    for (const b of batches) {
      if (b.category === 'amorti') amorti++;
      else if (b.category === 'kismi') kismi++;
      else aktif++;
    }
    return { all: batches.length, amorti, kismi, aktif };
  }, [batches]);

  const visibleBatches = useMemo(() => {
    const filtered =
      categoryFilter === 'all'
        ? batches
        : batches.filter((b) => b.category === categoryFilter);
    return sortOrder === 'asc' ? filtered : [...filtered].reverse();
  }, [batches, categoryFilter, sortOrder]);

  const selected = useMemo(
    () => batches.find((b) => b.invoiceNo === selectedInvoiceNo) || batches[batches.length - 1],
    [batches, selectedInvoiceNo]
  );

  const totals = useMemo(() => {
    const totalCost = batches.reduce((s, b) => s + b.totalCostTry, 0);
    const totalRev = batches.reduce((s, b) => s + b.salesRevenue, 0);
    const totalQty = batches.reduce((s, b) => s + b.totalQty, 0);
    const paidBackCount = batches.filter((b) => b.recoveredRatio >= 1).length;
    const paidBackDaysList = batches
      .map((b) => b.paybackDays)
      .filter((d): d is number => d !== null);
    const avgPaybackDays =
      paidBackDaysList.length > 0
        ? Math.round(paidBackDaysList.reduce((a, b) => a + b, 0) / paidBackDaysList.length)
        : null;
    return {
      totalCost,
      totalRev,
      totalQty,
      overallRatio: totalCost > 0 ? totalRev / totalCost : 0,
      paidBackCount,
      avgPaybackDays,
    };
  }, [batches]);

  return (
    <div className="space-y-6">
      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Toplam Sefer Yatırımı"
          value={formatTryExact(totals.totalCost)}
          subtitle={`${batches.length} sefer · ${totals.totalQty} oyun`}
          icon={Package}
          accent="navy"
        />
        <KpiCard
          title="Sefer Dönemi Satışları"
          value={formatTryExact(totals.totalRev)}
          subtitle="Alış sonrası net tahsilatlar"
          icon={TrendingUp}
          accent="emerald"
        />
        <KpiCard
          title="Genel Geri Dönüş Oranı"
          value={formatPct(totals.overallRatio, 1)}
          subtitle={`Net fark: ${totals.totalRev >= totals.totalCost ? '+' : ''}${formatTryExact(
            totals.totalRev - totals.totalCost
          )}`}
          icon={BarChart3}
          accent="crimson"
        />
        <KpiCard
          title="Amorti Edilen Sefer"
          value={`${totals.paidBackCount} / ${batches.length} Sefer`}
          subtitle={
            totals.avgPaybackDays !== null
              ? `Ort. amortisman: ${totals.avgPaybackDays} gün`
              : 'Henüz amorti edilen yok'
          }
          icon={Rocket}
          accent="amber"
        />
      </div>

      {/* Mode Switcher, Sort & Category Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Satın Alma Seferleri: Yatırım Durumu ({batches.length} Sefer)
            </h2>
            <p className="text-xs text-slate-500">
              Her fatura seferinin mal bedeli + yol/ek masrafı ve sonrasındaki satış geri dönüşü.
              Detay grafik için karta tıklayın.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSortOrder('asc')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  sortOrder === 'asc'
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1 → {batches.length} (Kronolojik)
              </button>
              <button
                type="button"
                onClick={() => setSortOrder('desc')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  sortOrder === 'desc'
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {batches.length} → 1 (Yeniden Eskiye)
              </button>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('full')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  mode === 'full'
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sefer Dönemi Toplamı
              </button>
              <button
                type="button"
                onClick={() => setMode('first15')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  mode === 'first15'
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                İlk 15 Gün Hızı
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Kategori:
          </span>
          {(
            [
              { id: 'all', label: `Tümü (${categoryCounts.all})` },
              { id: 'amorti', label: `Amorti Edilen (${categoryCounts.amorti})` },
              { id: 'kismi', label: `Kısmi Geri Dönüş (${categoryCounts.kismi})` },
              { id: 'aktif', label: `Aktif Sefer (${categoryCounts.aktif})` },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-colors border ${
                categoryFilter === cat.id
                  ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Iconic Navy ROI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleBatches.map((b) => {
          const isSelected = selected?.invoiceNo === b.invoiceNo;
          const badgeLabel = mode === 'full' ? b.periodLabel : b.firstWindowLabel;
          const rev = mode === 'full' ? b.salesRevenue : b.firstWindowRevenue;
          const ratio = mode === 'full' ? b.recoveredRatio : b.firstWindowRatio;
          const remaining = mode === 'full' ? b.remaining : b.firstWindowRemaining;
          const surplus = rev - b.totalCostTry;

          return (
            <div
              key={b.invoiceNo}
              onClick={() => setSelectedInvoiceNo(b.invoiceNo)}
              className={`bg-gradient-to-br from-[#0B1D3A] via-[#0F254A] to-[#132E59] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between gap-4 cursor-pointer transition-all border ${
                isSelected
                  ? 'border-amber-400 ring-2 ring-amber-400/40 shadow-xl'
                  : 'border-white/10 hover:border-white/30'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-block px-2.5 py-1 rounded-md bg-white/15 border border-white/25 text-white text-[10.5px] font-extrabold uppercase tracking-wider">
                      {b.tripOrdinalTr} · {b.tripNameTr}
                    </span>
                    <span className="inline-block px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-[10.5px] font-bold uppercase tracking-wider">
                      {badgeLabel}
                    </span>
                  </div>
                  {b.paybackDays !== null ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      {b.paybackDays} Günde Amorti Edildi
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[10.5px] font-bold">
                      <Clock className="w-3 h-3" />
                      {b.isOpen ? 'Devam Ediyor' : 'Kısmi Geri Dönüş'}
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-base sm:text-lg font-extrabold">
                  {b.partyTitle}: Yatırım Durumu
                </h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  {b.invoiceNo} · {b.totalQty} adet ({b.gameCount} çeşit oyun) ·{' '}
                  {formatNumber(b.totalGel)} ₾ (Kur: {b.exchangeRate.toFixed(2)})
                </p>
                {b.tripNote && (
                  <p className="mt-1.5 text-[11px] text-slate-300/90 line-clamp-2 leading-relaxed">
                    {b.tripNote}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-300">Yatırımın geri dönen kısmı</span>
                    <span
                      className={`font-extrabold tabular-nums ${
                        ratio >= 1 ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {formatPct(ratio, 2)}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        ratio >= 1 ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${Math.min(100, ratio * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 pt-2 border-t border-white/15 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-300">Toplam maliyet (mal + ek masraf)</span>
                    <span className="font-bold tabular-nums">{formatTryExact(b.totalCostTry)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">
                      {mode === 'full' ? 'Dönem satış geliri' : 'İlk 15 gün satış geliri'}
                    </span>
                    <span className="font-bold tabular-nums text-emerald-300">
                      {formatTryExact(rev)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">
                      {remaining > 0 ? 'Kalan (henüz çıkmayan yatırım)' : 'Maliyet üstü net artı'}
                    </span>
                    <span
                      className={`font-extrabold tabular-nums ${
                        remaining > 0 ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {remaining > 0
                        ? formatTryExact(remaining)
                        : `+${formatTryExact(surplus)}`}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                  <span>
                    {mode === 'full'
                      ? `İlk 15 gün: ${formatPct(b.firstWindowRatio, 1)} (${formatTry(
                          b.firstWindowRevenue
                        )})`
                      : `Tam dönem: ${formatPct(b.recoveredRatio, 1)} (${formatTry(
                          b.salesRevenue
                        )})`}
                  </span>
                  <span className="font-bold text-amber-300">
                    {isSelected ? '✓ Detay Açık' : 'Detay & Grafik →'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Batch Break-Even Chart & Games Table */}
      {selected && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {selected.partyTitle} ({selected.invoiceNo}) — Kümülatif Geri Dönüş Eğrisi
                </h3>
                <p className="text-xs text-slate-500">
                  Dönem: {selected.periodLabel} · Kesikli kırmızı çizgi başabaş maliyet (
                  {formatTryExact(selected.totalCostTry)})
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-[#0B1D3A]/10 text-[#0B1D3A]">
                  Sahibinden: {formatTryExact(selected.byChannel.Sahibinden)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#A81B33]/10 text-[#A81B33]">
                  Dolap: {formatTryExact(selected.byChannel.Dolap)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">
                  Gardrops: {formatTryExact(selected.byChannel.Gardrops)}
                </span>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  key={selected.invoiceNo}
                  data={selected.cumulativeSeries}
                  margin={{ top: 14, right: 20, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="batchRoiGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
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
                    cursor={{ stroke: '#0B1D3A', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                    content={<ChartTooltip />}
                  />
                  <ReferenceLine
                    y={Math.round(selected.totalCostTry)}
                    stroke="#A81B33"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                    label={{
                      value: `Maliyet: ${formatTry(selected.totalCostTry)}`,
                      position: 'insideTopRight',
                      fill: '#A81B33',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    name="Kümülatif Tahsilat"
                    stroke="#059669"
                    fill="url(#batchRoiGrad)"
                    fillOpacity={1}
                    strokeWidth={2.5}
                    isAnimationActive={false}
                    dot={{ r: 3, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                    activeDot={{ r: 6, fill: '#0B1D3A', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 border-b border-slate-200 space-y-1.5">
              <h3 className="text-sm font-extrabold text-slate-900">
                {selected.tripOrdinalTr} — Alınan Oyunlar ({selected.totalQty} Adet)
              </h3>
              <p className="text-[11px] text-slate-500">
                Mal bedeli: {formatTryExact(selected.goodsCostTry)} + Ek masraf:{' '}
                {formatTryExact(selected.extraExpense)}
              </p>
              {selected.tripNote && (
                <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                  {selected.tripNote}
                </p>
              )}
            </div>
            <div className="overflow-y-auto max-h-[290px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10.5px] border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Oyun</th>
                    <th className="px-2 py-2 text-center">Ad.</th>
                    <th className="px-3 py-2 text-right">Toplam</th>
                    <th className="px-3 py-2 text-right">Birim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.lines.map((l) => (
                    <tr key={l.game} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-bold text-slate-900">{l.game}</td>
                      <td className="px-2 py-2 text-center tabular-nums">{l.qty}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatTryExact(l.totalCostTry)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {formatTryExact(l.unitCostTry)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Note */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-600">
        <Info className="w-4 h-4 text-[#0B1D3A] shrink-0 mt-0.5" />
        <span>
          Hesaplama yöntemi: Her seferin yatırım maliyeti (fatura GEL × kur + sefer ek masrafı),
          alış tarihinden bir sonraki satın alma seferine kadar olan dönemdeki (son sefer için
          günümüze kadar) net satış tahsilatlarıyla karşılaştırılır. <strong>İlk 15 Gün Hızı</strong>{' '}
          modunda her seferin alış sonrası ilk 15 günlük nakit dönüş hızı kıyaslanır.
        </span>
      </div>
    </div>
  );
};
