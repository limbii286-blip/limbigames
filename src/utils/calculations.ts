import {
  FinanceState,
  InventoryItem,
  InvoiceHeader,
  InvoiceLine,
  InvoicesAndCostsState,
  MonthlySalesSheet,
  SalesChannel,
} from '../types';

export interface PendingSalesByChannel {
  dolap: number;
  gardrops: number;
  sahibinden: number;
  total: number;
  pendingCount: number;
}

export function computePendingSalesFromMonthly(
  monthlySales: MonthlySalesSheet[],
  monthId = '2026-12'
): PendingSalesByChannel {
  const sheet = monthlySales.find((m) => m.id === monthId);
  let dolap = 0;
  let gardrops = 0;
  let sahibinden = 0;
  let pendingCount = 0;

  if (sheet) {
    for (const r of sheet.records) {
      if (r.paymentStatus === 'pending' && r.netAmount !== null && r.netAmount !== undefined) {
        const amt = Number(r.netAmount) || 0;
        if (r.channel === 'Dolap') dolap += amt;
        else if (r.channel === 'Gardrops') gardrops += amt;
        else if (r.channel === 'Sahibinden') sahibinden += amt;
        pendingCount += 1;
      }
    }
  }

  return {
    dolap,
    gardrops,
    sahibinden,
    total: dolap + gardrops + sahibinden,
    pendingCount,
  };
}

export interface FinanceComputed {
  pendingByChannel: PendingSalesByChannel;
  pendingTotal: number;
  completableCash: number;
  totalCreditCardDebt: number;
  unpaidCreditCardDebt: number;
  totalFixedExpenses: number;
  unpaidFixedExpenses: number;
  expectedIncomeTotal: number;
  netLiquidAfterBills: number;
  totalPortfolioAndCash: number;
}

export function computeFinance(
  f: FinanceState,
  monthlySales?: MonthlySalesSheet[]
): FinanceComputed {
  const pendingByChannel: PendingSalesByChannel = monthlySales
    ? computePendingSalesFromMonthly(monthlySales, '2026-12')
    : {
        dolap: Number(f.pendingByChannel.dolap) || 0,
        gardrops: Number(f.pendingByChannel.gardrops) || 0,
        sahibinden: Number(f.pendingByChannel.sahibinden) || 0,
        total:
          (Number(f.pendingByChannel.dolap) || 0) +
          (Number(f.pendingByChannel.gardrops) || 0) +
          (Number(f.pendingByChannel.sahibinden) || 0),
        pendingCount: 0,
      };
  const pendingTotal = pendingByChannel.total;
  const cashOnHand = Number(f.cashOnHand) || 0;
  const completableCash = cashOnHand + pendingTotal;

  const totalCreditCardDebt = f.creditCards.reduce(
    (sum, c) => sum + (Number(c.remainingAmount) || 0),
    0
  );
  const unpaidCreditCardDebt = f.creditCards
    .filter((c) => !c.isPaid)
    .reduce((sum, c) => sum + (Number(c.remainingAmount) || 0), 0);

  const totalFixedExpenses = f.fixedExpenses.reduce(
    (sum, x) => sum + (Number(x.amount) || 0),
    0
  );
  const unpaidFixedExpenses = f.fixedExpenses
    .filter((x) => !x.isPaid)
    .reduce((sum, x) => sum + (Number(x.amount) || 0), 0);

  const expectedIncomeTotal = f.otherIncome
    .filter((x) => !x.isReceived)
    .reduce((sum, x) => sum + (Number(x.amount) || 0), 0);

  const investments = Number(f.investments.amount) || 0;
  const netLiquidAfterBills =
    completableCash + expectedIncomeTotal - unpaidCreditCardDebt - unpaidFixedExpenses;
  const totalPortfolioAndCash = completableCash + investments;

  return {
    pendingByChannel,
    pendingTotal,
    completableCash,
    totalCreditCardDebt,
    unpaidCreditCardDebt,
    totalFixedExpenses,
    unpaidFixedExpenses,
    expectedIncomeTotal,
    netLiquidAfterBills,
    totalPortfolioAndCash,
  };
}

export interface InventoryComputed {
  totalQty: number;
  totalValue: number;
  sakaryaQty: number;
  sakaryaValue: number;
  izmirQty: number;
  izmirValue: number;
}

