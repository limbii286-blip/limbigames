import type * as XLSXType from 'xlsx';
import { PortalSnapshot } from '../types';
import {
  computeBatchRoi,
  computeFinance,
  computeInventory,
  computeInvoicesAndCosts,
  computeMonthlySheet,
} from './calculations';
import { getWorkshopState } from '../data/defaultWorkshop';

const STYLE_HEADER = {
  fill: { patternType: 'solid', fgColor: { rgb: '0B1D3A' } },
  font: { name: 'Calibri', sz: 10.5, bold: true, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: {
    bottom: { style: 'medium', color: { rgb: 'A81B33' } },
  },
};

const STYLE_TITLE = {
  fill: { patternType: 'solid', fgColor: { rgb: '0B1D3A' } },
  font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'left', vertical: 'center' },
};

function buildSheet(
  XLSX: typeof XLSXType,
  title: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const aoa: (string | number)[][] = [[title], headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const colCount = Math.max(headers.length, 1);

  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }];
  ws['!rows'] = [{ hpt: 28 }, { hpt: 24 }];

  for (let c = 0; c < colCount; c++) {
    const titleRef = XLSX.utils.encode_cell({ r: 0, c });
    if (ws[titleRef]) ws[titleRef].s = STYLE_TITLE;
    const hdrRef = XLSX.utils.encode_cell({ r: 1, c });
    if (ws[hdrRef]) ws[hdrRef].s = STYLE_HEADER;
  }

  ws['!cols'] = headers.map((h, ci) => {
    let maxLen = h.length + 4;
    for (const r of rows.slice(0, 80)) {
      const len = String(r[ci] ?? '').length + 3;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen, 12), 52) };
  });

  return ws;
}

