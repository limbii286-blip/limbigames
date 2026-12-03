import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  Boxes,
  MapPin,
  Search,
  Plus,
  Minus,
  Trash2,
  ArrowLeftRight,
  Edit3,
} from 'lucide-react';
import { InventoryItem, InventoryLocation, InvoicesAndCostsState } from '../types';
import { computeInventory, computeInvoicesAndCosts } from '../utils/calculations';
import { formatTry, formatTryExact, normalizeTrLower } from '../utils/format';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';

interface InventoryViewProps {
  inventory: InventoryItem[];
  invoicesAndCosts: InvoicesAndCostsState;
  onUpdateInventory: (next: InventoryItem[]) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  invoicesAndCosts,
  onUpdateInventory,
  onNotify,
}) => {
  const [locFilter, setLocFilter] = useState<'all' | InventoryLocation>('all');
  const [consolidated, setConsolidated] = useState(false);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [sortBy, setSortBy] = useState<'name' | 'qty' | 'value'>('name');

  const [addOpen, setAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [formLoc, setFormLoc] = useState<InventoryLocation>('Sakarya');
  const [formGame, setFormGame] = useState('');
  const [formQty, setFormQty] = useState('1');
  const [formValue, setFormValue] = useState('');

  const summary = useMemo(() => computeInventory(inventory), [inventory]);

  const avgCostMap = useMemo(() => {
    const computed = computeInvoicesAndCosts(invoicesAndCosts);
    const map = new Map<string, number>();
    for (const c of computed.gameAvgCosts) {
      map.set(normalizeTrLower(c.game), c.avgUnitCostTry);
    }
    return map;
  }, [invoicesAndCosts]);

  const findUnitCost = (game: string): number | undefined => {
    const lower = normalizeTrLower(game)
      .replace(/\(cn\)|\(replica\)|edition/gi, '')
      .trim();
    if (avgCostMap.has(lower)) return avgCostMap.get(lower);
    for (const [k, v] of avgCostMap.entries()) {
      if (lower.includes(k) || k.includes(lower)) return v;
    }
    return undefined;
  };

  const filteredRows = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    let rows = inventory.filter((item) => {
      if (locFilter !== 'all' && item.location !== locFilter) return false;
      if (q && !normalizeTrLower(`${item.game} ${item.location}`).includes(q)) return false;
      return true;
    });

    rows = [...rows].sort((a, b) => {
      if (sortBy === 'qty') return b.qty - a.qty;
      if (sortBy === 'value') return b.estimatedRevenue - a.estimatedRevenue;
      return a.game.localeCompare(b.game, 'tr');
    });
    return rows;
  }, [inventory, locFilter, deferredSearch, sortBy]);

  const consolidatedRows = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    const map = new Map<
      string,
      { game: string; sakaryaQty: number; izmirQty: number; totalQty: number; totalValue: number }
    >();
    for (const item of inventory) {
      const key = item.game;
      const cur = map.get(key) || {
        game: item.game,
        sakaryaQty: 0,
        izmirQty: 0,
        totalQty: 0,
        totalValue: 0,
      };
      if (item.location === 'Sakarya') cur.sakaryaQty += item.qty;
      else cur.izmirQty += item.qty;
      cur.totalQty += item.qty;
      cur.totalValue += item.estimatedRevenue;
      map.set(key, cur);
    }
    return Array.from(map.values())
      .filter((r) => !q || normalizeTrLower(r.game).includes(q))
      .sort((a, b) => {
        if (sortBy === 'qty') return b.totalQty - a.totalQty;
        if (sortBy === 'value') return b.totalValue - a.totalValue;
        return a.game.localeCompare(b.game, 'tr');
      });
  }, [inventory, deferredSearch, sortBy]);

  const handleAdjustQty = (id: string, delta: number) => {
    const next = inventory.map((item) => {
      if (item.id !== id) return item;
      const newQty = Math.max(0, item.qty + delta);
      const unitEst = item.qty > 0 ? item.estimatedRevenue / item.qty : 0;
      const newVal = unitEst > 0 ? Math.round(unitEst * newQty) : item.estimatedRevenue;
      return { ...item, qty: newQty, estimatedRevenue: newVal };
    });
    onUpdateInventory(next);
  };

  const handleTransfer = (item: InventoryItem) => {
    if (item.qty <= 0) return;
    const targetLoc: InventoryLocation = item.location === 'Sakarya' ? 'İzmir' : 'Sakarya';
    const unitEst = item.qty > 0 ? Math.round(item.estimatedRevenue / item.qty) : 0;

    let updated = inventory.map((x) => {
      if (x.id !== item.id) return x;
      const remQty = x.qty - 1;
      return {
        ...x,
        qty: remQty,
        estimatedRevenue: Math.max(0, x.estimatedRevenue - unitEst),
      };
    });

    const existingTarget = updated.find(
      (x) => x.location === targetLoc && x.game.toLowerCase() === item.game.toLowerCase()
    );
    if (existingTarget) {
      updated = updated.map((x) =>
        x.id === existingTarget.id
          ? { ...x, qty: x.qty + 1, estimatedRevenue: x.estimatedRevenue + unitEst }
          : x
      );
    } else {
      updated = [
        ...updated,
        {
          id: `inv-${Date.now()}`,
          location: targetLoc,
          game: item.game,
          qty: 1,
          estimatedRevenue: unitEst,
        },
      ];
    }

    onUpdateInventory(updated.filter((x) => x.qty > 0));
    onNotify(`1 adet ${item.game} → ${targetLoc} konumuna aktarıldı.`);
  };

  const handleDelete = (id: string) => {
    onUpdateInventory(inventory.filter((x) => x.id !== id));
    onNotify('Envanter kaydı silindi.');
  };

  const openAdd = () => {
    setEditItem(null);
    setFormLoc(locFilter === 'all' ? 'Sakarya' : locFilter);
    setFormGame('');
    setFormQty('1');
    setFormValue('');
    setAddOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditItem(item);
    setFormLoc(item.location);
    setFormGame(item.game);
    setFormQty(String(item.qty));
    setFormValue(String(item.estimatedRevenue));
    setAddOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formGame.trim()) return;
    const qty = Math.max(0, Number(formQty) || 0);
    const val = Math.max(0, Number(formValue) || 0);

    if (editItem) {
      await onUpdateInventory(
        inventory.map((x) =>
          x.id === editItem.id
            ? { ...x, location: formLoc, game: formGame.trim(), qty, estimatedRevenue: val }
            : x
        )
      );
      onNotify(`${formGame.trim()} güncellendi.`);
    } else {
      await onUpdateInventory([
        {
          id: `inv-${Date.now()}`,
          location: formLoc,
          game: formGame.trim(),
          qty,
          estimatedRevenue: val,
        },
        ...inventory,
      ]);
      onNotify(`${formGame.trim()} envantere eklendi.`);
    }
    setAddOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Location Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => {
            setConsolidated(false);
            setLocFilter('all');
          }}
          className={`text-left p-4 rounded-2xl border transition-all ${
            !consolidated && locFilter === 'all'
              ? 'bg-[#0B1D3A] text-white border-[#0B1D3A] shadow-md'
              : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-80">
            <span>TOPLAM ENVANTER</span>
            <Boxes className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold tabular-nums">
            {summary.totalQty} Adet · {formatTry(summary.totalValue)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setConsolidated(false);
            setLocFilter('Sakarya');
          }}
          className={`text-left p-4 rounded-2xl border transition-all ${
            !consolidated && locFilter === 'Sakarya'
              ? 'bg-[#0B1D3A] text-white border-[#0B1D3A] shadow-md'
              : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-80">
            <span>SAKARYA DEPO</span>
            <MapPin className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold tabular-nums">
            {summary.sakaryaQty} Adet · {formatTry(summary.sakaryaValue)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setConsolidated(false);
            setLocFilter('İzmir');
          }}
          className={`text-left p-4 rounded-2xl border transition-all ${
            !consolidated && locFilter === 'İzmir'
              ? 'bg-[#0B1D3A] text-white border-[#0B1D3A] shadow-md'
              : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-80">
            <span>İZMİR DEPO</span>
            <MapPin className="w-4 h-4" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold tabular-nums">
            {summary.izmirQty} Adet · {formatTry(summary.izmirValue)}
          </div>
        </button>
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Oyun adı ara..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-[#0B1D3A]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'qty' | 'value')}
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
          >
            <option value="name">Sıra: A–Z</option>
            <option value="qty">Adet (Çoktan Aza)</option>
            <option value="value">Tahmini Getiri (Yüksekten)</option>
          </select>

          <button
            type="button"
            onClick={() => setConsolidated((c) => !c)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
              consolidated
                ? 'bg-[#A81B33] text-white border-[#A81B33]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Birleşik Görünüm
          </button>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold shadow-sm"
        >
          <Plus className="w-4 h-4" /> Yeni Oyun Ekle
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {consolidated ? (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Oyun</th>
                  <th className="px-4 py-3 text-center">Sakarya</th>
                  <th className="px-4 py-3 text-center">İzmir</th>
                  <th className="px-4 py-3 text-center">Toplam Adet</th>
                  <th className="px-4 py-3 text-right">Toplam Tahmini Getiri</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consolidatedRows.map((row) => (
                  <tr key={row.game} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{row.game}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{row.sakaryaQty || '—'}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{row.izmirQty || '—'}</td>
                    <td className="px-4 py-3 text-center font-extrabold tabular-nums">
                      {row.totalQty}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-emerald-700 tabular-nums">
                      {formatTry(row.totalValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Lokasyon</th>
                  <th className="px-4 py-3">Oyun</th>
                  <th className="px-4 py-3 text-center">Adet</th>
                  <th className="px-4 py-3 text-right">Tahmini Getiri</th>
                  <th className="px-4 py-3 text-right">Ort. Birim Maliyet</th>
                  <th className="px-4 py-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((item) => {
                  const unitCost = findUnitCost(item.game);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <StatusBadge
                          label={item.location}
                          tone={item.location === 'Sakarya' ? 'navy' : 'crimson'}
                        />
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{item.game}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustQty(item.id, -1)}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                            title="1 azalt"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center font-extrabold tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustQty(item.id, 1)}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                            title="1 artır"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-emerald-700 tabular-nums">
                        {formatTry(item.estimatedRevenue)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-500 tabular-nums">
                        {unitCost !== undefined ? formatTryExact(unitCost) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTransfer(item)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1D3A] hover:bg-slate-100"
                            title={
                              item.location === 'Sakarya'
                                ? '1 adet İzmir’e aktar'
                                : '1 adet Sakarya’ya aktar'
                            }
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            title="Düzenle"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={editItem ? 'Envanter Kaydını Düzenle' : 'Envantere Yeni Oyun Ekle'}
      >
        <form onSubmit={handleSaveModal} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Lokasyon</label>
            <select
              value={formLoc}
              onChange={(e) => setFormLoc(e.target.value as InventoryLocation)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option value="Sakarya">Sakarya</option>
              <option value="İzmir">İzmir</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Oyun Adı</label>
            <input
              type="text"
              required
              value={formGame}
              onChange={(e) => setFormGame(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Adet</label>
              <input
                type="number"
                required
                min={0}
                value={formQty}
                onChange={(e) => setFormQty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Tahmini Getiri (TL)</label>
              <input
                type="number"
                required
                min={0}
                value={formValue}
                onChange={(e) => setFormValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0B1D3A] text-white font-bold hover:bg-[#132E59]"
          >
            Kaydet
          </button>
        </form>
      </Modal>
    </div>
  );
};