export function computeInventory(items: InventoryItem[]): InventoryComputed {
  let sakaryaQty = 0;
  let sakaryaValue = 0;
  let izmirQty = 0;
  let izmirValue = 0;

  for (const it of items) {
    const q = Number(it.qty) || 0;
    const v = Number(it.estimatedRevenue) || 0;
    if (it.location === 'Sakarya') {
      sakaryaQty += q;
      sakaryaValue += v;
    } else {
      izmirQty += q;
      izmirValue += v;
    }
  }

  return {
    totalQty: sakaryaQty + izmirQty,
    totalValue: sakaryaValue + izmirValue,
    sakaryaQty,
    sakaryaValue,
    izmirQty,
    izmirValue,
  };
}

export interface ChannelSheetSummary {
  channel: SalesChannel;
  recordCount: number;
  gameCount: number;
  listTotal: number;
  netTotal: number;
  ratio: number;
}

export interface MonthlySheetComputed {
  byChannel: Record<SalesChannel, ChannelSheetSummary>;
  totalRecords: number;
  totalGames: number;
  totalListPrice: number;
  totalNetAmount: number;
  overallRatio: number;
}

export function computeMonthlySheet(sheet: MonthlySalesSheet): MonthlySheetComputed {
  const channels: SalesChannel[] = ['Dolap', 'Gardrops', 'Sahibinden'];
  const byChannel = {} as Record<SalesChannel, ChannelSheetSummary>;

  let totalRecords = 0;
  let totalGames = 0;
  let totalListPrice = 0;
  let totalNetAmount = 0;

  for (const ch of channels) {
    const rows = sheet.records.filter(
      (r) => r.channel === ch && r.netAmount !== null && r.netAmount !== undefined
    );
    const netTotal = rows.reduce((s, r) => s + (Number(r.netAmount) || 0), 0);
    const listTotal = rows.reduce((s, r) => s + (Number(r.listPrice) || 0), 0);
    const overrideCount = sheet.channelGameCountOverrides?.[ch];
    const gameCount =
      overrideCount !== undefined
        ? overrideCount
        : rows.reduce((s, r) => s + (Number(r.gameCount) || 1), 0);
    const ratio = listTotal > 0 ? netTotal / listTotal : 0;

    byChannel[ch] = {
      channel: ch,
      recordCount: rows.length,
      gameCount,
      listTotal,
      netTotal,
      ratio,
    };

    totalRecords += rows.length;
    totalGames += gameCount;
    totalListPrice += listTotal;
    totalNetAmount += netTotal;
  }

  return {
    byChannel,
    totalRecords,
    totalGames,
    totalListPrice,
    totalNetAmount,
    overallRatio: totalListPrice > 0 ? totalNetAmount / totalListPrice : 0,
  };
}

export function getTripOrdinalTr(n: number): string {
  const names: Record<number, string> = {
    1: 'Birinci Sefer',
    2: 'İkinci Sefer',
    3: 'Üçüncü Sefer',
    4: 'Dördüncü Sefer',
    5: 'Beşinci Sefer',
    6: 'Altıncı Sefer',
    7: 'Yedinci Sefer',
    8: 'Sekizinci Sefer',
    9: 'Dokuzuncu Sefer',
    10: 'Onuncu Sefer',
  };
  return names[n] || `${n}. Sefer`;
}

export interface ComputedInvoiceHeader extends InvoiceHeader {
  goodsCostTry: number;
  totalCostTry: number;
  totalQty: number;
  tripNumber: number;
  tripOrdinalTr: string;
  tripNameTr: string;
}

export interface ComputedInvoiceLine extends InvoiceLine {
  goodsCostTry: number;
  extraShareTry: number;
  totalCostTry: number;
  unitCostTry: number;
}

export interface ComputedGameAvgCost {
  game: string;
  totalQty: number;
  totalCostTry: number;
  avgUnitCostTry: number;
  source: string;
  note?: string;
}

