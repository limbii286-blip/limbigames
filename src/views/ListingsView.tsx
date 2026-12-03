import React, { useDeferredValue, useMemo, useState } from 'react';
import { Search, Copy, Check, Plus, Edit3, Trash2, FileText } from 'lucide-react';
import { ListingItem } from '../types';
import { normalizeTrLower } from '../utils/format';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';

interface ListingsViewProps {
  listings: ListingItem[];
  onUpdateListings: (next: ListingItem[]) => Promise<void>;
  onNotify: (msg: string) => void;
}

type LangFilter = 'all' | 'independent' | 'partial' | 'dependent' | 'pnp';

export const ListingsView: React.FC<ListingsViewProps> = ({
  listings,
  onUpdateListings,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [filter, setFilter] = useState<LangFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ListingItem | null>(null);
  const [formGame, setFormGame] = useState('');
  const [formDesc, setFormDesc] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeTrLower(deferredSearch.trim());
    return listings.filter((item) => {
      const text = normalizeTrLower(`${item.game} ${item.description}`);
      if (q && !text.includes(q)) return false;
      if (filter === 'independent') {
        return (
          text.includes('dile bağımlı değildir') ||
          text.includes('dile bağımsızdır') ||
          text.includes('dil bağımsızdır')
        );
      }
      if (filter === 'partial') return text.includes('kısmen dile bağımlı') || text.includes('kısmen bağımlı');
      if (filter === 'dependent') {
        return (
          (text.includes('dile bağımlıdır') || text.includes('dile bağımlı')) &&
          !text.includes('kısmen') &&
          !text.includes('değildir')
        );
      }
      if (filter === 'pnp') return text.includes('pnp');
      return true;
    });
  }, [listings, deferredSearch, filter]);

  const handleCopy = async (item: ListingItem) => {
    await navigator.clipboard.writeText(item.description);
    setCopiedId(item.id);
    onNotify(`#${item.no} ${item.game} ilan metni kopyalandı!`);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const openNew = () => {
    setEditing(null);
    setFormGame('');
    setFormDesc('');
    setModalOpen(true);
  };

  const openEdit = (item: ListingItem) => {
    setEditing(item);
    setFormGame(item.game);
    setFormDesc(item.description);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formGame.trim() || !formDesc.trim()) return;
    if (editing) {
      await onUpdateListings(
        listings.map((x) =>
          x.id === editing.id
            ? { ...x, game: formGame.trim(), description: formDesc.trim() }
            : x
        )
      );
      onNotify(`${formGame.trim()} ilan metni güncellendi.`);
    } else {
      const maxNo = listings.reduce((m, x) => Math.max(m, x.no), 0);
      await onUpdateListings([
        ...listings,
        {
          id: `lst-${Date.now()}`,
          no: maxNo + 1,
          game: formGame.trim(),
          description: formDesc.trim(),
        },
      ]);
      onNotify(`${formGame.trim()} eklendi.`);
    }
    setModalOpen(false);
  };

  const handleDelete = async (item: ListingItem) => {
    await onUpdateListings(listings.filter((x) => x.id !== item.id));
    onNotify(`${item.game} silindi.`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#A81B33]/10 text-[#A81B33] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                İlan Metinleri ({listings.length} Oyun)
              </h2>
              <p className="text-xs text-slate-500">
                Metni tek tıkla kopyalamak için karta veya kopyala butonuna tıklayın
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Yeni İlan Metni
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Oyun adı, kişi sayısı veya açıklama ara..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-[#0B1D3A]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `Tümü (${listings.length})`],
                ['independent', 'Dile Bağımsız'],
                ['partial', 'Kısmen Bağımlı'],
                ['dependent', 'Dile Bağımlı'],
                ['pnp', 'PNP'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  filter === key
                    ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const isCopied = copiedId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => handleCopy(item)}
              className={`group bg-white rounded-2xl border p-4 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                isCopied ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <StatusBadge label={`#${item.no}`} tone="navy" />
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {item.game}
                    </h3>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        isCopied
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 hover:bg-[#0B1D3A] text-slate-700 hover:text-white'
                      }`}
                    >
                      {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{isCopied ? 'Kopyalandı!' : 'Kopyala'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                      title="Düzenle"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed line-clamp-4">
                  {item.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `İlan Düzenle: ${editing.game}` : 'Yeni İlan Metni Ekle'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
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
            <label className="block font-bold text-slate-700 mb-1">İlan Metni</label>
            <textarea
              required
              rows={7}
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 leading-relaxed"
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
