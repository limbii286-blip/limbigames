import React, { useMemo, useState } from 'react';
import { Calculator, Percent, Plus, RotateCcw, Trash2, TrendingUp } from 'lucide-react';
import { InventoryItem, InvoicesAndCostsState, SalesChannel } from '../../types';
import {
  buildLimbigamesGameCosts,
  calculateMultiGameProfit,
  MultiGameProfitResult,
} from '../../utils/limbigamesProfit';
import { formatTryExact } from '../../utils/format';

interface ProfitCalculatorCardProps {
  inventory: InventoryItem[];
  invoicesAndCosts: InvoicesAndCostsState;
}

interface GameRow {
  id: string;
  game: string;
  qty: number;
}

const PLATFORMS: Array<{ id: SalesChannel; label: string }> = [
  { id: 'Dolap', label: 'Dolap' },
  { id: 'Gardrops', label: 'Gardrops' },
  { id: 'Sahibinden', label: 'Sahibinden' },
];

export const ProfitCalculatorCard: React.FC<ProfitCalculatorCardProps> = ({
  inventory,
  invoicesAndCosts,
}) => {
  const gameOptions = useMemo(
    () => buildLimbigamesGameCosts(invoicesAndCosts, inventory),
    [invoicesAndCosts, inventory]
  );

  const gameOptionMap = useMemo(() => {
    const map = new Map<string, (typeof gameOptions)[number]>();
    for (const g of gameOptions) {
      map.set(g.game, g);
    }
    return map;
  }, [gameOptions]);

  const [platform, setPlatform] = useState<SalesChannel>('Dolap');
  const [rows, setRows] = useState<GameRow[]>(() => [
    { id: 'row-1', game: gameOptions[0]?.game || '', qty: 1 },
  ]);
  const [salePriceInput, setSalePriceInput] = useState<string>('');
  const [dolapCommissionInput, setDolapCommissionInput] = useState<string>('15');
  const [result, setResult] = useState<MultiGameProfitResult | null>(null);

  const resolvedRows = useMemo(
    () =>
      rows.map((r) => {
        const matchedOpt =
          (r.game && gameOptionMap.get(r.game)) || gameOptions[0];
        const matchedGame = matchedOpt?.game || '';
        const unitCost = matchedOpt?.pureUnitCostTry ?? 0;
        const qty = Math.max(1, Math.floor(Number(r.qty) || 1));
        return {
          ...r,
          game: matchedGame,
          qty,
          unitCost,
          lineCost: unitCost * qty,
          sourceLabel: matchedOpt?.sourceLabel || '',
        };
      }),
    [rows, gameOptionMap, gameOptions]
  );

  const totalPreviewCost = useMemo(
    () => resolvedRows.reduce((s, r) => s + r.lineCost, 0),
    [resolvedRows]
  );
  const totalPreviewQty = useMemo(
    () => resolvedRows.reduce((s, r) => s + r.qty, 0),
    [resolvedRows]
  );

  const handleAddRow = () => {
    const used = new Set(resolvedRows.map((r) => r.game));
    const nextOption = gameOptions.find((g) => !used.has(g.game)) || gameOptions[0];
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length + 1}`,
        game: nextOption?.game || '',
        qty: 1,
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleUpdateRow = (id: string, patch: Partial<Pick<GameRow, 'game' | 'qty'>>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleReset = () => {
    setRows([{ id: 'row-1', game: gameOptions[0]?.game || '', qty: 1 }]);
    setSalePriceInput('');
    setResult(null);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    const salePrice = Number(salePriceInput);
    if (resolvedRows.length === 0 || !salePrice || salePrice <= 0) return;

    const dolapPct =
      platform === 'Dolap' && dolapCommissionInput.trim() !== ''
        ? Number(dolapCommissionInput)
        : 15;

    const calc = calculateMultiGameProfit({
      platform,
      salePrice,
      items: resolvedRows.map((r) => ({
        game: r.game,
        qty: r.qty,
        unitCost: r.unitCost,
      })),
      dolapCommissionPct: dolapPct,
    });
    setResult(calc);
  };

  const marginFormatted = result
    ? `%${result.profitMarginPct.toFixed(2).replace('.', ',')}`
    : '—';

  const isMulti = resolvedRows.length > 1 || totalPreviewQty > 1;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0B1D3A] text-white flex items-center justify-center shadow-sm">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              Kâr Hesaplayıcı
            </h3>
            <p className="text-xs text-slate-500">
              Tek veya birden fazla oyun seçip toplam satış fiyatıyla net kârı ve kâr oranını
              hesaplayın.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0B1D3A]/10 hover:bg-[#0B1D3A]/15 text-[#0B1D3A] text-xs font-bold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Oyun Ekle</span>
          </button>
          {isMulti && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors"
              title="Tek oyuna sıfırla"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sıfırla</span>
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleCalculate} className="space-y-3.5">
        {/* Seçilen Oyunlar Listesi */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Oyunlar ({totalPreviewQty} adet · Maliyet: {formatTryExact(totalPreviewCost)})
            </label>
          </div>

          <div className="space-y-2">
            {resolvedRows.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-12 gap-2 items-center bg-slate-50/80 border border-slate-200/80 rounded-xl p-2"
              >
                <div className="col-span-7 sm:col-span-7">
                  <select
                    value={row.game}
                    onChange={(e) => handleUpdateRow(row.id, { game: e.target.value })}
                    aria-label={`Oyun ${idx + 1}`}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
                  >
                    {gameOptions.map((g) => (
                      <option key={g.game} value={g.game}>
                        {g.game} ({g.unitGel ? `${g.unitGel} GEL · ` : ''}{formatTryExact(g.pureUnitCostTry)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-2">
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={row.qty}
                    onChange={(e) =>
                      handleUpdateRow(row.id, {
                        qty: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                      })
                    }
                    aria-label="Adet"
                    title="Adet"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold tabular-nums text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
                  />
                </div>

                <div
                  className="col-span-2 sm:col-span-2 text-right text-[11px] font-bold text-slate-600 tabular-nums truncate"
                  title={row.sourceLabel}
                >
                  {formatTryExact(row.lineCost)}
                </div>

                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={resolvedRows.length <= 1}
                    onClick={() => handleRemoveRow(row.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    title="Satırı kaldır"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Platform, Komisyon, Satış Fiyatı ve Hesapla */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
          {/* Platform */}
          <div className={platform === 'Dolap' ? 'lg:col-span-5' : 'lg:col-span-6'}>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Platform
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {PLATFORMS.map((p) => {
                const active = platform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      active
                        ? p.id === 'Dolap'
                          ? 'bg-[#A81B33] text-white border-[#A81B33] shadow-sm'
                          : p.id === 'Gardrops'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-[#0B1D3A] text-white border-[#0B1D3A] shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dolap Özel Komisyon */}
          {platform === 'Dolap' && (
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Kom. %
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={dolapCommissionInput}
                onChange={(e) => setDolapCommissionInput(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold tabular-nums text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
                title="Dolap varsayılan komisyonu %15'tir, isterseniz değiştirebilirsiniz"
              />
            </div>
          )}

          {/* Satış Fiyatı */}
          <div className={platform === 'Dolap' ? 'lg:col-span-3' : 'lg:col-span-4'}>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              {isMulti ? 'Toplam Satış Fiyatı (₺)' : 'Satış Fiyatı (₺)'}
            </label>
            <input
              type="number"
              required
              min="1"
              step="1"
              value={salePriceInput}
              onChange={(e) => setSalePriceInput(e.target.value)}
              placeholder={isMulti ? 'Örn: 3200' : 'Örn: 1850'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-extrabold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B1D3A]/20 focus:border-[#0B1D3A]"
            />
          </div>

          {/* Hesapla Butonu */}
          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Hesapla</span>
            </button>
          </div>
        </div>
      </form>

      {/* Sonuç: Özet + Kâr (TL) ve Kâr Oranı (%) */}
      {result && (
        <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
          {(result.totalQty > 1 || result.items.length > 1) && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <span>
                <strong className="text-slate-900">{result.totalQty} oyun</strong> ({result.ruleSummary})
              </span>
              <span className="tabular-nums">
                Cebe Giren: <strong className="text-slate-900">{formatTryExact(result.netIncome)}</strong> · Maliyet:{' '}
                <strong className="text-slate-900">{formatTryExact(result.unitCost)}</strong>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              className={`rounded-xl border p-4 ${
                result.profit >= 0
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-red-50/70 border-red-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Kâr (TL)
                </span>
                <TrendingUp
                  className={`w-4 h-4 ${
                    result.profit >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}
                />
              </div>
              <div
                className={`mt-1 text-2xl font-extrabold tabular-nums ${
                  result.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {result.profit >= 0 ? '+' : ''}
                {formatTryExact(result.profit)}
              </div>
            </div>

            <div
              className={`rounded-xl p-4 text-white shadow-sm ${
                result.profitMarginPct >= 0
                  ? 'bg-gradient-to-br from-[#0B1D3A] to-[#132E59]'
                  : 'bg-gradient-to-br from-[#8E162B] to-[#A81B33]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Kâr Oranı
                </span>
                <Percent className="w-4 h-4 text-emerald-300" />
              </div>
              <div
                className={`mt-1 text-2xl font-extrabold tabular-nums ${
                  result.profitMarginPct >= 0 ? 'text-emerald-300' : 'text-white'
                }`}
              >
                {marginFormatted}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
