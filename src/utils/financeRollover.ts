import { FinanceState } from '../types';

const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function clampDay(year: number, month1Based: number, day: number): number {
  const max = daysInMonth(year, month1Based);
  return Math.max(1, Math.min(max, day));
}

function addMonths(
  year: number,
  month1Based: number,
  delta: number
): { year: number; month: number } {
  const total = year * 12 + (month1Based - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function formatCycleId(year: number, month1Based: number): string {
  return `${year}-${pad2(month1Based)}`;
}

function getIstanbulDateParts(now: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || now.getDate());
  return { year, month, day };
}

/**
 * Her ayın 18'inden sonra (gün > 18) bir sonraki ayın finans döngüsüne geçilir.
 * Örnek: 19 Aralık 2026 → hedef döngü `2027-01` (Ocak 2027).
 */
export function getTargetFinanceCycle(now: Date = new Date()): {
  cycleId: string;
  year: number;
  month: number;
  labelTr: string;
} {
  const { year, month, day } = getIstanbulDateParts(now);
  const target = day > 18 ? addMonths(year, month, 1) : { year, month };
  return {
    cycleId: formatCycleId(target.year, target.month),
    year: target.year,
    month: target.month,
    labelTr: `${MONTHS_TR[target.month - 1]} ${target.year}`,
  };
}

function parseShortDate(text: string): { day: number; month: number } | null {
  const m = text.match(/(\d{1,2})\.(\d{1,2})/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  return { day, month };
}

function resolveYearForShortMonth(
  month: number,
  refYear: number,
  refMonth: number
): number {
  if (refMonth === 12 && month === 1) return refYear + 1;
  if (refMonth === 1 && month === 12) return refYear - 1;
  return refYear;
}

function parseIsoDate(iso: string | undefined): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

function shiftIsoByMonths(iso: string, monthDelta: number): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const shifted = addMonths(parsed.year, parsed.month, monthDelta);
  const day = clampDay(shifted.year, shifted.month, parsed.day);
  return `${shifted.year}-${pad2(shifted.month)}-${pad2(day)}`;
}

/**
 * Maaş (otherIncome), sabit giderler (fixedExpenses) ve kredi kartlarını (creditCards)
 * ayın 18'inden sonra otomatik olarak hedef aya taşır.
 * Zaten hedef ayda veya daha ileride olan kayıtları (ör. KYK 31.01, Ocak KK'ları) çift atlatmaz.
 */
export function applyMonthlyFinanceRollover(
  finance: FinanceState,
  now: Date = new Date()
): { changed: boolean; nextFinance: FinanceState; targetLabel: string } {
  const target = getTargetFinanceCycle(now);
  if (finance.lastRolloverCycle && finance.lastRolloverCycle >= target.cycleId) {
    return { changed: false, nextFinance: finance, targetLabel: target.labelTr };
  }

  const ref = getIstanbulDateParts(now);
  let anyItemChanged = false;

  const nextOtherIncome = finance.otherIncome.map((inc) => {
    const short = parseShortDate(inc.dueNote || '');
    if (!short) return inc;
    const itemYear = resolveYearForShortMonth(short.month, ref.year, ref.month);
    const itemCycle = formatCycleId(itemYear, short.month);
    if (itemCycle >= target.cycleId) return inc;

    const newDay = clampDay(target.year, target.month, short.day);
    const newShort = `${pad2(newDay)}.${pad2(target.month)}`;
    const nextNote = inc.dueNote.replace(/\d{1,2}\.\d{1,2}/, newShort);
    anyItemChanged = true;
    return {
      ...inc,
      dueNote: nextNote,
      isReceived: false,
    };
  });

  const nextFixedExpenses = finance.fixedExpenses.map((exp) => {
    let itemYear: number;
    let itemMonth: number;
    let itemDay: number;

    const isoParsed = parseIsoDate(exp.dueDate);
    if (isoParsed) {
      itemYear = isoParsed.year;
      itemMonth = isoParsed.month;
      itemDay = isoParsed.day;
    } else {
      const short =
        parseShortDate(exp.dueDateLabel || '') || parseShortDate(exp.statusNote || '');
      if (!short) return exp;
      itemYear = resolveYearForShortMonth(short.month, ref.year, ref.month);
      itemMonth = short.month;
      itemDay = short.day;
    }

    const itemCycle = formatCycleId(itemYear, itemMonth);
    if (itemCycle >= target.cycleId) return exp;

    const newDay = clampDay(target.year, target.month, itemDay);
    const newShort = `${pad2(newDay)}.${pad2(target.month)}`;
    const newIso = `${target.year}-${pad2(target.month)}-${pad2(newDay)}`;
    const nextNote =
      exp.statusNote && /\d{1,2}\.\d{1,2}/.test(exp.statusNote)
        ? exp.statusNote.replace(/\d{1,2}\.\d{1,2}/, newShort)
        : `Sonraki ödeme: ${newShort}`;

    anyItemChanged = true;
    return {
      ...exp,
      dueDate: newIso,
      dueDateLabel: newShort,
      statusNote: nextNote,
      isPaid: false,
    };
  });

  const nextCreditCards = finance.creditCards.map((cc) => {
    const dueParsed = parseIsoDate(cc.dueDate);
    if (!dueParsed) return cc;
    const cardCycle = formatCycleId(dueParsed.year, dueParsed.month);
    if (cardCycle >= target.cycleId) return cc;

    const monthDelta =
      (target.year - dueParsed.year) * 12 + (target.month - dueParsed.month);
    const newDueDate = shiftIsoByMonths(cc.dueDate, monthDelta);
    const newCutoffDate = cc.cutoffDate
      ? shiftIsoByMonths(cc.cutoffDate, monthDelta)
      : cc.cutoffDate;

    anyItemChanged = true;
    return {
      ...cc,
      dueDate: newDueDate,
      cutoffDate: newCutoffDate,
      isPaid: false,
    };
  });

  const nextFinance: FinanceState = {
    ...finance,
    otherIncome: nextOtherIncome,
    fixedExpenses: nextFixedExpenses,
    creditCards: nextCreditCards,
    lastRolloverCycle: target.cycleId,
  };

  return {
    changed: anyItemChanged || finance.lastRolloverCycle !== target.cycleId,
    nextFinance,
    targetLabel: target.labelTr,
  };
}
