import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Boxes,
  ArrowRight,
  CreditCard,
  Landmark,
  Banknote,
  TrendingUp,
  Plus,
  CheckCircle2,
  Clock,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Sector,
} from 'recharts';
import { NavRoute, PortalSnapshot } from '../types';
import { computeFinance, computeInventory, computeMonthlySheet } from '../utils/calculations';
import { formatPct, formatTry, formatTryExact } from '../utils/format';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { ChartTooltip } from '../components/common/ChartTooltip';
import { ProfitCalculatorCard } from '../components/dashboard/ProfitCalculatorCard';

interface DashboardViewProps {
  snapshot: PortalSnapshot;
  onNavigate: (route: NavRoute) => void;
  onQuickAddSale: () => void;
  onToggleExpensePaid: (id: string) => void;
  onToggleIncomeReceived: (id: string) => void;
  onToggleCreditCardPaid: (id: string) => void;
  onToggleSalePaymentStatus: (monthId: string, recordId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  snapshot,
  onNavigate,
  onQuickAddSale,
  onToggleExpensePaid,
  onToggleIncomeReceived,
  onToggleCreditCardPaid,
  onToggleSalePaymentStatus,
}) => {
  const [chartTab, setChartTab] = useState<'channels' | 'profit'>('channels');
  const [activePieIndex, setActivePieIndex] = useState<number | null>(null);

  const fin = useMemo(
    () => computeFinance(snapshot.finance, snapshot.monthlySales),
    [snapshot.finance, snapshot.monthlySales]
  );
  const inv = useMemo(() => computeInventory(snapshot.inventory), [snapshot.inventory]);

  const decSheet = useMemo(
    () => snapshot.monthlySales.find((m) => m.id === '2026-12'),
    [snapshot.monthlySales]
  );
  const decComputed = useMemo(
    () => (decSheet ? computeMonthlySheet(decSheet) : null),
    [decSheet]
  );

  const decDailyAvg = useMemo(() => {
    if (!decSheet || !decComputed) return 0;
    const maxDay = decSheet.records.reduce((mx, r) => Math.max(mx, Number(r.day) || 0), 0);
    return maxDay > 0 ? decComputed.totalNetAmount / maxDay : decComputed.totalNetAmount;
  }, [decSheet, decComputed]);

  const febNovStats = useMemo(() => {
    const sheets = snapshot.monthlySales.filter((m) => m.id !== '2026-12');
    let dolap = 0;
    let gardrops = 0;
    let sahibinden = 0;
    let bestMonth = '';
    let bestAmount = 0;

    const monthlyRows = sheets.map((s) => {
      const c = computeMonthlySheet(s);
      dolap += c.byChannel.Dolap.netTotal;
      gardrops += c.byChannel.Gardrops.netTotal;
      sahibinden += c.byChannel.Sahibinden.netTotal;
      if (c.totalNetAmount > bestAmount) {
        bestAmount = c.totalNetAmount;
        bestMonth = s.monthName;
      }
      return {
        name: s.monthName.slice(0, 3),
        fullName: s.monthName,
        Dolap: Math.round(c.byChannel.Dolap.netTotal),
        Gardrops: Math.round(c.byChannel.Gardrops.netTotal),
        Sahibinden: Math.round(c.byChannel.Sahibinden.netTotal),
        Toplam: Math.round(c.totalNetAmount),
      };
    });

    const total = dolap + gardrops + sahibinden;
    return {
      total,
      dolap,
      gardrops,
      sahibinden,
      bestMonth,
      bestAmount,
      monthlyRows,
    };
  }, [snapshot.monthlySales]);

  const profitChartData = useMemo(() => {
    const months = ['Ağustos', 'Eylül', 'Ekim'];
    return months.map((m) => {
      const rows = snapshot.profitAnalysis.saleCostRows.filter((r) => r.month === m);
      const revenue = rows.reduce((s, r) => s + r.netAmount, 0);
      const cost = rows.reduce((s, r) => s + r.cost, 0);
      const profit = rows.reduce((s, r) => s + r.profit, 0);
      return {
        name: m,
        Gelir: Math.round(revenue),
        Maliyet: Math.round(cost),
        NetKar: Math.round(profit),
      };
    });
  }, [snapshot.profitAnalysis.saleCostRows]);

  const platformPieData = useMemo(
    () => [
      { name: 'Sahibinden', value: Math.round(febNovStats.sahibinden), color: '#0B1D3A' },
      { name: 'Dolap', value: Math.round(febNovStats.dolap), color: '#A81B33' },
      { name: 'Gardrops', value: Math.round(febNovStats.gardrops), color: '#C59B5F' },
    ],
    [febNovStats]
  );

  const creditItem = snapshot.finance.fixedExpenses.find((e) =>
    e.title.toLowerCase().includes('kredi')
  );
  const rentItem = snapshot.finance.fixedExpenses.find((e) =>
    e.title.toLowerCase().includes('kira')
  );
  const salaryItem = snapshot.finance.otherIncome.find((i) =>
    i.title.toLowerCase().includes('maaş')
  );

  return (
    <div className="space-y-6">
      {/* Row 1: Two Signature Executive Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Finans & Nakit Kartı */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#061226] via-[#0B1D3A] to-[#132E59] text-white shadow-lg border border-slate-800/40 min-h-[220px] flex flex-col justify-between">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#C59B5F]/10 blur-2xl pointer-events-none" />
          <div className="relative z-10 p-5 sm:p-6 flex flex-col h-full justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C41E3A] text-[10.5px] font-bold tracking-wider uppercase">
                  <Wallet className="w-3.5 h-3.5" />
                  FİNANSAL ÖZET
                </span>
                <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight">
                  Nakit Akışı &amp; Portföy Durumu
                </h2>
                <p className="mt-1 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  Anlık nakit, platformlardan gelecek tutarlar ve yatırım portföyü özeti.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors border border-white/15"
              >
                <span>Finansa Git</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/15">
              <div>
                <div className="text-[11px] text-slate-300">Anlık Nakit</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {formatTry(snapshot.finance.cashOnHand)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Tamamlanacak</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums text-emerald-300">
                  {formatTry(fin.completableCash)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Gelecek Oyun Parası</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums text-amber-300">
                  {formatTry(fin.pendingTotal)}
                </div>
                {fin.pendingByChannel.pendingCount > 0 && (
                  <div className="text-[10px] text-amber-200/80">
                    {fin.pendingByChannel.pendingCount} satış bekliyor
                  </div>
                )}
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Yatırım</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {formatTry(snapshot.finance.investments.amount)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Envanter & Satış Kartı */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#1C0B16] via-[#2B1020] to-[#0B1D3A] text-white shadow-lg border border-slate-800/40 min-h-[220px] flex flex-col justify-between">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#A81B33]/20 blur-2xl pointer-events-none" />
          <div className="relative z-10 p-5 sm:p-6 flex flex-col h-full justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 text-[10.5px] font-bold tracking-wider uppercase">
                  <Boxes className="w-3.5 h-3.5" />
                  ENVANTER ÖZETİ
                </span>
                <h2 className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight">
                  Sakarya &amp; İzmir Kutu Oyunu Stoğu
                </h2>
                <p className="mt-1 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                  Güncel stok adedi, tahmini getiri değeri ve hızlı satış girişi.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onQuickAddSale}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A81B33] text-xs font-bold shadow transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Satış Ekle</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('inventory')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors border border-white/15"
                >
                  <span>Envanter</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/15">
              <div>
                <div className="text-[11px] text-slate-300">Toplam Adet</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {inv.totalQty} Adet
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Tahmini Değer</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums text-emerald-300">
                  {formatTry(inv.totalValue)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Sakarya</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {inv.sakaryaQty} Adet
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">İzmir</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {inv.izmirQty} Adet
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1.5: Limbigames Kâr Hesaplayıcı */}
      <ProfitCalculatorCard
        inventory={snapshot.inventory}
        invoicesAndCosts={snapshot.invoicesAndCosts}
      />

      {/* Row 2: 6 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4">
        <KpiCard
          title="Toplam Kalan KK Borcu"
          value={formatTry(fin.totalCreditCardDebt)}
          subtitle={`${snapshot.finance.creditCards.filter((c) => !c.isPaid).length} aktif kart`}
          icon={CreditCard}
          accent="crimson"
        />
        <KpiCard
          title={`Kredi (${creditItem?.dueDateLabel || '08.12'})`}
          value={formatTry(creditItem?.amount ?? 0)}
          subtitle={creditItem?.isPaid ? 'Ödendi' : 'Ödenmedi'}
          icon={Landmark}
          accent={creditItem?.isPaid ? 'emerald' : 'amber'}
        />
        <KpiCard
          title={`Kira (${rentItem?.dueDateLabel || '07.12'})`}
          value={formatTry(rentItem?.amount ?? 0)}
          subtitle={rentItem?.isPaid ? 'Ödendi' : 'Sonraki ödeme: 07.12'}
          icon={Landmark}
          accent={rentItem?.isPaid ? 'emerald' : 'navy'}
        />
        <KpiCard
          title="Maaş (05.12)"
          value={formatTry(salaryItem?.amount ?? 0)}
          subtitle={salaryItem?.isReceived ? 'Yattı' : 'Ödenmedi (05.12 Yatacak)'}
          icon={Banknote}
          accent={salaryItem?.isReceived ? 'emerald' : 'navy'}
        />
        <KpiCard
          title="Aralık Ayı Satışı"
          value={formatTry(decComputed?.totalNetAmount ?? 0)}
          subtitle={`Günlük ort. ${formatTry(Math.round(decDailyAvg))}`}
          icon={TrendingUp}
          accent="emerald"
        />
        <KpiCard
          title="Şub–Kas Toplam Ciro"
          value={formatTry(febNovStats.total)}
          subtitle={`En iyi: ${febNovStats.bestMonth} (${formatTry(febNovStats.bestAmount)})`}
          icon={TrendingUp}
          accent="navy"
        />
      </div>

      {/* Row 3: Payment Calendar & Recent Aralık Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upcoming Payments & Income */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Aralık Ödeme &amp; Gelir Takvimi
              </h3>
              <p className="text-xs text-slate-500">Durumu değiştirmek için satıra tıklayın</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-bold text-[#A81B33] hover:underline"
            >
              Tümünü Yönet →
            </button>
          </div>
          <div className="space-y-2">
            {snapshot.finance.otherIncome.map((inc) => (
              <div
                key={inc.id}
                onClick={() => onToggleIncomeReceived(inc.id)}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {inc.isReceived ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-sky-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{inc.title}</div>
                    <div className="text-[11px] text-slate-500">{inc.dueNote}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                    +{formatTry(inc.amount)}
                  </span>
                  <StatusBadge
                    label={inc.isReceived ? 'Yattı' : 'Bekleniyor'}
                    tone={inc.isReceived ? 'emerald' : 'sky'}
                  />
                </div>
              </div>
            ))}

            {snapshot.finance.fixedExpenses.map((exp) => (
              <div
                key={exp.id}
                onClick={() => onToggleExpensePaid(exp.id)}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {exp.isPaid ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{exp.title}</div>
                    <div className="text-[11px] text-slate-500">{exp.statusNote}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                    -{formatTry(exp.amount)}
                  </span>
                  <StatusBadge
                    label={exp.isPaid ? 'Ödendi' : 'Ödenmedi'}
                    tone={exp.isPaid ? 'emerald' : 'amber'}
                  />
                </div>
              </div>
            ))}

            {snapshot.finance.creditCards.map((cc) => (
              <div
                key={cc.id}
                onClick={() => onToggleCreditCardPaid(cc.id)}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {cc.isPaid ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <CreditCard className="w-4 h-4 text-[#A81B33] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{cc.bank}</div>
                    <div className="text-[11px] text-slate-500">
                      Kesim: {cc.cutoffDate} · Son Ödeme: {cc.dueDate}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                    {formatTry(cc.remainingAmount)}
                  </span>
                  <StatusBadge
                    label={cc.isPaid ? 'Ödendi' : 'Açık'}
                    tone={cc.isPaid ? 'emerald' : 'crimson'}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Sales & Info Note */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Aralık 2026 Satış Kayıtları
                </h3>
                <p className="text-xs text-slate-500">
                  Toplam {decComputed?.totalRecords || 0} işlem ·{' '}
                  {formatTry(decComputed?.totalNetAmount || 0)} net
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sales-monthly')}
                className="text-xs font-bold text-[#0B1D3A] hover:underline"
              >
                Tüm Aylar →
              </button>
            </div>
            <div className="space-y-2">
              {(decSheet?.records || []).map((rec) => {
                const isPending = rec.paymentStatus === 'pending';
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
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
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {rec.item}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {rec.day}.12.2026
                        {rec.listPrice ? ` · Liste: ${formatTry(rec.listPrice)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          decSheet && onToggleSalePaymentStatus(decSheet.id, rec.id)
                        }
                        title={
                          isPending
                            ? 'Ödeme geldiyse tıklayın'
                            : 'Bekliyor olarak işaretlemek için tıklayın'
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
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
                      <div className="text-right min-w-[64px]">
                        <div className="text-xs font-extrabold text-emerald-700 tabular-nums">
                          +{formatTry(rec.netAmount)}
                        </div>
                        {rec.ratio ? (
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {formatPct(rec.ratio)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {snapshot.profile.notes && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-900 leading-relaxed">{snapshot.profile.notes}</p>
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Monthly Chart */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {chartTab === 'channels'
                  ? 'Aylık Kanal Bazlı Satışlar (Şubat – Kasım 2026)'
                  : 'Ağustos – Ekim Net Kâr & Maliyet Analizi'}
              </h3>
              <p className="text-xs text-slate-500">
                {chartTab === 'channels'
                  ? 'Dolap, Gardrops ve Sahibinden net girişleri (TL)'
                  : 'Satış geliri, ürün maliyeti ve net kâr karşılaştırması'}
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setChartTab('channels')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  chartTab === 'channels'
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kanal Dağılımı
              </button>
              <button
                type="button"
                onClick={() => setChartTab('profit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  chartTab === 'profit'
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kâr Analizi
              </button>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartTab === 'channels' ? (
                <BarChart
                  key="channels-bar"
                  data={febNovStats.monthlyRows}
                  margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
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
                    cursor={{ fill: 'rgba(11, 29, 58, 0.06)', radius: 6 }}
                    content={<ChartTooltip showTotal />}
                  />
                  <Bar
                    dataKey="Sahibinden"
                    stackId="a"
                    fill="#0B1D3A"
                    isAnimationActive={false}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="Dolap"
                    stackId="a"
                    fill="#A81B33"
                    isAnimationActive={false}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="Gardrops"
                    stackId="a"
                    fill="#C59B5F"
                    isAnimationActive={false}
                    maxBarSize={42}
                  />
                </BarChart>
              ) : (
                <BarChart
                  key="profit-bar"
                  data={profitChartData}
                  margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#64748B' }}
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
                    cursor={{ fill: 'rgba(11, 29, 58, 0.06)', radius: 6 }}
                    content={<ChartTooltip />}
                  />
                  <Bar
                    dataKey="Gelir"
                    fill="#0B1D3A"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="Maliyet"
                    fill="#94A3B8"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="NetKar"
                    name="Net Kâr"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                    maxBarSize={42}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Platform Share Donut */}
        <div
          className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between"
          onMouseLeave={() => setActivePieIndex(null)}
        >
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              Platform Payları (Şub–Kas)
            </h3>
            <p className="text-xs text-slate-500">
              Toplam {formatTryExact(febNovStats.total)} net ciro dağılımı
            </p>
          </div>

          <div className="relative h-[208px] w-full" onMouseLeave={() => setActivePieIndex(null)}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={platformPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  isAnimationActive={false}
                  activeIndex={activePieIndex ?? undefined}
                  activeShape={(props: unknown) => {
                    const p = props as {
                      cx: number;
                      cy: number;
                      innerRadius: number;
                      outerRadius: number;
                      startAngle: number;
                      endAngle: number;
                      fill: string;
                    };
                    return (
                      <Sector
                        cx={p.cx}
                        cy={p.cy}
                        innerRadius={p.innerRadius}
                        outerRadius={p.outerRadius + 5}
                        startAngle={p.startAngle}
                        endAngle={p.endAngle}
                        fill={p.fill}
                      />
                    );
                  }}
                  onMouseEnter={(_, index) => setActivePieIndex(index)}
                  onMouseLeave={() => setActivePieIndex(null)}
                >
                  {platformPieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  isAnimationActive={false}
                  offset={16}
                  wrapperStyle={{ pointerEvents: 'none', outline: 'none' }}
                  content={<ChartTooltip />}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none select-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              {activePieIndex !== null && platformPieData[activePieIndex] ? (
                <>
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                    {platformPieData[activePieIndex].name}
                  </span>
                  <span className="text-sm font-extrabold text-[#0B1D3A] tabular-nums">
                    {formatPct(
                      febNovStats.total > 0
                        ? platformPieData[activePieIndex].value / febNovStats.total
                        : 0
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                    Toplam
                  </span>
                  <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                    {formatTry(febNovStats.total)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {platformPieData.map((p, idx) => {
              const pct = febNovStats.total > 0 ? p.value / febNovStats.total : 0;
              const isActive = activePieIndex === idx;
              return (
                <div
                  key={p.name}
                  onMouseEnter={() => setActivePieIndex(idx)}
                  onMouseLeave={() => setActivePieIndex(null)}
                  className={`flex items-center justify-between text-xs px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                    isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.name}
                  </span>
                  <span className="tabular-nums font-bold text-slate-900">
                    {formatTry(p.value)} ({formatPct(pct)})
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
