import { InvoicesAndCostsState, WorkshopState } from '../types';

export const DEFAULT_WORKSHOP_STATE: WorkshopState = {
  items: [
    {
      id: 'ws-canon-673',
      name: 'Canon i-SENSYS LBP673Cdw Wi-Fi Renkli Lazer Yazıcı',
      category: 'cihaz',
      vendor: 'Amazon TR',
      url: 'https://www.amazon.com.tr/dp/B0B5VJ11Q9',
      qty: 1,
      unitPrice: 18351,
      totalPrice: 18351,
      installments: 9,
      paidInstallments: 0,
      purchaseDate: '2026-12-23',
      status: 'alindi',
      note: '4 başlangıç toneri dahil (1.200 siyah / 1.100 renkli), Kuşe 1-2-3 (200 gr), 50 yaprak düz tepsi, 1200x1200 dpi. Aylık taksit: 2.039 ₺.',
    },
    {
      id: 'ws-leitz-ilam',
      name: 'Leitz iLAM Home Office A4 Laminasyon Cihazı (73680089)',
      category: 'cihaz',
      vendor: 'Amazon TR',
      qty: 1,
      unitPrice: 3250,
      totalPrice: 3250,
      installments: 1,
      paidInstallments: 1,
      purchaseDate: '2026-12-23',
      status: 'alindi',
      note: '80–125 mikron, 3 dk ısınma, sıkışma kurtarma kollu. 100 mikron kuşe için 125 mikron ayarında kullan.',
    },
    {
      id: 'ws-giyotin-gld04',
      name: 'Lamiess YG-GLD-04 Kollu Giyotin (A4 / 32 cm Metal Tabla)',
      category: 'cihaz',
      vendor: 'Lamiess',
      url: 'https://www.lamiess.com/urun/lamiess-yg-gld-04-kollu-giyotin',
      qty: 1,
      unitPrice: 2358.72,
      totalPrice: 2358.72,
      installments: 1,
      paidInstallments: 1,
      purchaseDate: '2026-12-23',
      status: 'alindi',
      note: 'Metal tabla (3 kg), 32 cm kesim boyu, değiştirilebilir paslanmaz çelik bıçak, 1–10 sayfa kapasite. Mıknatıslı kart dayama kılavuzu için uygun.',
    },
    {
      id: 'ws-kose-ydc2',
      name: "Lamiess YD-C2 3'ü 1 Arada El Tipi Köşe Kesme",
      category: 'cihaz',
      vendor: 'Lamiess',
      url: 'https://www.lamiess.com/urun/lamiess-yd-c2-3-u1-arada-el-tipi-kose-kesme-makinesi-2212',
      qty: 1,
      unitPrice: 600,
      totalPrice: 600,
      installments: 1,
      paidInstallments: 1,
      purchaseDate: '2026-12-23',
      status: 'alindi',
      note: 'R4 / R7 / R10 mm köşe yuvarlatma, 100–125 mikron laminasyon uyumlu.',
    },
    {
      id: 'ws-kuse-130',
      name: "Lumi Nevia A4 130 gr Parlak Kuşe Kağıt (250'li Paket)",
      category: 'sarf',
      vendor: 'Hepsiburada / KAĞIT SATIŞ (Çözüm Kağıt)',
      url: 'https://www.hepsiburada.com/nevia-a4-parlak-kuse-130gr-250-adet-pm-HB00000Q8A84',
      qty: 2,
      unitPrice: 318.2,
      totalPrice: 636.4,
      installments: 1,
      paidInstallments: 1,
      purchaseDate: '2026-12-23',
      status: 'alindi',
      note: 'Toplam 500 yaprak (kargo bedava), lazer uyumlu çift yüz parlak kuşe.',
    },
    {
      id: 'ws-lam-100',
      name: "Kraf 100 Mikron A4 Laminasyon Filmi (100'lü Paket)",
      category: 'sarf',
      vendor: 'Kraf',
      qty: 1,
      unitPrice: 472,
      totalPrice: 472,
      installments: 1,
      paidInstallments: 1,
      purchaseDate: '2026-12-23',
      status: 'alindi',
      note: '100 adet A4 film (4,72 ₺/A4, 9 kart/A4 için ~0,52 ₺/kart).',
    },
    {
      id: 'ws-toner-069h',
      name: 'Canon CRG-069H Çipli Muadil Toner (4 Renk · 7.600/5.500 Sayfa)',
      category: 'toner',
      vendor: 'Tonersepeti',
      url: 'https://www.tonersepeti.com.tr',
      qty: 4,
      unitPrice: 1139.57,
      totalPrice: 4558.28,
      installments: 1,
      paidInstallments: 0,
      status: 'planlandi',
      note: 'Siyah/Mavi/Kırmızı/Sarı tekli 1.139,57 ₺. Kutu toneri (~1.200 kart) bittikten sonra alınacak.',
    },
  ],
  unitCostConfig: {
    cardsPerA4: 9,
    laminationPackPrice: 472,
    laminationPackSheets: 100,
    paperPackPrice: 318.2,
    paperPackSheets: 250,
    tonerSetPrice: 4558.28,
    tonerSheetsBalanced: 525,
    tonerSheetsDark: 315,
    useDarkMode: false,
    sellPricePer100Cards: 400,
    monthlyCardTarget: 1500,
  },
  notes: [
    'Canon LBP673Cdw kurulumunda otomatik yazılım (firmware) güncellemesini kapalı tut.',
    '130 gr kuşe kağıt basarken hem yazıcı ekranında hem sürücüde "Kuşe 2 (121–150 gr)" modunu seç.',
    '130 gr kuşede çift taraflı baskı için ön yüzleri basıp 40–50 yapraklık desteyi elle ters çevirerek arka yüzleri bas (otomatik çevirme sadece düz kağıtta aktif).',
    'Leitz iLAM 73680089 cihazında 100 mikron filmi 125 mikron ayarında geçir; sıcak çıkan A4 yaprakları düz ağırlık altında soğut.',
  ],
};

export function getWorkshopState(ic: InvoicesAndCostsState): WorkshopState {
  if (
    ic.workshop &&
    Array.isArray(ic.workshop.items) &&
    ic.workshop.unitCostConfig &&
    Array.isArray(ic.workshop.notes)
  ) {
    const cfg = ic.workshop.unitCostConfig;
    const sellPricePer100Cards =
      typeof cfg.sellPricePer100Cards === 'number'
        ? cfg.sellPricePer100Cards
        : typeof cfg.sellPricePer200Cards === 'number'
          ? Math.round(cfg.sellPricePer200Cards / 2)
          : 400;
    return {
      ...ic.workshop,
      unitCostConfig: {
        ...cfg,
        sellPricePer100Cards,
      },
    };
  }
  return DEFAULT_WORKSHOP_STATE;
}