export async function exportLimbigamesWorkbook(snapshot: PortalSnapshot): Promise<void> {
  const mod = await import('xlsx-js-style');
  const XLSX = (mod.default || mod) as typeof XLSXType;
  const wb = XLSX.utils.book_new();

  const fin = computeFinance(snapshot.finance, snapshot.monthlySales);
  const inv = computeInventory(snapshot.inventory);
  const invCosts = computeInvoicesAndCosts(snapshot.invoicesAndCosts);

  // 1. Finans Takibi
  const finRows: (string | number)[][] = [
    ['Anlık Nakit', snapshot.finance.cashOnHand, ''],
    ['Gelecek Para — Dolap', fin.pendingByChannel.dolap, 'Aralık satışlarından otomatik'],
    ['Gelecek Para — Gardrops', fin.pendingByChannel.gardrops, 'Aralık satışlarından otomatik'],
    ['Gelecek Para — Sahibinden', fin.pendingByChannel.sahibinden, 'Aralık satışlarından otomatik'],
    ['Toplam Gelecek Para', fin.pendingTotal, ''],
    ['Tamamlanacak Nakit', fin.completableCash, ''],
    ['Yatırım', snapshot.finance.investments.amount, snapshot.finance.investments.note],
    ...snapshot.finance.otherIncome.map((i) => [i.title, i.amount, i.dueNote]),
    ...snapshot.finance.fixedExpenses.map((e) => [e.title, e.amount, e.statusNote]),
    ...snapshot.finance.creditCards.map((c) => [
      c.bank,
      c.remainingAmount,
      `Kesim: ${c.cutoffDate} | Son Ödeme: ${c.dueDate}`,
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(XLSX, 'Limbigames — Finans Takibi', ['Kalem', 'Tutar (TL)', 'Not / Tarih'], finRows),
    'Finans Takibi'
  );

  // 2. Envanter
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      `Limbigames — Envanter (${inv.totalQty} Adet / ${inv.totalValue} TL)`,
      ['Lokasyon', 'Oyun', 'Adet', 'Tahmini Getiri (TL)'],
      snapshot.inventory.map((i) => [i.location, i.game, i.qty, i.estimatedRevenue])
    ),
    'Envanter'
  );

  // 3. İlan Metinleri
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — İlan Metinleri',
      ['No', 'Oyun Adı', 'İlan Metni'],
      snapshot.listings.map((l) => [l.no, l.game, l.description])
    ),
    'İlan Metinleri'
  );

  // 4. Kanal Fiyatları
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Kanal Bazlı Satış Fiyatları',
      [
        'Oyun',
        'Dolap %100',
        'Dolap %150',
        'Dolap %200',
        'Dolap %250',
        'Dolap %300',
        'Gardrops %100',
        'Gardrops %150',
        'Gardrops %200',
        'Gardrops %250',
        'Gardrops %300',
        'Sahibinden %100',
        'Sahibinden %150',
        'Sahibinden %200',
        'Sahibinden %250',
        'Sahibinden %300',
        'Piyasa',
      ],
      snapshot.channelPricing.map((p) => [
        p.game,
        ...p.dolap,
        ...p.gardrops,
        ...p.sahibinden,
        p.marketPrice,
      ])
    ),
    'Kanal Fiyatları'
  );

  // 5. Satış Özeti
  const orderedMonths = [...snapshot.monthlySales].sort((a, b) => a.id.localeCompare(b.id));
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Aylık Satış Özeti (2026)',
      ['Ay', 'Dolap (TL)', 'Gardrops (TL)', 'Sahibinden (TL)', 'Toplam (TL)', 'Kaynak'],
      orderedMonths.map((m) => {
        const c = computeMonthlySheet(m);
        return [
          m.monthName,
          c.byChannel.Dolap.netTotal,
          c.byChannel.Gardrops.netTotal,
          c.byChannel.Sahibinden.netTotal,
          c.totalNetAmount,
          m.sourceLabel,
        ];
      })
    ),
    'Satış Özeti'
  );

  // 6. Oyun Maliyeti
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Oyun Başı Ortalama Maliyet',
      ['Oyun', 'Alınan Adet', 'Toplam Maliyet (TL)', 'Ort. Birim Maliyet (TL)', 'Kaynak'],
      invCosts.gameAvgCosts.map((g) => [
        g.game,
        g.totalQty,
        Number(g.totalCostTry.toFixed(2)),
        Number(g.avgUnitCostTry.toFixed(2)),
        g.note || g.source,
      ])
    ),
    'Oyun Maliyeti'
  );

  // 7. Aylık Satış Kayıtları
  const allSalesRows: (string | number)[][] = [];
  for (const m of orderedMonths) {
    for (const r of m.records) {
      allSalesRows.push([
        `${m.monthName} ${m.year}`,
        r.channel,
        r.day,
        r.item,
        r.listPrice ?? '',
        r.netAmount ?? '',
        r.note || '',
      ]);
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Aylık Satış Kayıtları (Şub–Ara 2026)',
      ['Ay', 'Kanal', 'Gün', 'Oyun / İşlem', 'Liste / Yöntem', 'Cebime Giren (TL)', 'Not'],
      allSalesRows
    ),
    'Aylık Satış Kayıtları'
  );

  // 8. Satış Maliyetleri
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Satış Bazında Maliyet ve Kâr',
      ['Ay', 'Kanal', 'Gün', 'Oyun / İşlem', 'Adet', 'Cebime Giren', 'Maliyet', 'Kâr', 'Not'],
      snapshot.profitAnalysis.saleCostRows.map((r) => [
        r.month,
        r.channel,
        r.day,
        r.item,
        r.qty,
        r.netAmount,
        Number(r.cost.toFixed(2)),
        Number(r.profit.toFixed(2)),
        r.note,
      ])
    ),
    'Satış Maliyetleri'
  );

  // 9. Fatura Maliyetleri
  const invRows: (string | number)[][] = [
    ...invCosts.invoiceHeaders.map((h) => [
      h.invoiceNo,
      h.date,
      'FATURA ÖZET',
      h.totalQty,
      h.totalGel,
      h.exchangeRate,
      Number(h.goodsCostTry.toFixed(2)),
      h.extraExpense,
      Number(h.totalCostTry.toFixed(2)),
    ]),
    ...invCosts.invoiceLines.map((l) => [
      l.invoiceNo,
      '',
      l.game,
      l.qty,
      l.totalGel,
      '',
      Number(l.goodsCostTry.toFixed(2)),
      Number(l.extraShareTry.toFixed(2)),
      Number(l.totalCostTry.toFixed(2)),
    ]),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Fatura Maliyetleri (GEL → TL)',
      [
        'Fatura No',
        'Tarih',
        'Oyun / Tür',
        'Adet',
        'Tutar (GEL)',
        'Kur (TL/GEL)',
        'Mal Bedeli (TL)',
        'Ek Masraf / Pay (TL)',
        'Toplam Maliyet (TL)',
      ],
      invRows
    ),
    'Fatura Maliyetleri'
  );

  // 10. Sefer Yatırımları (Parti Bazlı Geri Dönüş)
  const batchRoi = computeBatchRoi(snapshot.invoicesAndCosts, snapshot.monthlySales);
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Sefer Yatırımları (Parti Bazlı Geri Dönüş)',
      [
        'Fatura No',
        'Parti',
        'Alış Tarihi',
        'Dönem',
        'Adet',
        'Toplam Maliyet (TL)',
        'Dönem Satış Geliri (TL)',
        'Geri Dönüş (%)',
        'Kalan / Artı (TL)',
        'İlk 15 Gün Geliri (TL)',
        'Amortisman (Gün)',
      ],
      batchRoi.map((b) => [
        b.invoiceNo,
        b.partyTitle,
        b.date,
        b.periodLabel,
        b.totalQty,
        Number(b.totalCostTry.toFixed(2)),
        Number(b.salesRevenue.toFixed(2)),
        Number((b.recoveredRatio * 100).toFixed(2)),
        Number((b.remaining > 0 ? b.remaining : b.netAfterCost).toFixed(2)),
        Number(b.firstWindowRevenue.toFixed(2)),
        b.paybackDays ?? 'Devam ediyor',
      ])
    ),
    'Sefer Yatırımları'
  );

  // 11. Atölye
  const workshop = getWorkshopState(snapshot.invoicesAndCosts);
  const categoryLabels: Record<string, string> = {
    cihaz: 'Cihaz',
    sarf: 'Sarf',
    toner: 'Toner',
    diger: 'Diğer',
  };
  const statusLabels: Record<string, string> = {
    alindi: 'Alındı',
    siparis: 'Sipariş',
    planlandi: 'Planlandı',
  };
  XLSX.utils.book_append_sheet(
    wb,
    buildSheet(
      XLSX,
      'Limbigames — Atölye (Üretim, Maliyet & Taksitler)',
      [
        'Ürün',
        'Kategori',
        'Satıcı',
        'Durum',
        'Adet',
        'Birim Fiyat (TL)',
        'Toplam (TL)',
        'Taksit',
        'Aylık Taksit (TL)',
        'Ödenen Taksit',
        'Kalan Borç (TL)',
        'Not',
      ],
      workshop.items.map((item) => {
        const inst = Math.max(1, item.installments || 1);
        const monthly = item.totalPrice / inst;
        const paid = Math.min(inst, Math.max(0, item.paidInstallments || 0));
        const remaining = inst > 1 ? Math.max(0, item.totalPrice - monthly * paid) : item.status === 'planlandi' ? item.totalPrice : 0;
        return [
          item.name,
          categoryLabels[item.category] || item.category,
          item.vendor,
          statusLabels[item.status] || item.status,
          item.qty,
          Number(item.unitPrice.toFixed(2)),
          Number(item.totalPrice.toFixed(2)),
          inst > 1 ? `${inst} Taksit` : 'Peşin',
          Number(monthly.toFixed(2)),
          `${paid}/${inst}`,
          Number(remaining.toFixed(2)),
          item.note || '',
        ];
      })
    ),
    'Atölye'
  );

  XLSX.writeFile(
    wb,
    `Limbigames-Kontrol-Paneli-${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
