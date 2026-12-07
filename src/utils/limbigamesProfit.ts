import { InventoryItem, InvoicesAndCostsState, SalesChannel } from '../types';

export const FIXED_GEL_RATE = 19.3;

export interface LimbigamesGameCostOption {
  game: string;
  pureUnitCostTry: number; // GEL × 19,3 (ek masrafsız — sabit kur)
  unitGel?: number;
  exchangeRate?: number;
  sourceLabel: string;
}

export interface LimbigamesProfitResult {
  platform: SalesChannel;
  salePrice: number;
  unitCost: number;
  commissionRatePct: number;
  commissionAmount: number;
  fixedFee: number;
  totalDeduction: number;
  netIncome: number; // Cebe giren
  profit: number; // Net kâr
  profitMarginPct: number; // (Net kâr / Maliyet) × 100
  ruleSummary: string;
}

interface CatalogSeedEntry {
  game: string;
  unitGel: number;
}

/**
 * Limbigames Tiflis klasöründeki tüm seferlerden (BG3–BG8 fatura ve listeleri)
 * derlenen oyun GEL maliyet kataloğu (tümü sabit 19,3 TL/GEL ile hesaplanır).
 */
const TIFLIS_MASTER_GAME_CATALOG: CatalogSeedEntry[] = [
  // BG8
  { game: '5 Towers', unitGel: 12 },
  { game: 'Art Robbery', unitGel: 20 },
  { game: 'Azul (Replica)', unitGel: 20 },
  { game: 'Bandida (CN)', unitGel: 13 },
  { game: 'Bandido (CN)', unitGel: 13 },
  { game: 'Catan (Replica)', unitGel: 40 },
  { game: 'Citadels', unitGel: 30 },
  { game: 'Deep Sea Adventure', unitGel: 18 },
  { game: 'Dokojong', unitGel: 23 },
  { game: 'Dropolter', unitGel: 25 },
  { game: 'Exploding Kittens', unitGel: 12 },
  { game: 'Exploding Kittens NSFW Edition', unitGel: 12 },
  { game: 'Exploding Kittens Party', unitGel: 23 },
  { game: 'Flip 7', unitGel: 12 },
  { game: 'In a Grove', unitGel: 22 },
  { game: 'Jaipur', unitGel: 30 },
  { game: 'Katan Island', unitGel: 15 },
  { game: 'Kimono Memories', unitGel: 24 },
  { game: 'Magic Number Eleven (CN)', unitGel: 27 },
  { game: 'Maskmen', unitGel: 18 },
  { game: 'Monopoly Naruto Edition', unitGel: 55 },
  { game: 'Monopoly One Piece Edition', unitGel: 55 },
  { game: 'Moving Wild', unitGel: 16 },
  { game: 'Nine Tiles Extreme', unitGel: 15 },
  { game: 'Nine Tiles Panic', unitGel: 20 },
  { game: "Pick 'n Packers", unitGel: 16 },
  { game: 'Piles!', unitGel: 28 },
  { game: 'Rebel Princess', unitGel: 26 },
  { game: 'Rummikub Mini', unitGel: 25 },
  { game: 'Saboteur', unitGel: 16 },
  { game: 'Scout', unitGel: 18 },
  { game: 'Secret Hitler', unitGel: 50 },
  { game: 'Splendor Pokemon Edition', unitGel: 60 },
  { game: 'Spots', unitGel: 30 },
  { game: 'Startups', unitGel: 23 },
  { game: 'The Mind', unitGel: 15 },
  { game: 'Town 77', unitGel: 24 },

  // BG7 (INV-423)
  { game: 'Biss 20', unitGel: 10 },
  { game: 'Cards Against Humanity', unitGel: 30 },
  { game: 'Cluedo Game of Thrones', unitGel: 28 },
  { game: 'Cluedo Harry Potter', unitGel: 30 },
  { game: 'Exploding Kittens Recipes for Disaster', unitGel: 50 },
  { game: 'Heuschrecken Poker', unitGel: 10 },
  { game: 'Moon Adventure', unitGel: 18 },
  { game: 'Schummel Hummel', unitGel: 10 },
  { game: 'Sea Salt & Paper', unitGel: 11 },
  { game: 'Souvenirs from Venice', unitGel: 18 },
  { game: 'Taco Loco', unitGel: 12 },
  { game: 'These Cards Will Get You Drunk', unitGel: 5 },
  { game: 'These Cards Will Get You Drunk Too', unitGel: 5 },
  { game: 'Ticket to Ride (Replica)', unitGel: 35 },
  { game: 'Vegas Strip', unitGel: 25 },
  { game: 'Werewords', unitGel: 21 },

  // BG6 (INV-343)
  { game: 'Dragonrealm', unitGel: 50 },
  { game: 'Dragonwood', unitGel: 35 },
  { game: 'Dumb Ways to Die', unitGel: 25 },
  { game: 'Jungle Speed', unitGel: 35 },
  { game: "Monopoly Game of Thrones Collector's Edition", unitGel: 65 },
  { game: 'Saboteur 20th Anniversary Edition', unitGel: 45 },
  { game: 'Sushi Go Party!', unitGel: 40 },
  { game: 'Tacta', unitGel: 12 },
  { game: 'The Lord of the Rings: The Fellowship of the Ring', unitGel: 30 },
  { game: 'The Lord of the Rings: The Two Towers', unitGel: 40 },

  // BG5 (INV-0265)
  { game: '5211', unitGel: 15 },
  { game: 'Munchkin Rick and Morty', unitGel: 25 },
  { game: 'Patchwork Christmas Edition', unitGel: 25 },
  { game: 'Power Hungry Pets', unitGel: 15 },
  { game: 'Rick and Morty Total Rickall', unitGel: 25 },
  { game: 'Skull King', unitGel: 20 },
  { game: 'Splendor (Replica)', unitGel: 15 },
  { game: 'Splendor Mini Version', unitGel: 30 },

  // BG4 & BG3 (INV-0256 & INV-0270)
  { game: 'A Fake Artist Goes to New York', unitGel: 18 },
  { game: 'Avalon', unitGel: 28 },
  { game: 'Catan 5-6 Player Extension', unitGel: 30 },
  { game: 'Coup', unitGel: 20 },
  { game: 'Dodelido', unitGel: 15 },
  { game: 'Kakerlaken Poker', unitGel: 18 },
  { game: 'Kakerlaken Poker Royal', unitGel: 18 },
  { game: 'Monopoly and Snake & Ladders 2 In 1', unitGel: 15 },
  { game: 'Patchwork', unitGel: 25 },
  { game: 'Rivals for Catan', unitGel: 40 },
];

function normalizeGameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^board\s+game\s+/i, '')
    .replace(/[^a-z0-9çğıöşü]+/gi, '');
}

function stripVariantKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^board\s+game\s+/i, '')
    .replace(/\(cn\)|\(replica\)|edition|collector'?s/gi, '')
    .replace(/[^a-z0-9çğıöşü]+/gi, '');
}

/**
 * Yalnızca Envanterde (qty > 0) bulunan oyunları listeler;
 * tüm GEL maliyetlerini sabit 19,3 TL/GEL üzerinden hesaplar.
 * Düz "Catan" kaydını hariç tutar, yalnızca "Catan (Replica)" (40 GEL) kalır.
 */
export function buildLimbigamesGameCosts(
  state: InvoicesAndCostsState,
  inventory: InventoryItem[]
): LimbigamesGameCostOption[] {
  const exactPool = new Map<string, LimbigamesGameCostOption>();
  const strippedPool = new Map<string, LimbigamesGameCostOption>();

  const registerCost = (opt: LimbigamesGameCostOption) => {
    const exactKey = normalizeGameKey(opt.game);
    const strippedKey = stripVariantKey(opt.game);
    if (!exactPool.has(exactKey)) exactPool.set(exactKey, opt);
    if (strippedKey && !strippedPool.has(strippedKey)) strippedPool.set(strippedKey, opt);
  };

  // 1) Tiflis kataloğu (BG3–BG8 — sabit 19,3 TL/GEL, kesin birim fiyatlar)
  for (const entry of TIFLIS_MASTER_GAME_CATALOG) {
    registerCost({
      game: entry.game,
      pureUnitCostTry: entry.unitGel * FIXED_GEL_RATE,
      unitGel: entry.unitGel,
      exchangeRate: FIXED_GEL_RATE,
      sourceLabel: `${entry.unitGel} GEL × 19,3 ₺`,
    });
  }

  // 2) Katalogda olmayan oyunlar için en güncel fatura satırının birim GEL fiyatı × 19,3 TL/GEL
  const invoiceDateMap = new Map<string, string>();
  for (const inv of state.invoices) {
    invoiceDateMap.set(inv.invoiceNo, inv.date || '');
  }
  const sortedLines = [...state.lines].sort((a, b) => {
    const da = invoiceDateMap.get(a.invoiceNo) || '';
    const db = invoiceDateMap.get(b.invoiceNo) || '';
    return db.localeCompare(da);
  });

  for (const line of sortedLines) {
    if (line.invoiceNo === 'BG1' || line.invoiceNo === 'BG2') continue;
    const unitGel = Number(line.unitGel) || 0;
    if (unitGel <= 0) continue;
    registerCost({
      game: line.game.trim(),
      pureUnitCostTry: unitGel * FIXED_GEL_RATE,
      unitGel,
      exchangeRate: FIXED_GEL_RATE,
      sourceLabel: `${Number(unitGel.toFixed(2))} GEL × 19,3 ₺`,
    });
  }

  // 3) Manuel oyun maliyetleri (yalnızca katalog ve faturada olmayanlar)
  for (const m of state.manualGameCosts) {
    const unitCost = Number(m.unitCost) || 0;
    if (unitCost <= 0) continue;
    registerCost({
      game: m.game.trim(),
      pureUnitCostTry: unitCost,
      sourceLabel: m.note ? `Manuel (${m.note})` : 'Manuel Maliyet',
    });
  }

  // Envanterdeki aktif oyunları (qty > 0) tekilleştir ve maliyetle eşleştir
  const seenInvKeys = new Set<string>();
  const result: LimbigamesGameCostOption[] = [];

  for (const item of inventory) {
    if (!(Number(item.qty) > 0)) continue;
    const rawName = item.game.trim();
    if (!rawName) continue;

    const rawKey = normalizeGameKey(rawName);

    // Düz "Catan" kaydını at, yalnızca "Catan (Replica)" kalsın (40 GEL × 19,3)
    if (rawKey === 'catan') continue;

    const dedupeKey = rawKey === 'catanreplica' ? 'catanreplica' : rawKey;
    if (seenInvKeys.has(dedupeKey)) continue;

    if (dedupeKey === 'catanreplica') {
      const unitGel = 40;
      seenInvKeys.add(dedupeKey);
      result.push({
        game: 'Catan (Replica)',
        pureUnitCostTry: unitGel * FIXED_GEL_RATE,
        unitGel,
        exchangeRate: FIXED_GEL_RATE,
        sourceLabel: `${unitGel} GEL × 19,3 ₺`,
      });
      continue;
    }

    const strippedKey = stripVariantKey(rawName);
    const matched =
      exactPool.get(rawKey) ||
      (strippedKey ? strippedPool.get(strippedKey) : undefined);

    if (!matched) continue;

    seenInvKeys.add(dedupeKey);
    result.push({
      ...matched,
      game: rawName,
    });
  }

  return result.sort((a, b) => a.game.localeCompare(b.game, 'tr'));
}