export function computeInvoicesAndCosts(state: InvoicesAndCostsState): {
  invoiceHeaders: ComputedInvoiceHeader[];
  invoiceLines: ComputedInvoiceLine[];
  gameAvgCosts: ComputedGameAvgCost[];
  totals: {
    totalGel: number;
    goodsCostTry: number;
    extraExpenseTry: number;
    totalCostTry: number;
    totalQty: number;
  };
} {
  const headerMap = new Map<string, InvoiceHeader>();
  for (const inv of state.invoices) {
    headerMap.set(inv.invoiceNo, inv);
  }

  const qtyByInv = new Map<string, number>();
  const gelSumByInv = new Map<string, number>();
  for (const line of state.lines) {
    qtyByInv.set(line.invoiceNo, (qtyByInv.get(line.invoiceNo) || 0) + (Number(line.qty) || 0));
    gelSumByInv.set(
      line.invoiceNo,
      (gelSumByInv.get(line.invoiceNo) || 0) + (Number(line.totalGel) || 0)
    );
  }

  const sortedRaw = [...state.invoices].sort((a, b) => {
    const ao = a.tripOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.tripOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.date.localeCompare(b.date);
  });

  const invoiceHeaders: ComputedInvoiceHeader[] = sortedRaw.map((inv, idx) => {
    const rate = Number(inv.exchangeRate) || 0;
    const extra = Number(inv.extraExpense) || 0;
    const totalGel = Number(inv.totalGel) || gelSumByInv.get(inv.invoiceNo) || 0;
    const goodsCostTry = totalGel * rate;
    const tripNumber = inv.tripOrder ?? idx + 1;
    return {
      ...inv,
      totalGel,
      goodsCostTry,
      totalCostTry: goodsCostTry + extra,
      totalQty: qtyByInv.get(inv.invoiceNo) || 0,
      tripNumber,
      tripOrdinalTr: `${tripNumber}. Sefer`,
      tripNameTr: getTripOrdinalTr(tripNumber),
    };
  });

  const computedHeaderMap = new Map(invoiceHeaders.map((h) => [h.invoiceNo, h]));

  const invoiceLines: ComputedInvoiceLine[] = state.lines.map((line) => {
    const inv = computedHeaderMap.get(line.invoiceNo);
    const rate = inv ? inv.exchangeRate : 0;
    const extra = inv ? inv.extraExpense : 0;
    const invGel = inv && inv.totalGel > 0 ? inv.totalGel : 1;
    const goodsCostTry = (Number(line.totalGel) || 0) * rate;
    const extraShareTry = extra * ((Number(line.totalGel) || 0) / invGel);
    const totalCostTry = goodsCostTry + extraShareTry;
    const qty = Number(line.qty) || 1;
    return {
      ...line,
      goodsCostTry,
      extraShareTry,
      totalCostTry,
      unitCostTry: totalCostTry / qty,
    };
  });

  const gameAgg = new Map<string, { qty: number; cost: number }>();
  for (const line of invoiceLines) {
    const prev = gameAgg.get(line.game) || { qty: 0, cost: 0 };
    prev.qty += Number(line.qty) || 0;
    prev.cost += line.totalCostTry;
    gameAgg.set(line.game, prev);
  }

  const gameAvgCosts: ComputedGameAvgCost[] = Array.from(gameAgg.entries())
    .sort((a, b) => a[0].localeCompare(b[0], 'tr'))
    .map(([game, agg]) => ({
      game,
      totalQty: agg.qty,
      totalCostTry: agg.cost,
      avgUnitCostTry: agg.qty > 0 ? agg.cost / agg.qty : 0,
      source: 'Fatura',
    }));

  for (const m of state.manualGameCosts) {
    gameAvgCosts.push({
      game: m.game,
      totalQty: 0,
      totalCostTry: 0,
      avgUnitCostTry: Number(m.unitCost) || 0,
      source: 'Manuel',
      note: m.note,
    });
  }

  const totals = invoiceHeaders.reduce(
    (acc, h) => ({
      totalGel: acc.totalGel + h.totalGel,
      goodsCostTry: acc.goodsCostTry + h.goodsCostTry,
      extraExpenseTry: acc.extraExpenseTry + h.extraExpense,
      totalCostTry: acc.totalCostTry + h.totalCostTry,
      totalQty: acc.totalQty + h.totalQty,
    }),
    { totalGel: 0, goodsCostTry: 0, extraExpenseTry: 0, totalCostTry: 0, totalQty: 0 }
  );

  return { invoiceHeaders, invoiceLines, gameAvgCosts, totals };
}

