export type NavRoute =
  | 'dashboard'
  | 'finance'
  | 'inventory'
  | 'listings'
  | 'channel-pricing'
  | 'sales-monthly'
  | 'sales-summary'
  | 'profit-analysis'
  | 'batch-roi'
  | 'invoices-costs'
  | 'workshop'
  | 'settings';

export type SalesChannel = 'Dolap' | 'Gardrops' | 'Sahibinden';

export interface PortalProfile {
  brandName: string;
  subtitle: string;
  managerName: string;
  managerRole: string;
  notes: string;
}

export interface OtherIncomeItem {
  id: string;
  title: string;
  amount: number;
  dueNote: string;
  isReceived: boolean;
}

export interface FixedExpenseItem {
  id: string;
  title: string;
  amount: number;
  statusNote: string;
  dueDateLabel: string;
  dueDate?: string; // YYYY-MM-DD (isteğe bağlı kesin son ödeme tarihi)
  isPaid: boolean;
}

export interface CreditCardDebt {
  id: string;
  bank: string;
  cutoffDate: string;
  dueDate: string;
  remainingAmount: number;
  isPaid: boolean;
}

export interface FinanceState {
  cashOnHand: number;
  pendingByChannel: {
    dolap: number;
    gardrops: number;
    sahibinden: number;
  };
  investments: {
    amount: number;
    note: string;
  };
  otherIncome: OtherIncomeItem[];
  fixedExpenses: FixedExpenseItem[];
  creditCards: CreditCardDebt[];
  lastRolloverCycle?: string; // YYYY-MM
}

export type InventoryLocation = 'Sakarya' | 'İzmir';

export interface InventoryItem {
  id: string;
  location: InventoryLocation;
  game: string;
  qty: number;
  estimatedRevenue: number;
}

export interface ListingItem {
  id: string;
  no: number;
  game: string;
  description: string;
}

export type PriceTiers = [number, number, number, number, number]; // %100, %150, %200, %250, %300

export interface ChannelPricingRow {
  id: string;
  game: string;
  dolap: PriceTiers;
  gardrops: PriceTiers;
  sahibinden: PriceTiers;
  marketPrice: string;
}

export interface DeductedInventoryItem {
  inventoryId: string;
  game: string;
  location: InventoryLocation;
  qty: number;
  unitEstimatedRevenue: number;
}

export interface MonthlySaleRecord {
  id: string;
  channel: SalesChannel;
  day: string;
  item: string;
  paymentSource?: string;
  method?: string;
  listPrice?: number | null;
  netAmount: number | null;
  ratio?: number | null;
  note?: string;
  paymentStatus?: 'pending' | 'received';
  gameCount?: number;
  deductedItems?: DeductedInventoryItem[];
}

export interface MonthlySalesSheet {
  id: string; // e.g. '2026-12'
  monthName: string; // e.g. 'Aralık'
  year: number;
  title: string;
  dataSourceType: 'bank' | 'sales_log';
  sourceLabel: string;
  bannerNote: string;
  records: MonthlySaleRecord[];
  // Optional overrides when Excel specifies manually counted game counts (e.g. Aug/Sep/Oct)
  channelGameCountOverrides?: Partial<Record<SalesChannel, number>>;
}

export interface SaleCostRow {
  id: string;
  month: string; // 'Ağustos' | 'Eylül' | 'Ekim' | ...
  channel: SalesChannel;
  day: number;
  item: string;
  qty: number;
  netAmount: number;
  cost: number;
  profit: number;
  note: string;
}

export interface BatchRoiSummary {
  title: string;
  totalCost: number;
  salesRevenue: number;
  recoveredRatio: number;
  remaining: number;
  periodLabel: string;
}

export interface ProfitAnalysisState {
  saleCostRows: SaleCostRow[];
  oct14BatchRoi: BatchRoiSummary;
  notes: string[];
}

export interface InvoiceHeader {
  invoiceNo: string;
  date: string;
  totalGel: number;
  exchangeRate: number; // yellow editable
  extraExpense: number; // yellow editable (default 20000)
  note: string;
  tripOrder?: number;
  tripTitle?: string;
  tripCategory?: 'tamamlandi' | 'aktif';
}

export interface InvoiceLine {
  id: string;
  invoiceNo: string;
  game: string;
  qty: number;
  unitGel: number;
  totalGel: number;
}

export interface ManualGameCost {
  id: string;
  game: string;
  unitCost: number;
  note: string;
}

export type WorkshopItemCategory = 'cihaz' | 'sarf' | 'toner' | 'diger';

export type WorkshopItemStatus = 'alindi' | 'siparis' | 'planlandi';

export interface WorkshopPurchaseItem {
  id: string;
  name: string;
  category: WorkshopItemCategory;
  vendor: string;
  url?: string;
  qty: number;
  unitPrice: number;
  totalPrice: number;
  installments: number;
  paidInstallments: number;
  purchaseDate?: string;
  status: WorkshopItemStatus;
  note?: string;
}

export interface WorkshopUnitCostConfig {
  cardsPerA4: number;
  laminationPackPrice: number;
  laminationPackSheets: number;
  paperPackPrice: number;
  paperPackSheets: number;
  tonerSetPrice: number;
  tonerSheetsBalanced: number;
  tonerSheetsDark: number;
  useDarkMode: boolean;
  sellPricePer100Cards: number;
  sellPricePer200Cards?: number;
  monthlyCardTarget: number;
}

export interface WorkshopState {
  items: WorkshopPurchaseItem[];
  unitCostConfig: WorkshopUnitCostConfig;
  notes: string[];
}

export interface InvoicesAndCostsState {
  invoices: InvoiceHeader[];
  lines: InvoiceLine[];
  manualGameCosts: ManualGameCost[];
  workshop?: WorkshopState;
}

export interface PendingEmailSale {
  id: string;
  channel: SalesChannel;
  dateIso: string; // YYYY-MM-DD
  monthId: string; // YYYY-MM
  day: string;
  rawSubject: string;
  rawSnippet?: string;
  extractedTitle?: string;
  listPrice?: number | null;
  netAmount?: number | null;
  status: 'pending' | 'approved' | 'dismissed';
  receivedAt: string;
  source?: string;
}

export interface PortalSnapshot {
  version: number;
  lastUpdatedLabel: string;
  lastSavedAt: string;
  profile: PortalProfile;
  finance: FinanceState;
  inventory: InventoryItem[];
  listings: ListingItem[];
  channelPricing: ChannelPricingRow[];
  monthlySales: MonthlySalesSheet[];
  tiflisSummaryNotes: string[];
  profitAnalysis: ProfitAnalysisState;
  invoicesAndCosts: InvoicesAndCostsState;
}
