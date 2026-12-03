import React, { useMemo, useState } from 'react';
import { TrendingUp, Award, Layers, Info } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { MonthlySalesSheet, SalesChannel } from '../types';
import { computeMonthlySheet } from '../utils/calculations';
import { formatPct, formatTry, formatTryExact } from '../utils/format';
import { KpiCard } from '../components/common/KpiCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { ChartTooltip } from '../components/common/ChartTooltip';

interface SalesSummaryViewProps {
  monthlySales: MonthlySalesSheet[];
  notes: string[];
}

export const SalesSummaryView: React.FC<SalesSummaryViewProps> = ({
  monthlySales,
  notes,
}) => {
  const [includeDec, setIncludeDec] = useState(false);

  const summary = useMemo(() => {
    const ordered = [...monthlySales]
      .sort((a, b) => a.id.localeCompare(b.id))
      .filter((m) => includeDec || m.id !== '2026-12');

    let cumulative = 0;
    let prevTotal: number | null = null;
    let dolapTotal = 0;
    let gardropsTotal = 0;
    let sahibindenTotal = 0;

    const rows = ordered.map((sheet) => {
      const c = computeMonthlySheet(sheet);
      const dolap = c.byChannel.Dolap.netTotal;
      const gardrops = c.byChannel.Gardrops.netTotal;
      const sahibinden = c.byChannel.Sahibinden.netTotal;
      const total = c.totalNetAmount;
      cumulative += total;
      const mom = prevTotal && prevTotal > 0 ? (total - prevTotal) / prevTotal : null;
      prevTotal = total;

      dolapTotal += dolap;
      gardropsTotal += gardrops;
      sahibindenTotal += sahibinden;

      return {
        id: sheet.id,
        monthName: sheet.monthName,
        dolap,
        gardrops,
        sahibinden,
        total,
        mom,
        cumulative,
        sourceLabel: sheet.sourceLabel,
      };
    });

    const grandTotal = dolapTotal + gardropsTotal + sahibindenTotal;
    const avgMonthly = rows.length > 0 ? grandTotal / rows.length : 0;

    const bestRow = rows.reduce(
      (best, r) => (r.total > best.total ? r : best),
      rows[0] || { monthName: '—', total: 0 }
    );

    const channels: Array<{
      name: SalesChannel;
      total: number;
      share: number;
      avg: number;
      bestMonth: string;
      bestVal: number;
    }> = (['Dolap', 'Gardrops', 'Sahibinden'] as SalesChannel[]).map((ch) => {
      const key = ch.toLowerCase() as 'dolap' | 'gardrops' | 'sahibinden';
      const total = ch === 'Dolap' ? dolapTotal : ch === 'Gardrops' ? gardropsTotal : sahibindenTotal;
      let bestMonth = '—';
      let bestVal = 0;
      for (const r of rows) {
        if (r[key] > bestVal) {
          bestVal = r[key];
          bestMonth = r.monthName;
        }
      }
      return {
        name: ch,
        total,
        share: grandTotal > 0 ? total / grandTotal : 0,
        avg: rows.length > 0 ? total / rows.length : 0,
        bestMonth,
        bestVal,
      };
    });

    const topChannel = [...channels].sort((a, b) => b.total - a.total)[0];

    return {
      rows,
      grandTotal,
      avgMonthly,
      bestRow,
      channels,
      topChannel,
      dolapTotal,
      gardropsTotal,
      sahibindenTotal,
    };
  }, [monthlySales, includeDec]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Tiflis Sonrası Satış Özeti ({includeDec ? 'Şubat – Aralık 2026' : 'Şubat – Kasım 2026'})
          </h2>
          <p className="text-xs text-slate-500">
            Banka ekstresi (Şub–Tem) ve satış kayıtları (Ağu–Ara) birleşik analizi
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDec}
            onChange={(e) => setIncludeDec(e.target.checked)}
            className="rounded border-slate-300"
          />
          Devam eden Aralık ayını dahil et
        </label>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Toplam Satış"
          value={formatTryExact(summary.grandTotal)}
          subtitle={`${summary.rows.length} aylık toplam`}
          icon={TrendingUp}
          accent="navy"
        />
        <KpiCard
          title="Aylık Ortalama"
          value={formatTryExact(summary.avgMonthly)}
          subtitle="Ay başına net giriş"
          icon={Layers}
          accent="emerald"
        />
        <KpiCard
          title="En İyi Ay"
          value={summary.bestRow.monthName}
          subtitle={formatTryExact(summary.bestRow.total)}
          icon={Award}
          accent="crimson"
        />
        <KpiCard
          title="En Güçlü Platform"
          value={summary.topChannel?.name || '—'}
          subtitle={`${formatPct(summary.topChannel?.share || 0)} pay`}
          icon={Award}
          accent="amber"
        />
      </div>

      {/* Cumulative Area Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-extrabold text-slate-900 mb-3">
          Kümülatif Ciro Büyümesi (TL)
        </h3>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={summary.rows}
              margin={{ top: 12, right: 20, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="limbiCumulativeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0B1D3A" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#0B1D3A" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="monthName"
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
              <Area
                type="monotone"
                dataKey="cumulative"
                name="Kümülatif"
                stroke="#0B1D3A"
                fill="url(#limbiCumulativeGrad)"
                fillOpacity={1}
                strokeWidth={2.5}
                isAnimationActive={false}
                dot={{ r: 3.5, fill: '#0B1D3A', stroke: '#FFFFFF', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#A81B33', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Ay Ay Satışlar Tablosu */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-extrabold text-slate-900">Ay Ay Satışlar (TL)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Ay</th>
                <th className="px-4 py-3 text-right">Dolap</th>
                <th className="px-4 py-3 text-right">Gardrops</th>
                <th className="px-4 py-3 text-right">Sahibinden</th>
                <th className="px-4 py-3 text-right">Toplam</th>
                <th className="px-4 py-3 text-right">Önceki Aya Göre</th>
                <th className="px-4 py-3 text-right">Kümülatif</th>
                <th className="px-4 py-3">Veri Kaynağı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-bold text-slate-900">{r.monthName}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatTryExact(r.dolap)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatTryExact(r.gardrops)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatTryExact(r.sahibinden)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-extrabold text-[#0B1D3A] tabular-nums">
                    {formatTryExact(r.total)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                      r.mom === null
                        ? 'text-slate-400'
                        : r.mom >= 0
                        ? 'text-emerald-700'
                        : 'text-[#A81B33]'
                    }`}
                  >
                    {r.mom === null ? '—' : `${r.mom >= 0 ? '+' : ''}${formatPct(r.mom)}`}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                    {formatTryExact(r.cumulative)}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge
                      label={r.sourceLabel}
                      tone={r.sourceLabel.includes('Banka') ? 'slate' : 'emerald'}
                    />
                  </td>
                </tr>
              ))}
              <tr className="bg-[#0B1D3A]/5 font-extrabold text-slate-900">
                <td className="px-4 py-3">TOPLAM</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatTryExact(summary.dolapTotal)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatTryExact(summary.gardropsTotal)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatTryExact(summary.sahibindenTotal)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-[#0B1D3A]">
                  {formatTryExact(summary.grandTotal)}
                </td>
                <td colSpan={3} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Platform Özeti */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-extrabold text-slate-900">Platform Özeti</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3 text-right">Toplam (TL)</th>
                <th className="px-4 py-3 text-right">Pay (%)</th>
                <th className="px-4 py-3 text-right">Aylık Ortalama</th>
                <th className="px-4 py-3">En İyi Ay</th>
                <th className="px-4 py-3 text-right">En İyi Ay Tutarı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.channels.map((c) => (
                <tr key={c.name} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">{c.name}</td>
                  <td className="px-4 py-3 text-right font-extrabold tabular-nums">
                    {formatTryExact(c.total)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0B1D3A]">
                    {formatPct(c.share)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatTryExact(c.avg)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{c.bestMonth}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700 font-bold">
                    {formatTry(c.bestVal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Notlar */}
      {notes.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
            <Info className="w-4 h-4 text-[#0B1D3A]" />
            <span>Notlar ve Varsayımlar</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
