import React, { useMemo, useState } from 'react';
import {
  Wallet,
  TrendingUp,
  CreditCard,
  Landmark,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Info,
  ArrowRight,
} from 'lucide-react';
import {
  CreditCardDebt,
  FinanceState,
  FixedExpenseItem,
  MonthlySalesSheet,
  NavRoute,
  OtherIncomeItem,
} from '../types';
import { computeFinance } from '../utils/calculations';
import { formatTry, formatTryExact } from '../utils/format';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';

interface FinanceViewProps {
  finance: FinanceState;
  monthlySales: MonthlySalesSheet[];
  onUpdateFinance: (next: FinanceState) => Promise<void>;
  onNavigate: (route: NavRoute) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  finance,
  monthlySales,
  onUpdateFinance,
  onNavigate,
}) => {
  const computed = useMemo(
    () => computeFinance(finance, monthlySales),
    [finance, monthlySales]
  );

  const [newCardOpen, setNewCardOpen] = useState(false);
  const [ccBank, setCcBank] = useState('');
  const [ccCutoff, setCcCutoff] = useState('2026-12-01');
  const [ccDue, setCcDue] = useState('2026-12-11');
  const [ccAmount, setCcAmount] = useState('');

  const [newExpOpen, setNewExpOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDueDate, setExpDueDate] = useState('');
  const [expNote, setExpNote] = useState('');

  const updateCash = (val: number) => {
    onUpdateFinance({ ...finance, cashOnHand: Math.max(0, val) });
  };

  const updateInvestment = (val: number) => {
    onUpdateFinance({
      ...finance,
      investments: { ...finance.investments, amount: Math.max(0, val) },
    });
  };

  const updateCard = (id: string, patch: Partial<CreditCardDebt>) => {
    onUpdateFinance({
      ...finance,
      creditCards: finance.creditCards.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const deleteCard = (id: string) => {
    onUpdateFinance({
      ...finance,
      creditCards: finance.creditCards.filter((c) => c.id !== id),
    });
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ccBank.trim()) return;
    const created: CreditCardDebt = {
      id: `cc-${Date.now()}`,
      bank: ccBank.trim(),
      cutoffDate: ccCutoff,
      dueDate: ccDue,
      remainingAmount: Number(ccAmount) || 0,
      isPaid: false,
    };
    await onUpdateFinance({ ...finance, creditCards: [...finance.creditCards, created] });
    setCcBank('');
    setCcAmount('');
    setNewCardOpen(false);
  };

  const updateFixedExpense = (id: string, patch: Partial<FixedExpenseItem>) => {
    onUpdateFinance({
      ...finance,
      fixedExpenses: finance.fixedExpenses.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    });
  };

  const deleteFixedExpense = (id: string) => {
    onUpdateFinance({
      ...finance,
      fixedExpenses: finance.fixedExpenses.filter((x) => x.id !== id),
    });
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim()) return;
    const dueLabel = expDueDate
      ? `${expDueDate.slice(8, 10)}.${expDueDate.slice(5, 7)}`
      : '';
    const created: FixedExpenseItem = {
      id: `exp-${Date.now()}`,
      title: expTitle.trim(),
      amount: Number(expAmount) || 0,
      statusNote: expNote.trim() || (dueLabel ? `Sonraki ödeme: ${dueLabel}` : 'Bekliyor'),
      dueDateLabel: dueLabel,
      dueDate: expDueDate || undefined,
      isPaid: false,
    };
    await onUpdateFinance({
      ...finance,
      fixedExpenses: [...finance.fixedExpenses, created],
    });
    setExpTitle('');
    setExpAmount('');
    setExpDueDate('');
    setExpNote('');
    setNewExpOpen(false);
  };

  const updateOtherIncome = (id: string, patch: Partial<OtherIncomeItem>) => {
    onUpdateFinance({
      ...finance,
      otherIncome: finance.otherIncome.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Tamamlanacak Nakit
          </div>
          <div className="mt-1 text-xl font-extrabold text-[#0B1D3A] tabular-nums">
            {formatTry(computed.completableCash)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Anlık ({formatTry(finance.cashOnHand)}) + Gelecek ({formatTry(computed.pendingTotal)})
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Yatırım Portföyü
          </div>
          <div className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
            {formatTryExact(finance.investments.amount)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Nakit + Yatırım: {formatTry(computed.totalPortfolioAndCash)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Toplam KK + Sabit Gider
          </div>
          <div className="mt-1 text-xl font-extrabold text-[#A81B33] tabular-nums">
            {formatTry(computed.totalCreditCardDebt + computed.totalFixedExpenses)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            KK: {formatTry(computed.totalCreditCardDebt)} · Sabit: {formatTry(computed.totalFixedExpenses)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Ödemeler Sonrası Net Likidite
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
            {formatTry(computed.netLiquidAfterBills)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Tamamlanacak + Maaş − Açık Borçlar
          </div>
        </div>
      </div>

      {/* Yellow Cell Legend */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-3 text-xs text-amber-900">
        <span className="inline-block w-4 h-4 rounded bg-[#FEF9C3] border border-[#FACC15] shrink-0" />
        <span>
          <strong>Sarı hücreler</strong> manuel güncellenen alanlardır. Değeri değiştirdiğinizde
          toplamlar ve bulut kaydı anında güncellenir.
        </span>
      </div>

      {/* Cash & Pending + Investment & Income */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Anlık Nakit ve Gelecek Oyun Paraları */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0B1D3A]/10 text-[#0B1D3A] flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Anlık Nakit ve Gelecek Oyun Paraları
                </h3>
                <p className="text-xs text-slate-500">
                  Gelecek tutarlar Aralık satışlarından otomatik hesaplanır
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales-monthly')}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-[#0B1D3A] transition-colors"
            >
              <span>Aralık Satışları</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <span className="font-bold text-slate-800">Anlık Nakit</span>
              <input
                type="number"
                value={finance.cashOnHand}
                onChange={(e) => updateCash(Number(e.target.value))}
                className="manual-cell w-36 px-3 py-1.5 rounded-lg border text-right font-extrabold tabular-nums text-slate-900 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <span className="font-semibold text-slate-700">Gelecek Para — Dolap</span>
              <span className="font-bold tabular-nums text-slate-900 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80">
                {formatTryExact(computed.pendingByChannel.dolap)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <span className="font-semibold text-slate-700">Gelecek Para — Gardrops</span>
              <span className="font-bold tabular-nums text-slate-900 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80">
                {formatTryExact(computed.pendingByChannel.gardrops)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
              <span className="font-semibold text-slate-700">Gelecek Para — Sahibinden</span>
              <span className="font-bold tabular-nums text-slate-900 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80">
                {formatTryExact(computed.pendingByChannel.sahibinden)}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 bg-amber-50 border border-amber-200/70 px-3 rounded-lg">
              <div>
                <span className="font-bold text-slate-800">Toplam Gelecek Para</span>
                {computed.pendingByChannel.pendingCount > 0 && (
                  <span className="ml-2 text-[11px] font-semibold text-amber-800">
                    ({computed.pendingByChannel.pendingCount} satış bekliyor)
                  </span>
                )}
              </div>
              <span className="font-extrabold text-amber-700 tabular-nums">
                {formatTryExact(computed.pendingTotal)}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5 bg-[#0B1D3A] text-white px-3.5 rounded-xl">
              <span className="font-bold">Tamamlanacak Nakit</span>
              <span className="text-sm font-extrabold tabular-nums">
                {formatTry(computed.completableCash)}
              </span>
            </div>
          </div>
        </div>

        {/* Yatırım & Diğer Gelirler & Sabit Giderler */}
        <div className="space-y-5">
          {/* Yatırım */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Yatırım</h3>
                  <p className="text-[11px] text-slate-500">{finance.investments.note}</p>
                </div>
              </div>
              <input
                type="number"
                value={finance.investments.amount}
                onChange={(e) => updateInvestment(Number(e.target.value))}
                className="manual-cell w-36 px-3 py-1.5 rounded-lg border text-right text-sm font-extrabold tabular-nums text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Diğer Gelir Kalemleri */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Diğer Gelir Kalemleri</h3>
            {finance.otherIncome.map((inc) => (
              <div
                key={inc.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{inc.title}</div>
                  <div className="text-[11px] text-slate-500">{inc.dueNote}</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={inc.amount}
                    onChange={(e) =>
                      updateOtherIncome(inc.id, { amount: Number(e.target.value) || 0 })
                    }
                    className="manual-cell w-28 px-2.5 py-1 rounded-lg border text-right font-bold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => updateOtherIncome(inc.id, { isReceived: !inc.isReceived })}
                    className="focus:outline-none"
                  >
                    <StatusBadge
                      label={inc.isReceived ? 'Yattı' : 'Bekliyor'}
                      tone={inc.isReceived ? 'emerald' : 'sky'}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Aylık Sabit Gider */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#A81B33]" />
                <h3 className="text-sm font-extrabold text-slate-900">Aylık Sabit Gider</h3>
              </div>
              <button
                type="button"
                onClick={() => setNewExpOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                <Plus className="w-3.5 h-3.5" /> Ekle
              </button>
            </div>
            <div className="space-y-2">
              {finance.fixedExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{exp.title}</div>
                    <div className="text-[11px] text-slate-500">{exp.statusNote}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={exp.amount}
                      onChange={(e) =>
                        updateFixedExpense(exp.id, { amount: Number(e.target.value) || 0 })
                      }
                      className="manual-cell w-28 px-2.5 py-1 rounded-lg border text-right font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => updateFixedExpense(exp.id, { isPaid: !exp.isPaid })}
                    >
                      <StatusBadge
                        label={exp.isPaid ? 'Ödendi' : 'Ödenmedi'}
                        tone={exp.isPaid ? 'emerald' : 'amber'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFixedExpense(exp.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      aria-label="Gideri sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs font-extrabold text-slate-900">
                <span>TOPLAM SABİT GİDER</span>
                <span className="tabular-nums">{formatTry(computed.totalFixedExpenses)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Kredi Kartı Borçları Tablosu */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#A81B33]/10 text-[#A81B33] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Kredi Kartı Borçları
              </h3>
              <p className="text-xs text-slate-500">
                Toplam Kalan: {formatTry(computed.totalCreditCardDebt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNewCardOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Yeni Kart Ekle
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Banka</th>
                <th className="px-4 py-3">Hesap Kesim Tarihi</th>
                <th className="px-4 py-3">Son Ödeme Tarihi</th>
                <th className="px-4 py-3 text-right">Kalan Tutar (TL)</th>
                <th className="px-4 py-3 text-center">Durum</th>
                <th className="px-4 py-3 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {finance.creditCards.map((cc) => (
                <tr key={cc.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-bold text-slate-900">{cc.bank}</td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      value={cc.cutoffDate}
                      onChange={(e) => updateCard(cc.id, { cutoffDate: e.target.value })}
                      className="manual-cell px-2 py-1 rounded-lg border font-mono text-xs"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      value={cc.dueDate}
                      onChange={(e) => updateCard(cc.id, { dueDate: e.target.value })}
                      className="manual-cell px-2 py-1 rounded-lg border font-mono text-xs"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <input
                      type="number"
                      value={cc.remainingAmount}
                      onChange={(e) =>
                        updateCard(cc.id, { remainingAmount: Number(e.target.value) || 0 })
                      }
                      className="manual-cell w-32 px-2.5 py-1 rounded-lg border text-right font-extrabold tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => updateCard(cc.id, { isPaid: !cc.isPaid })}
                      className="inline-flex items-center gap-1"
                    >
                      {cc.isPaid ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-[#A81B33]" />
                      )}
                      <StatusBadge
                        label={cc.isPaid ? 'Ödendi' : 'Ödenmedi'}
                        tone={cc.isPaid ? 'emerald' : 'crimson'}
                      />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => deleteCard(cc.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      aria-label="Kartı sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-[#0B1D3A]/5 font-extrabold text-slate-900">
                <td className="px-4 py-3" colSpan={3}>
                  TOPLAM KREDİ KARTI BORCU
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-sm">
                  {formatTry(computed.totalCreditCardDebt)}
                </td>
                <td colSpan={2} />
              </tr>
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-start gap-2 text-[11px] text-slate-500">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
          <span>
            Sarı hücreler senin gireceğin veriler: bir sonraki ekstrede kesilecek tutarları yaz.
            Tarihler, mevcut hesap kesim/son ödeme günlerinin bir sonraki aya taşınmış halidir
            (tahmini); gerekirse düzelt.
          </span>
        </div>
      </div>

      {/* Add Credit Card Modal */}
      <Modal open={newCardOpen} onClose={() => setNewCardOpen(false)} title="Yeni Kredi Kartı Ekle">
        <form onSubmit={handleAddCard} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Banka / Kart Adı</label>
            <input
              type="text"
              required
              value={ccBank}
              onChange={(e) => setCcBank(e.target.value)}
              placeholder="Örn: Akbank KK"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Hesap Kesim Tarihi</label>
              <input
                type="date"
                value={ccCutoff}
                onChange={(e) => setCcCutoff(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Son Ödeme Tarihi</label>
              <input
                type="date"
                value={ccDue}
                onChange={(e) => setCcDue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Kalan Tutar (TL)</label>
            <input
              type="number"
              required
              value={ccAmount}
              onChange={(e) => setCcAmount(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0B1D3A] text-white font-bold hover:bg-[#132E59]"
          >
            Kartı Kaydet
          </button>
        </form>
      </Modal>

      {/* Add Fixed Expense Modal */}
      <Modal open={newExpOpen} onClose={() => setNewExpOpen(false)} title="Yeni Sabit Gider Ekle">
        <form onSubmit={handleAddExpense} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Gider Kalemi</label>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Örn: Depo / İnternet"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tutar (TL)</label>
            <input
              type="number"
              required
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Son Ödeme Tarihi</label>
            <input
              type="date"
              value={expDueDate}
              onChange={(e) => setExpDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Durum / Not</label>
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Örn: Sonraki ödeme: 15.12"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0B1D3A] text-white font-bold hover:bg-[#132E59]"
          >
            Gideri Kaydet
          </button>
        </form>
      </Modal>
    </div>
  );
};