// ============================================================================
// Sefer (Satın Alma) Bazlı Yatırım Geri Dönüş Analizi
// ============================================================================

export interface BatchSaleEntry {
  date: string; // YYYY-MM-DD
  channel: SalesChannel;
  item: string;
  netAmount: number;
}

export interface BatchRoiComputed {
  invoiceNo: string;
  tripNumber: number;
  tripOrdinalTr: string;
  tripNameTr: string;
  tripNote: string;
  category: 'amorti' | 'kismi' | 'aktif';
  partyTitle: string;
  date: string;
  nextDate: string | null;
  periodStart: string;
  periodEnd: string | null;
  periodLabel: string;
  totalGel: number;
  exchangeRate: number;
  goodsCostTry: number;
  extraExpense: number;
  totalCostTry: number;
  totalQty: number;
  gameCount: number;
  salesRevenue: number;
  salesCount: number;
  recoveredRatio: number;
  remaining: number;
  netAfterCost: number;
  paybackDate: string | null;
  paybackDays: number | null;
  firstWindowLabel: string;
  firstWindowRevenue: number;
  firstWindowRatio: number;
  firstWindowRemaining: number;
  byChannel: Record<SalesChannel, number>;
  cumulativeSeries: Array<{ date: string; label: string; fullName: string; cumulative: number; cost: number }>;
  lines: Array<{ game: string; qty: number; totalGel: number; totalCostTry: number; unitCostTry: number }>;
  isOpen: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function diffDays(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00`).getTime();
  const db = new Date(`${b}T00:00:00`).getTime();
  return Math.round((db - da) / 86400000);
}

export function formatIsoTr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export function collectDatedSales(monthlySales: MonthlySalesSheet[]): BatchSaleEntry[] {
  const out: BatchSaleEntry[] = [];
  for (const sheet of monthlySales) {
    for (const r of sheet.records) {
      const dayNum = Number(String(r.day).trim());
      if (!dayNum || Number.isNaN(dayNum)) continue;
      if (r.netAmount === null || r.netAmount === undefined) continue;
      out.push({
        date: `${sheet.id}-${pad2(dayNum)}`,
        channel: r.channel,
        item: r.item,
        netAmount: Number(r.netAmount) || 0,
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Her satın alma seferi için yatırım geri dönüşünü hesaplar.
 * Dönem: sefer tarihinden sonraki gün → bir sonraki sefer tarihi (dahil).
 * Son sefer için dönem bugüne kadar açıktır.
 */
export function computeBatchRoi(
  invoicesAndCosts: InvoicesAndCostsState,
  monthlySales: MonthlySalesSheet[]
): BatchRoiComputed[] {
  const { invoiceHeaders, invoiceLines } = computeInvoicesAndCosts(invoicesAndCosts);
  const sales = collectDatedSales(monthlySales);
  const sorted = [...invoiceHeaders].sort((a, b) => a.date.localeCompare(b.date));
  const lastSaleDate = sales.length > 0 ? sales[sales.length - 1].date : null;

  return sorted.map((inv, idx) => {
    const next = sorted[idx + 1];
    const nextDate = next ? next.date : null;
    const periodStart = addDays(inv.date, 1);
    const periodEnd = nextDate;
    const isOpen = !nextDate;

    const windowSales = sales.filter(
      (s) => s.date >= periodStart && (periodEnd === null || s.date <= periodEnd)
    );

    const byChannel: Record<SalesChannel, number> = { Dolap: 0, Gardrops: 0, Sahibinden: 0 };
    let cumulative = 0;
    let paybackDate: string | null = null;
    const dailyMap = new Map<string, number>();

    for (const s of windowSales) {
      byChannel[s.channel] += s.netAmount;
      dailyMap.set(s.date, (dailyMap.get(s.date) || 0) + s.netAmount);
    }

    const cumulativeSeries: BatchRoiComputed['cumulativeSeries'] = [
      {
        date: inv.date,
        label: formatIsoTr(inv.date).slice(0, 5),
        fullName: `${formatIsoTr(inv.date)} (Alış Tarihi)`,
        cumulative: 0,
        cost: Math.round(inv.totalCostTry),
      },
    ];
    for (const [date, amount] of Array.from(dailyMap.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    )) {
      cumulative += amount;
      if (!paybackDate && cumulative >= inv.totalCostTry) paybackDate = date;
      cumulativeSeries.push({
        date,
        label: formatIsoTr(date).slice(0, 5),
        fullName: formatIsoTr(date),
        cumulative: Math.round(cumulative),
        cost: Math.round(inv.totalCostTry),
      });
    }

    const salesRevenue = cumulative;
    const ratio = inv.totalCostTry > 0 ? salesRevenue / inv.totalCostTry : 0;

    // İlk 15 gün (erken hız) penceresi: alıştan sonraki gün → +17 gün (örn. 14.10 → 15–31 Ekim)
    const firstWindowStart = periodStart;
    const plus17 = addDays(inv.date, 17);
    const firstWindowEnd = nextDate && nextDate < plus17 ? nextDate : plus17;
    const firstWindowSales = sales.filter(
      (s) => s.date >= firstWindowStart && s.date <= firstWindowEnd
    );
    const firstWindowRevenue = firstWindowSales.reduce((sum, s) => sum + s.netAmount, 0);
    const firstWindowRatio = inv.totalCostTry > 0 ? firstWindowRevenue / inv.totalCostTry : 0;
    const firstWindowRemaining = Math.max(0, inv.totalCostTry - firstWindowRevenue);
    const firstWindowLabel = `${formatIsoTr(firstWindowStart).slice(0, 5)}–${formatIsoTr(
      firstWindowEnd
    ).slice(0, 5)} (İlk 15 gün)`;

    const partyDateLabel = new Date(`${inv.date}T00:00:00`).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
    });
    const partyTitle = `${inv.tripOrdinalTr} · ${partyDateLabel}`;
    const category: BatchRoiComputed['category'] = isOpen
      ? 'aktif'
      : ratio >= 1
      ? 'amorti'
      : 'kismi';

    const lineAgg = new Map<string, { qty: number; totalGel: number; totalCostTry: number }>();
    for (const l of invoiceLines.filter((x) => x.invoiceNo === inv.invoiceNo)) {
      const cur = lineAgg.get(l.game) || { qty: 0, totalGel: 0, totalCostTry: 0 };
      cur.qty += Number(l.qty) || 0;
      cur.totalGel += Number(l.totalGel) || 0;
      cur.totalCostTry += l.totalCostTry;
      lineAgg.set(l.game, cur);
    }
    const lines = Array.from(lineAgg.entries())
      .map(([game, v]) => ({
        game,
        qty: v.qty,
        totalGel: v.totalGel,
        totalCostTry: v.totalCostTry,
        unitCostTry: v.qty > 0 ? v.totalCostTry / v.qty : 0,
      }))
      .sort((a, b) => b.totalCostTry - a.totalCostTry);

    const effectiveEnd = periodEnd || lastSaleDate;
    const periodLabel = `${formatIsoTr(periodStart)} – ${
      periodEnd ? formatIsoTr(periodEnd) : `${formatIsoTr(effectiveEnd)} (devam ediyor)`
    }`;

    return {
      invoiceNo: inv.invoiceNo,
      tripNumber: inv.tripNumber,
      tripOrdinalTr: inv.tripOrdinalTr,
      tripNameTr: inv.tripNameTr,
      tripNote: inv.note || '',
      category,
      partyTitle,
      date: inv.date,
      nextDate,
      periodStart,
      periodEnd,
      periodLabel,
      totalGel: inv.totalGel,
      exchangeRate: inv.exchangeRate,
      goodsCostTry: inv.goodsCostTry,
      extraExpense: inv.extraExpense,
      totalCostTry: inv.totalCostTry,
      totalQty: inv.totalQty,
      gameCount: lines.length,
      salesRevenue,
      salesCount: windowSales.length,
      recoveredRatio: ratio,
      remaining: Math.max(0, inv.totalCostTry - salesRevenue),
      netAfterCost: salesRevenue - inv.totalCostTry,
      paybackDate,
      paybackDays: paybackDate ? diffDays(inv.date, paybackDate) : null,
      firstWindowLabel,
      firstWindowRevenue,
      firstWindowRatio,
      firstWindowRemaining,
      byChannel,
      cumulativeSeries,
      lines,
      isOpen,
    };
  });
}
