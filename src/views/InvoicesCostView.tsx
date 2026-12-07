import React, { useDeferredValue, useMemo, useState } from 'react';
import { Receipt, Search, Info } from 'lucide-react';
import { InvoicesAndCostsState } from '../types';
import { computeInvoicesAndCosts } from '../utils/calculations';
import { formatNumber, formatTryExact, normalizeTrLower } from '../utils/format';
import { StatusBadge } from '../components/common/StatusBadge';

interface InvoicesCostViewProps {
  invoicesAndCosts: InvoicesAndCostsState;
  onUpdateInvoicesAndCosts: (next: InvoicesAndCostsState) => Promise<void>;
}

export const InvoicesCostView: React.FC<InvoicesCostViewProps> = ({
  invoicesAndCosts,
  onUpdateInvoicesAndCosts,
}) => {
  const [subTab, setSubTab] = useState<'avg' | 'lines'>('avg');
  const [invoiceFilter, setInvoiceFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const computed = useMemo(
    () => computeInvoicesAndCosts(invoicesAndCosts),
    [invoicesAndCosts]
  );

  const updateInvoiceField = (
    invoiceNo: string,
    field: 'exchangeRate' | 'extraExpense',
    val: number
  ) => {
    onUpdateInvoicesAndCosts({
      ...invoicesAndCosts,
      invoices: invoicesAndCosts.invoices.map((inv) =>
        inv.invoiceNo === invoiceNo ? { ...inv, [field]: Math.max(0, val) } : inv
      ),
    });
  };

  const updateManualCost = (id: string, unitCost: number) => {
    onUpdateInvoicesAndCosts({
      ...invoicesAndCosts,
      manualGameCosts: invoicesAndCosts.manualGameCosts.map((m) =>
        m.id === id ? { ...m, unitCost: Math.max(0, unitCost) } : m
      ),
    });
  };

  const filteredAvg = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    return computed.gameAvgCosts.filter(
      (g) => !q || normalizeTrLower(g.game).includes(q)
    );
  }, [computed.gameAvgCosts, deferredSearch]);

  const filteredLines = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    return computed.invoiceLines.filter((l) => {
      if (invoiceFilter !== 'all' && l.invoiceNo !== invoiceFilter) return false;
      if (q && !normalizeTrLower(`${l.game} ${l.invoiceNo}`).includes(q)) return false;
      return true;
    });
  }, [computed.invoiceLines, invoiceFilter, deferredSearch]);

  return (
    <div className="space-y-6">
      {/* Seferler (Fatura) Kur ve Ek Masraf */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B1D3A]/10 text-[#0B1D3A] flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Board Games Corner Faturaları (GEL → TL)
              </h2>
              <p className="text-xs text-slate-500">
                Sarı kur veya ek masraf hücrelerini değiştirdiğinizde tüm oyun maliyetleri anında
                yeniden hesaplanır
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Sefer</th>
                <th className="px-4 py-3">Fatura No</th>
                <th className="px-4 py-3">Tarih</th>
                <th className="px-4 py-3 text-right">Tutar (GEL)</th>
                <th className="px-4 py-3 text-right">Kur (TL/GEL)</th>
                <th className="px-4 py-3 text-right">Mal Bedeli (TL)</th>
                <th className="px-4 py-3 text-right">Ek Masraf (TL)</th>
                <th className="px-4 py-3 text-right">Toplam Maliyet</th>
                <th className="px-4 py-3 text-center">Adet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {computed.invoiceHeaders.map((inv) => (
                <tr key={inv.invoiceNo} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#0B1D3A]/10 text-[#0B1D3A] font-extrabold text-[11px] whitespace-nowrap">
                      {inv.tripOrdinalTr}
                    </span>
                    <div className="text-[10.5px] text-slate-500 mt-0.5 whitespace-nowrap">
                      {inv.tripNameTr}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-extrabold text-[#0B1D3A]">{inv.invoiceNo}</div>
                    {inv.note && (
                      <div className="text-[10.5px] text-slate-500 max-w-[260px] truncate" title={inv.note}>
                        {inv.note}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-700">{inv.date}</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                    {formatNumber(inv.totalGel)} ₾
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      step="0.0001"
                      value={inv.exchangeRate}
                      onChange={(e) =>
                        updateInvoiceField(inv.invoiceNo, 'exchangeRate', Number(e.target.value))
                      }
                      className="manual-cell w-24 px-2 py-1 rounded-lg border text-right font-mono font-bold tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatTryExact(inv.goodsCostTry)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <input
                      type="number"
                      value={inv.extraExpense}
                      onChange={(e) =>
                        updateInvoiceField(inv.invoiceNo, 'extraExpense', Number(e.target.value))
                      }
                      className="manual-cell w-24 px-2 py-1 rounded-lg border text-right font-bold tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right font-extrabold text-[#0B1D3A] tabular-nums">
                    {formatTryExact(inv.totalCostTry)}
                  </td>
                  <td className="px-4 py-2.5 text-center font-bold tabular-nums">{inv.totalQty}</td>
                </tr>
              ))}
              <tr className="bg-[#0B1D3A]/5 font-extrabold text-slate-900">
                <td className="px-4 py-3" colSpan={3}>
                  TOPLAM
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatNumber(computed.totals.totalGel)} ₾
                </td>
                <td />
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatTryExact(computed.totals.goodsCostTry)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatTryExact(computed.totals.extraExpenseTry)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatTryExact(computed.totals.totalCostTry)}
                </td>
                <td className="px-4 py-3 text-center tabular-nums">{computed.totals.totalQty}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Sub-tabs: Oyun Başı Ortalama Maliyet vs Fatura Satırları */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab('avg')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                subTab === 'avg' ? 'bg-white text-[#0B1D3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Oyun Başı Ortalama Maliyet ({computed.gameAvgCosts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('lines')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                subTab === 'lines' ? 'bg-white text-[#0B1D3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              Fatura Satırları ({computed.invoiceLines.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'lines' && (
              <select
                value={invoiceFilter}
                onChange={(e) => setInvoiceFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
              >
                <option value="all">Tüm Faturalar</option>
                {computed.invoiceHeaders.map((i) => (
                  <option key={i.invoiceNo} value={i.invoiceNo}>
                    {i.tripOrdinalTr} — {i.invoiceNo} ({i.date})
                  </option>
                ))}
              </select>
            )}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Oyun ara..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px]">
          {subTab === 'avg' ? (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-3">Oyun</th>
                  <th className="px-4 py-3 text-center">Alınan Adet</th>
                  <th className="px-4 py-3 text-right">Toplam Maliyet (TL)</th>
                  <th className="px-4 py-3 text-right">Ort. Birim Maliyet (TL)</th>
                  <th className="px-4 py-3">Kaynak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAvg.map((row) => {
                  const manual = invoicesAndCosts.manualGameCosts.find(
                    (m) => m.game === row.game
                  );
                  return (
                    <tr key={row.game} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-bold text-slate-900">{row.game}</td>
                      <td className="px-4 py-2.5 text-center tabular-nums">
                        {row.totalQty || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {row.totalCostTry ? formatTryExact(row.totalCostTry) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-[#0B1D3A] tabular-nums">
                        {manual ? (
                          <input
                            type="number"
                            value={manual.unitCost}
                            onChange={(e) =>
                              updateManualCost(manual.id, Number(e.target.value) || 0)
                            }
                            className="manual-cell w-24 px-2 py-1 rounded-lg border text-right font-bold tabular-nums"
                          />
                        ) : (
                          formatTryExact(row.avgUnitCostTry)
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge
                          label={row.note || row.source}
                          tone={manual ? 'amber' : 'navy'}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-3 py-2.5">Fatura No</th>
                  <th className="px-3 py-2.5">Oyun</th>
                  <th className="px-3 py-2.5 text-center">Adet</th>
                  <th className="px-3 py-2.5 text-right">Birim (GEL)</th>
                  <th className="px-3 py-2.5 text-right">Toplam (GEL)</th>
                  <th className="px-3 py-2.5 text-right">Mal Bedeli (TL)</th>
                  <th className="px-3 py-2.5 text-right">Ek Masraf Payı</th>
                  <th className="px-3 py-2.5 text-right">Toplam Maliyet</th>
                  <th className="px-3 py-2.5 text-right">Birim Maliyet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLines.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-bold text-[#0B1D3A]">{l.invoiceNo}</td>
                    <td className="px-3 py-2 font-bold text-slate-900">{l.game}</td>
                    <td className="px-3 py-2 text-center tabular-nums">{l.qty}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.unitGel}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.totalGel}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatTryExact(l.goodsCostTry)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatTryExact(l.extraShareTry)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums">
                      {formatTryExact(l.totalCostTry)}
                    </td>
                    <td className="px-3 py-2 text-right font-extrabold text-emerald-700 tabular-nums">
                      {formatTryExact(l.unitCostTry)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-start gap-2 text-[11px] text-slate-500">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
          <span>
            Her fatura bir alım seferidir ve ek masraf seferdeki oyunlara GEL değeri oranında
            paylaştırılır.
          </span>
        </div>
      </div>
    </div>
  );
};
