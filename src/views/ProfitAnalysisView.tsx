import React, { useDeferredValue, useMemo, useState } from 'react';
import { Calculator, TrendingUp, Info, Search, Plus, Trash2 } from 'lucide-react';
import { NavRoute, ProfitAnalysisState, SaleCostRow, SalesChannel } from '../types';
import { formatPct, formatTry, formatTryExact, normalizeTrLower } from '../utils/format';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';

interface ProfitAnalysisViewProps {
  profitAnalysis: ProfitAnalysisState;
  onUpdateProfitAnalysis: (next: ProfitAnalysisState) => Promise<void>;
  onNavigate?: (route: NavRoute) => void;
}

export const ProfitAnalysisView: React.FC<ProfitAnalysisViewProps> = ({
  profitAnalysis,
  onUpdateProfitAnalysis,
  onNavigate,
}) => {
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | SalesChannel>('all');
  const [onlyLoss, setOnlyLoss] = useState(false);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [addOpen, setAddOpen] = useState(false);
  const [fMonth, setFMonth] = useState('Ekim');
  const [fChannel, setFChannel] = useState<SalesChannel>('Dolap');
  const [fDay, setFDay] = useState('1');
  const [fItem, setFItem] = useState('');
  const [fQty, setFQty] = useState('1');
  const [fNet, setFNet] = useState('');
  const [fCost, setFCost] = useState('');
  const [fNote, setFNote] = useState('');

  const monthlySummary = useMemo(() => {
    const months = ['Ağustos', 'Eylül', 'Ekim'];
    const rows = months.map((m) => {
      const items = profitAnalysis.saleCostRows.filter((r) => r.month === m);
      const revenue = items.reduce((s, r) => s + r.netAmount, 0);
      const qty = items.reduce((s, r) => s + r.qty, 0);
      const cost = items.reduce((s, r) => s + r.cost, 0);
      const profit = items.reduce((s, r) => s + r.profit, 0);
      return {
        month: m,
        revenue,
        qty,
        cost,
        profit,
        margin: revenue > 0 ? profit / revenue : 0,
        markup: cost > 0 ? profit / cost : 0,
      };
    });

    const total = rows.reduce(
      (acc, r) => ({
        revenue: acc.revenue + r.revenue,
        qty: acc.qty + r.qty,
        cost: acc.cost + r.cost,
        profit: acc.profit + r.profit,
      }),
      { revenue: 0, qty: 0, cost: 0, profit: 0 }
    );

    const oct15to31Items = profitAnalysis.saleCostRows.filter(
      (r) => r.month === 'Ekim' && r.day >= 15
    );
    const oct15Revenue = oct15to31Items.reduce((s, r) => s + r.netAmount, 0);
    const oct15Qty = oct15to31Items.reduce((s, r) => s + r.qty, 0);
    const oct15Cost = oct15to31Items.reduce((s, r) => s + r.cost, 0);
    const oct15Profit = oct15to31Items.reduce((s, r) => s + r.profit, 0);

    return {
      rows,
      total: {
        ...total,
        margin: total.revenue > 0 ? total.profit / total.revenue : 0,
        markup: total.cost > 0 ? total.profit / total.cost : 0,
      },
      oct15: {
        revenue: oct15Revenue,
        qty: oct15Qty,
        cost: oct15Cost,
        profit: oct15Profit,
        margin: oct15Revenue > 0 ? oct15Profit / oct15Revenue : 0,
        markup: oct15Cost > 0 ? oct15Profit / oct15Cost : 0,
      },
    };
  }, [profitAnalysis.saleCostRows]);

  const filteredRows = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    return profitAnalysis.saleCostRows.filter((r) => {
      if (monthFilter !== 'all' && r.month !== monthFilter) return false;
      if (channelFilter !== 'all' && r.channel !== channelFilter) return false;
      if (onlyLoss && r.profit >= 0) return false;
      if (q && !normalizeTrLower(`${r.item} ${r.note}`).includes(q)) return false;
      return true;
    });
  }, [profitAnalysis.saleCostRows, monthFilter, channelFilter, onlyLoss, deferredSearch]);

  const handleAddRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fItem.trim()) return;
    const netAmount = Number(fNet) || 0;
    const cost = Number(fCost) || 0;
    const created: SaleCostRow = {
      id: `sc-${Date.now()}`,
      month: fMonth,
      channel: fChannel,
      day: Number(fDay) || 1,
      item: fItem.trim(),
      qty: Number(fQty) || 1,
      netAmount,
      cost,
      profit: netAmount - cost,
      note: fNote.trim(),
    };
    await onUpdateProfitAnalysis({
      ...profitAnalysis,
      saleCostRows: [created, ...profitAnalysis.saleCostRows],
    });
    setFItem('');
    setFNet('');
    setFCost('');
    setFNote('');
    setAddOpen(false);
  };

  const handleDeleteRow = async (id: string) => {
    await onUpdateProfitAnalysis({
      ...profitAnalysis,
      saleCostRows: profitAnalysis.saleCostRows.filter((r) => r.id !== id),
    });
  };

  const roi = profitAnalysis.oct14BatchRoi;

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Ağu–Eki Satış Geliri"
          value={formatTry(monthlySummary.total.revenue)}
          subtitle={`${monthlySummary.total.qty} oyun satıldı`}
          icon={TrendingUp}
          accent="navy"
        />
        <KpiCard
          title="Satılan Ürün Maliyeti"
          value={formatTryExact(monthlySummary.total.cost)}
          subtitle="GEL kuru + ek masraf payı dahil"
          icon={Calculator}
          accent="amber"
        />
        <KpiCard
          title="Toplam Net Kâr"
          value={formatTryExact(monthlySummary.total.profit)}
          subtitle={`Kâr marjı: ${formatPct(monthlySummary.total.margin)}`}
          icon={TrendingUp}
          accent="emerald"
        />
        <KpiCard
          title="Maliyete Göre Kâr"
          value={formatPct(monthlySummary.total.markup)}
          subtitle="Ağustos–Ekim ortalama"
          icon={Calculator}
          accent="crimson"
        />
      </div>

      {/* Aylık Kar + 14 Ekim ROI */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-extrabold text-slate-900">
              Aylık Kâr Hesabı (Ağustos – Ekim 2026)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Dönem</th>
                  <th className="px-4 py-3 text-right">Satış Geliri</th>
                  <th className="px-4 py-3 text-center">Adet</th>
                  <th className="px-4 py-3 text-right">Maliyet</th>
                  <th className="px-4 py-3 text-right">Net Kâr</th>
                  <th className="px-4 py-3 text-right">Marj</th>
                  <th className="px-4 py-3 text-right">Maliyete Göre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlySummary.rows.map((r) => (
                  <tr key={r.month} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-bold text-slate-900">{r.month}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatTry(r.revenue)}</td>
                    <td className="px-4 py-2.5 text-center tabular-nums">{r.qty}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {formatTryExact(r.cost)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-emerald-700 tabular-nums">
                      {formatTryExact(r.profit)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatPct(r.margin)}</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#0B1D3A]">
                      {formatPct(r.markup)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#0B1D3A]/5 font-extrabold text-slate-900">
                  <td className="px-4 py-3">TOPLAM (Ağu–Eki)</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatTry(monthlySummary.total.revenue)}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums">{monthlySummary.total.qty}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatTryExact(monthlySummary.total.cost)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                    {formatTryExact(monthlySummary.total.profit)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatPct(monthlySummary.total.margin)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatPct(monthlySummary.total.markup)}
                  </td>
                </tr>
                <tr className="bg-amber-50/70 font-semibold text-slate-800">
                  <td className="px-4 py-2.5">15–31 Ekim (İlk 15 gün)</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatTry(monthlySummary.oct15.revenue)}
                  </td>
                  <td className="px-4 py-2.5 text-center tabular-nums">{monthlySummary.oct15.qty}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatTryExact(monthlySummary.oct15.cost)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-emerald-700">
                    {formatTryExact(monthlySummary.oct15.profit)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatPct(monthlySummary.oct15.margin)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatPct(monthlySummary.oct15.markup)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 14 Ekim Partisi Yatırım Durumu */}
        <div className="bg-gradient-to-br from-[#0B1D3A] to-[#132E59] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-[10.5px] font-bold uppercase tracking-wider">
              {roi.periodLabel}
            </span>
            <h3 className="mt-2.5 text-base font-extrabold">{roi.title}</h3>
            <p className="mt-1 text-xs text-slate-300">
              Alış sonrası ilk 15 günde yatırımın geri dönüş oranı
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Geri Dönen Kısım</span>
                <span className="font-extrabold text-emerald-300">
                  {formatPct(roi.recoveredRatio, 2)}
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full"
                  style={{ width: `${Math.min(100, roi.recoveredRatio * 100)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2 border-t border-white/15 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Toplam Maliyet (mal + ek)</span>
                <span className="font-bold tabular-nums">{formatTryExact(roi.totalCost)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">15–31 Ekim Satış Geliri</span>
                <span className="font-bold tabular-nums text-emerald-300">
                  {formatTry(roi.salesRevenue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Kalan (Henüz Çıkmayan)</span>
                <span className="font-extrabold tabular-nums text-amber-300">
                  {formatTryExact(roi.remaining)}
                </span>
              </div>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('batch-roi')}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-amber-300 transition-colors"
              >
                Tüm Seferleri Gör (4 Sefer) →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Satış Bazında Maliyet ve Kar Tablosu */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Satış Bazında Maliyet ve Kâr ({filteredRows.length} kayıt)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Oyun veya not ara..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300"
              />
            </div>
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
            >
              <option value="all">Tüm Aylar</option>
              <option value="Ağustos">Ağustos</option>
              <option value="Eylül">Eylül</option>
              <option value="Ekim">Ekim</option>
            </select>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'all' | SalesChannel)}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
            >
              <option value="all">Tüm Kanallar</option>
              <option value="Dolap">Dolap</option>
              <option value="Gardrops">Gardrops</option>
              <option value="Sahibinden">Sahibinden</option>
            </select>
            <button
              type="button"
              onClick={() => setOnlyLoss((x) => !x)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                onlyLoss
                  ? 'bg-[#A81B33] text-white border-[#A81B33]'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              Sadece Zarar
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0B1D3A] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> Satır Ekle
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px]">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-3 py-2.5">Ay</th>
                <th className="px-3 py-2.5">Kanal</th>
                <th className="px-3 py-2.5">Gün</th>
                <th className="px-3 py-2.5">Oyun / İşlem</th>
                <th className="px-3 py-2.5 text-center">Adet</th>
                <th className="px-3 py-2.5 text-right">Cebime Giren</th>
                <th className="px-3 py-2.5 text-right">Maliyet</th>
                <th className="px-3 py-2.5 text-right">Kâr</th>
                <th className="px-3 py-2.5">Not</th>
                <th className="px-3 py-2.5 text-right">Sil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold text-slate-700">{r.month}</td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      label={r.channel}
                      tone={
                        r.channel === 'Dolap'
                          ? 'crimson'
                          : r.channel === 'Gardrops'
                          ? 'amber'
                          : 'navy'
                      }
                    />
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600">{r.day}</td>
                  <td className="px-3 py-2 font-bold text-slate-900">{r.item}</td>
                  <td className="px-3 py-2 text-center tabular-nums">{r.qty}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatTry(r.netAmount)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                    {formatTryExact(r.cost)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-extrabold tabular-nums ${
                      r.profit >= 0 ? 'text-emerald-700' : 'text-[#A81B33]'
                    }`}
                  >
                    {formatTryExact(r.profit)}
                  </td>
                  <td className="px-3 py-2 text-[11px] text-slate-500">{r.note || '—'}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(r.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {profitAnalysis.notes.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
            <Info className="w-4 h-4 text-[#0B1D3A]" />
            <span>Notlar ve Varsayımlar</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
            {profitAnalysis.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Satış Maliyet Satırı Ekle">
        <form onSubmit={handleAddRow} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Ay</label>
              <input
                type="text"
                required
                value={fMonth}
                onChange={(e) => setFMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kanal</label>
              <select
                value={fChannel}
                onChange={(e) => setFChannel(e.target.value as SalesChannel)}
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
                type="number"
                required
                value={fDay}
                onChange={(e) => setFDay(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Oyun / İşlem</label>
            <input
              type="text"
              required
              value={fItem}
              onChange={(e) => setFItem(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Adet</label>
              <input
                type="number"
                required
                value={fQty}
                onChange={(e) => setFQty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Cebime Giren</label>
              <input
                type="number"
                required
                value={fNet}
                onChange={(e) => setFNet(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Maliyet</label>
              <input
                type="number"
                required
                step="0.01"
                value={fCost}
                onChange={(e) => setFCost(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Not</label>
            <input
              type="text"
              value={fNote}
              onChange={(e) => setFNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0B1D3A] text-white font-bold"
          >
            Kaydet
          </button>
        </form>
      </Modal>
    </div>
  );
};
