import React, { useDeferredValue, useMemo, useState } from 'react';
import { Search, Tags, Plus, Edit3, Trash2 } from 'lucide-react';
import { ChannelPricingRow, PriceTiers, SalesChannel } from '../types';
import { formatTry, normalizeTrLower } from '../utils/format';
import { Modal } from '../components/common/Modal';

interface ChannelPricingViewProps {
  pricing: ChannelPricingRow[];
  onUpdatePricing: (next: ChannelPricingRow[]) => Promise<void>;
  onNotify: (msg: string) => void;
}

const TIERS = ['%100', '%150', '%200', '%250', '%300'] as const;

export const ChannelPricingView: React.FC<ChannelPricingViewProps> = ({
  pricing,
  onUpdatePricing,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [channelFilter, setChannelFilter] = useState<'all' | SalesChannel>('all');
  const [highlightTier, setHighlightTier] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ChannelPricingRow | null>(null);
  const [formGame, setFormGame] = useState('');
  const [formMarket, setFormMarket] = useState('—');
  const [formDolap, setFormDolap] = useState('0,0,0,0,0');
  const [formGardrops, setFormGardrops] = useState('0,0,0,0,0');
  const [formSahibinden, setFormSahibinden] = useState('0,0,0,0,0');

  const filtered = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    return pricing.filter((row) => !q || normalizeTrLower(row.game).includes(q));
  }, [pricing, deferredSearch]);

  const handleCopyPrice = async (game: string, ch: string, tier: string, val: number) => {
    await navigator.clipboard.writeText(String(val));
    onNotify(`${game} (${ch} ${tier}): ${formatTry(val)} kopyalandı!`);
  };

  const openEdit = (row: ChannelPricingRow) => {
    setEditing(row);
    setFormGame(row.game);
    setFormMarket(row.marketPrice);
    setFormDolap(row.dolap.join(','));
    setFormGardrops(row.gardrops.join(','));
    setFormSahibinden(row.sahibinden.join(','));
    setModalOpen(true);
  };

  const openNew = () => {
    setEditing(null);
    setFormGame('');
    setFormMarket('—');
    setFormDolap('0,0,0,0,0');
    setFormGardrops('0,0,0,0,0');
    setFormSahibinden('0,0,0,0,0');
    setModalOpen(true);
  };

  const parseTiers = (s: string): PriceTiers => {
    const arr = s.split(',').map((x) => Number(x.trim()) || 0);
    return [arr[0] || 0, arr[1] || 0, arr[2] || 0, arr[3] || 0, arr[4] || 0];
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formGame.trim()) return;
    const payload = {
      game: formGame.trim(),
      dolap: parseTiers(formDolap),
      gardrops: parseTiers(formGardrops),
      sahibinden: parseTiers(formSahibinden),
      marketPrice: formMarket.trim() || '—',
    };

    if (editing) {
      await onUpdatePricing(
        pricing.map((r) => (r.id === editing.id ? { ...r, ...payload } : r))
      );
      onNotify(`${payload.game} fiyatları güncellendi.`);
    } else {
      await onUpdatePricing([...pricing, { id: `prc-${Date.now()}`, ...payload }]);
      onNotify(`${payload.game} eklendi.`);
    }
    setModalOpen(false);
  };

  const handleDelete = async (row: ChannelPricingRow) => {
    await onUpdatePricing(pricing.filter((r) => r.id !== row.id));
    onNotify(`${row.game} silindi.`);
  };

  const showDolap = channelFilter === 'all' || channelFilter === 'Dolap';
  const showGardrops = channelFilter === 'all' || channelFilter === 'Gardrops';
  const showSahibinden = channelFilter === 'all' || channelFilter === 'Sahibinden';

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Tags className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Kanal Bazlı Satış Fiyatları ({pricing.length} Oyun)
              </h2>
              <p className="text-xs text-slate-500">
                Hedef kâr oranları (%100 – %300) · Fiyatı kopyalamak için hücreye tıklayın
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Oyun Fiyatı Ekle
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Oyun ara..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-[#0B1D3A]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'Dolap', 'Gardrops', 'Sahibinden'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  channelFilter === ch
                    ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {ch === 'all' ? 'Tüm Kanallar' : ch}
              </button>
            ))}
          </div>

          <select
            value={highlightTier === null ? '' : String(highlightTier)}
            onChange={(e) =>
              setHighlightTier(e.target.value === '' ? null : Number(e.target.value))
            }
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
          >
            <option value="">Hedef Kâr Vurgusu: Tümü</option>
            {TIERS.map((t, i) => (
              <option key={t} value={i}>
                Vurgula: {t} Kâr
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[11.5px] text-left">
            <thead className="bg-[#0B1D3A] text-white font-bold uppercase text-[10.5px]">
              <tr>
                <th className="px-3 py-2.5 sticky left-0 bg-[#0B1D3A] z-10 min-w-[180px]" rowSpan={2}>
                  Oyun
                </th>
                {showDolap && (
                  <th className="px-2 py-2 text-center border-l border-white/15 bg-[#A81B33]" colSpan={5}>
                    Dolap
                  </th>
                )}
                {showGardrops && (
                  <th className="px-2 py-2 text-center border-l border-white/15 bg-amber-600" colSpan={5}>
                    Gardrops
                  </th>
                )}
                {showSahibinden && (
                  <th className="px-2 py-2 text-center border-l border-white/15 bg-sky-700" colSpan={5}>
                    Sahibinden
                  </th>
                )}
                <th className="px-3 py-2.5 text-center border-l border-white/15" rowSpan={2}>
                  Piyasa
                </th>
                <th className="px-2 py-2.5 text-right border-l border-white/15" rowSpan={2}>
                  İşlem
                </th>
              </tr>
              <tr className="bg-[#132E59] text-[10px]">
                {showDolap &&
                  TIERS.map((t) => (
                    <th key={`d-${t}`} className="px-2 py-1.5 text-right border-l border-white/10">
                      {t}
                    </th>
                  ))}
                {showGardrops &&
                  TIERS.map((t) => (
                    <th key={`g-${t}`} className="px-2 py-1.5 text-right border-l border-white/10">
                      {t}
                    </th>
                  ))}
                {showSahibinden &&
                  TIERS.map((t) => (
                    <th key={`s-${t}`} className="px-2 py-1.5 text-right border-l border-white/10">
                      {t}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.id} className="group hover:bg-slate-50 transition-colors">
                  <td className="px-3 py-2.5 font-bold text-slate-900 sticky left-0 z-[5] bg-white group-hover:bg-slate-50 transition-colors border-r border-slate-100">
                    {row.game}
                  </td>
                  {showDolap &&
                    row.dolap.map((val, i) => (
                      <td
                        key={`d-${i}`}
                        onClick={() => handleCopyPrice(row.game, 'Dolap', TIERS[i], val)}
                        className={`px-2 py-2.5 text-right tabular-nums cursor-pointer hover:bg-rose-50 ${
                          highlightTier === i ? 'bg-amber-50 font-extrabold text-[#A81B33]' : ''
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  {showGardrops &&
                    row.gardrops.map((val, i) => (
                      <td
                        key={`g-${i}`}
                        onClick={() => handleCopyPrice(row.game, 'Gardrops', TIERS[i], val)}
                        className={`px-2 py-2.5 text-right tabular-nums cursor-pointer hover:bg-amber-50 border-l border-slate-100 ${
                          highlightTier === i ? 'bg-amber-50 font-extrabold text-amber-800' : ''
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  {showSahibinden &&
                    row.sahibinden.map((val, i) => (
                      <td
                        key={`s-${i}`}
                        onClick={() => handleCopyPrice(row.game, 'Sahibinden', TIERS[i], val)}
                        className={`px-2 py-2.5 text-right tabular-nums cursor-pointer hover:bg-sky-50 border-l border-slate-100 ${
                          highlightTier === i ? 'bg-amber-50 font-extrabold text-sky-800' : ''
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  <td className="px-3 py-2.5 text-center font-semibold text-slate-700 border-l border-slate-100">
                    {row.marketPrice}
                  </td>
                  <td className="px-2 py-2.5 text-right border-l border-slate-100 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="p-1 rounded text-slate-400 hover:text-amber-600"
                      title="Düzenle"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(row)}
                      className="p-1 rounded text-slate-400 hover:text-red-600"
                      title="Sil"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Fiyat Düzenle: ${editing.game}` : 'Yeni Oyun Fiyatı Ekle'}
      >
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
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
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Dolap (%100,%150,%200,%250,%300)
            </label>
            <input
              type="text"
              value={formDolap}
              onChange={(e) => setFormDolap(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Gardrops (%100,%150,%200,%250,%300)
            </label>
            <input
              type="text"
              value={formGardrops}
              onChange={(e) => setFormGardrops(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Sahibinden (%100,%150,%200,%250,%300)
            </label>
            <input
              type="text"
              value={formSahibinden}
              onChange={(e) => setFormSahibinden(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Diğer Satıcılar (Piyasa)
            </label>
            <input
              type="text"
              value={formMarket}
              onChange={(e) => setFormMarket(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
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
