import { FinanceState, FixedExpenseItem } from '../types';
import { formatTry } from './format';

export const ALLOWED_REMINDER_DAYS = [3, 2, 1, 0] as const;

export interface PaymentReminderItem {
  id: string;
  kind: 'credit_card' | 'fixed_expense';
  title: string;
  amount: number;
  dueDateIso: string; // YYYY-MM-DD
  daysLeft: number;
  isDueForNotification: boolean; // strictly true only when daysLeft is 3, 2, 1, or 0
  dedupeKey: string;
  notificationTitle: string;
  notificationBody: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getLocalTodayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function diffCalendarDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
}

/**
 * Sabit gider için son ödeme tarihini ISO (YYYY-MM-DD) formatında çözümler.
 * Öncelik: dueDate (YYYY-MM-DD) → dueDateLabel (GG.AA veya GG.AA.YYYY) → statusNote içindeki GG.AA
 */
export function resolveFixedExpenseDueIso(
  exp: FixedExpenseItem,
  referenceDate = new Date()
): string | null {
  if (exp.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(exp.dueDate.trim())) {
    return exp.dueDate.trim();
  }

  const candidates = [exp.dueDateLabel || '', exp.statusNote || ''];
  for (const raw of candidates) {
    const fullMatch = raw.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (fullMatch) {
      const d = Number(fullMatch[1]);
      const m = Number(fullMatch[2]);
      const y = Number(fullMatch[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        return `${y}-${pad2(m)}-${pad2(d)}`;
      }
    }

    const shortMatch = raw.match(/(\d{1,2})\.(\d{1,2})/);
    if (shortMatch) {
      const d = Number(shortMatch[1]);
      const m = Number(shortMatch[2]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        const refYear = referenceDate.getFullYear();
        const refMonth = referenceDate.getMonth() + 1;
        const year = refMonth === 12 && m === 1 ? refYear + 1 : refYear;
        return `${year}-${pad2(m)}-${pad2(d)}`;
      }
    }
  }

  return null;
}

function buildReminderCopy(
  title: string,
  amount: number,
  daysLeft: number,
  dueDateIso: string
): { notificationTitle: string; notificationBody: string } {
  const [y, m, d] = dueDateIso.split('-');
  const formattedDate = `${d}.${m}.${y}`;
  const formattedAmount = formatTry(amount);

  if (daysLeft === 0) {
    return {
      notificationTitle: `Bugün Son Gün: ${title}`,
      notificationBody: `${title} ödemesi için bugün (${formattedDate}) son gün. Tutar: ${formattedAmount}`,
    };
  }
  if (daysLeft === 1) {
    return {
      notificationTitle: `Yarın Son Gün: ${title}`,
      notificationBody: `${title} ödemesine 1 gün kaldı (${formattedDate}). Tutar: ${formattedAmount}`,
    };
  }
  return {
    notificationTitle: `Ödeme Hatırlatıcısı (${daysLeft} gün kaldı)`,
    notificationBody: `${title} ödemesine ${daysLeft} gün kaldı (${formattedDate}). Tutar: ${formattedAmount}`,
  };
}

/**
 * Ödenmemiş tüm kredi kartı ve sabit gider ödemelerini tarar.
 * Sadece 3, 2, 1 gün kala ve son gün (0) olanlar için isDueForNotification = true döner.
 */
export function collectPaymentReminders(
  finance: FinanceState,
  now = new Date()
): PaymentReminderItem[] {
  const todayIso = getLocalTodayIso(now);
  const items: PaymentReminderItem[] = [];

  for (const cc of finance.creditCards) {
    if (cc.isPaid || !(Number(cc.remainingAmount) > 0)) continue;
    if (!cc.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(cc.dueDate)) continue;
    const daysLeft = diffCalendarDays(todayIso, cc.dueDate);
    const isDueForNotification =
      daysLeft === 3 || daysLeft === 2 || daysLeft === 1 || daysLeft === 0;
    const copy = buildReminderCopy(cc.bank, cc.remainingAmount, daysLeft, cc.dueDate);
    items.push({
      id: cc.id,
      kind: 'credit_card',
      title: cc.bank,
      amount: cc.remainingAmount,
      dueDateIso: cc.dueDate,
      daysLeft,
      isDueForNotification,
      dedupeKey: `cc:${cc.id}:${cc.dueDate}:d${daysLeft}:${todayIso}`,
      ...copy,
    });
  }

  for (const exp of finance.fixedExpenses) {
    if (exp.isPaid || !(Number(exp.amount) > 0)) continue;
    const dueIso = resolveFixedExpenseDueIso(exp, now);
    if (!dueIso) continue;
    const daysLeft = diffCalendarDays(todayIso, dueIso);
    const isDueForNotification =
      daysLeft === 3 || daysLeft === 2 || daysLeft === 1 || daysLeft === 0;
    const copy = buildReminderCopy(exp.title, exp.amount, daysLeft, dueIso);
    items.push({
      id: exp.id,
      kind: 'fixed_expense',
      title: exp.title,
      amount: exp.amount,
      dueDateIso: dueIso,
      daysLeft,
      isDueForNotification,
      dedupeKey: `exp:${exp.id}:${dueIso}:d${daysLeft}:${todayIso}`,
      ...copy,
    });
  }

  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getDuePaymentReminders(
  finance: FinanceState,
  now = new Date()
): PaymentReminderItem[] {
  return collectPaymentReminders(finance, now).filter((r) => r.isDueForNotification);
}