/**
 * Limbigames 3 Platform Kâr Hesaplama Algoritması:
 * - Sahibinden: ≤1.509 TL → %10 komisyon; ≥1.510 TL → %4 komisyon.
 * - Dolap: Varsayılan %15 komisyon (veya özel %) + 51 TL sabit kesinti.
 * - Gardrops: ≤1.000 TL → %0; 1.001–1.999 TL → %6; ≥2.000 TL → %6 + 10 TL sabit kesinti.
 * - Net Gelir = Satış Fiyatı − Yüzde Komisyonu − Sabit Kesinti
 * - Net Kâr = Net Gelir − Ürün Maliyeti
 * - Kâr Oranı (%) = (Net Kâr / Ürün Maliyeti) × 100
 */
export function calculateLimbigamesProfit(params: {
  platform: SalesChannel;
  salePrice: number;
  unitCost: number;
  dolapCommissionPct?: number;
}): LimbigamesProfitResult {
  const { platform, salePrice, unitCost } = params;
  const price = Math.max(0, Number(salePrice) || 0);
  const cost = Math.max(0, Number(unitCost) || 0);

  let commissionRatePct = 0;
  let fixedFee = 0;
  let ruleSummary = '';

  if (platform === 'Sahibinden') {
    if (price >= 1510) {
      commissionRatePct = 4;
      ruleSummary = '≥ 1.510 ₺ → %4 komisyon';
    } else {
      commissionRatePct = 10;
      ruleSummary = '≤ 1.509 ₺ → %10 komisyon';
    }
  } else if (platform === 'Gardrops') {
    if (price <= 1000) {
      commissionRatePct = 0;
      fixedFee = 0;
      ruleSummary = '≤ 1.000 ₺ → Kesinti yok (%0)';
    } else if (price < 2000) {
      commissionRatePct = 6;
      fixedFee = 0;
      ruleSummary = '1.001–1.999 ₺ → %6 kesinti';
    } else {
      commissionRatePct = 6;
      fixedFee = 10;
      ruleSummary = '≥ 2.000 ₺ → %6 kesinti + 10 ₺ sabit';
    }
  } else {
    // Dolap
    const pct =
      params.dolapCommissionPct !== undefined && !Number.isNaN(params.dolapCommissionPct)
        ? Math.max(0, params.dolapCommissionPct)
        : 15;
    commissionRatePct = pct;
    fixedFee = 51;
    ruleSummary = `%${pct} komisyon + 51 ₺ sabit kesinti`;
  }

  const commissionAmount = price * (commissionRatePct / 100);
  const totalDeduction = commissionAmount + fixedFee;
  const netIncome = price - totalDeduction;
  const profit = netIncome - cost;
  const profitMarginPct = cost > 0 ? (profit / cost) * 100 : 0;

  return {
    platform,
    salePrice: price,
    unitCost: cost,
    commissionRatePct,
    commissionAmount,
    fixedFee,
    totalDeduction,
    netIncome,
    profit,
    profitMarginPct,
    ruleSummary,
  };
}

