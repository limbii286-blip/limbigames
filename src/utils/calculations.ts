import {
  FinanceState,
  InventoryItem,
  InvoiceHeader,
  InvoiceLine,
  InvoicesAndCostsState,
  MonthlySalesSheet,
  SalesChannel,
} from '../types';

export interface FinanceComputed {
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

export function computeFinance(f: FinanceState): FinanceComputed {
  const pendingTotal =
    (Number(f.pendingByChannel.dolap) || 0) +
    (Number(f.pendingByChannel.gardrops) || 0) +
    (Number(f.pendingByChannel.sahibinden) || 0);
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
    const gameCount = overrideCount !== undefined ? overrideCount : rows.length;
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

export interface ComputedInvoiceHeader extends InvoiceHeader {
  goodsCostTry: number;
  totalCostTry: number;
  totalQty: number;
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

  const invoiceHeaders: ComputedInvoiceHeader[] = state.invoices.map((inv) => {
    const rate = Number(inv.exchangeRate) || 0;
    const extra = Number(inv.extraExpense) || 0;
    const totalGel = Number(inv.totalGel) || gelSumByInv.get(inv.invoiceNo) || 0;
    const goodsCostTry = totalGel * rate;
    return {
      ...inv,
      totalGel,
      goodsCostTry,
      totalCostTry: goodsCostTry + extra,
      totalQty: qtyByInv.get(inv.invoiceNo) || 0,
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