export interface MultiGameSelectionItem {
  game: string;
  qty: number;
  unitCost: number;
}

export interface MultiGameProfitResult extends LimbigamesProfitResult {
  totalQty: number;
  items: Array<{
    game: string;
    qty: number;
    unitCost: number;
    lineCost: number;
  }>;
}

export function calculateMultiGameProfit(params: {
  platform: SalesChannel;
  salePrice: number;
  items: MultiGameSelectionItem[];
  dolapCommissionPct?: number;
}): MultiGameProfitResult {
  const normalizedItems = params.items
    .filter((it) => it.game && (Number(it.qty) || 0) > 0)
    .map((it) => {
      const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
      const unitCost = Math.max(0, Number(it.unitCost) || 0);
      return {
        game: it.game,
        qty,
        unitCost,
        lineCost: qty * unitCost,
      };
    });

  const totalQty = normalizedItems.reduce((s, it) => s + it.qty, 0);
  const totalCost = normalizedItems.reduce((s, it) => s + it.lineCost, 0);

  const base = calculateLimbigamesProfit({
    platform: params.platform,
    salePrice: params.salePrice,
    unitCost: totalCost,
    dolapCommissionPct: params.dolapCommissionPct,
  });

  return {
    ...base,
    totalQty,
    items: normalizedItems,
  };
}
