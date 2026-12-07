import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firebaseApp } from '../firebase';
import { db } from '../firestoreClient';
import { FinanceState } from '../types';
import { getDuePaymentReminders, PaymentReminderItem } from './paymentReminders';

const SENT_STORAGE_KEY = 'limbigames_sent_payment_notifications_v1';
const ENABLED_STORAGE_KEY = 'limbigames_notifications_enabled_v1';
const VAPID_STORAGE_KEY = 'limbigames_fcm_vapid_key_v1';

export interface NotificationDeviceToken {
  token: string;
  deviceLabel: string;
  updatedAt: string;
}

export interface NotificationConfigDoc {
  enabled: boolean;
  tokens: NotificationDeviceToken[];
  sentKeys?: Record<string, string>;
  updatedAt: string;
}

export function isNotificationApiSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isIosSafariNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

export function getNotificationsEnabledLocal(): boolean {
  try {
    return localStorage.getItem(ENABLED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setNotificationsEnabledLocal(val: boolean): void {
  try {
    localStorage.setItem(ENABLED_STORAGE_KEY, val ? 'true' : 'false');
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredVapidKey(): string {
  const envKey =
    (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
      ?.VITE_FIREBASE_VAPID_KEY || '';
  if (envKey.trim()) return envKey.trim();
  try {
    return localStorage.getItem(VAPID_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveStoredVapidKey(key: string): void {
  try {
    if (key.trim()) {
      localStorage.setItem(VAPID_STORAGE_KEY, key.trim());
    } else {
      localStorage.removeItem(VAPID_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

function getDeviceLabel(): string {
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android Telefon';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac Bilgisayar';
  if (/Windows/i.test(ua)) return 'Windows Bilgisayar';
  return 'Web Cihazı';
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/',
    });
    return reg;
  } catch {
    return null;
  }
}

export async function registerDevicePushToken(vapidKey?: string): Promise<string | null> {
  const key = (vapidKey || getStoredVapidKey()).trim();
  if (!key) return null;

  try {
    const reg = await registerNotificationServiceWorker();
    if (!reg) return null;
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) return null;

    const messaging = getMessaging(firebaseApp);
    const token = await getToken(messaging, {
      vapidKey: key,
      serviceWorkerRegistration: reg,
    });
    if (!token) return null;

    const ref = doc(db, 'portal_notifications', 'config');
    const existingSnap = await getDoc(ref).catch(() => null);
    const existing = existingSnap?.exists()
      ? (existingSnap.data() as NotificationConfigDoc)
      : { enabled: true, tokens: [], updatedAt: new Date().toISOString() };

    const now = new Date().toISOString();
    const filtered = (existing.tokens || []).filter((t) => t.token !== token);
    const nextTokens: NotificationDeviceToken[] = [
      ...filtered,
      { token, deviceLabel: getDeviceLabel(), updatedAt: now },
    ].slice(-10);

    await setDoc(ref, {
      enabled: true,
      tokens: nextTokens,
      sentKeys: existing.sentKeys || {},
      updatedAt: now,
    });

    return token;
  } catch {
    return null;
  }
}

export async function fetchRegisteredDevices(): Promise<NotificationDeviceToken[]> {
  try {
    const snap = await getDoc(doc(db, 'portal_notifications', 'config'));
    if (!snap.exists()) return [];
    const data = snap.data() as NotificationConfigDoc;
    return Array.isArray(data.tokens) ? data.tokens : [];
  } catch {
    return [];
  }
}

export async function enableNotificationsForDevice(vapidKey?: string): Promise<{
  ok: boolean;
  permission: NotificationPermission | 'unsupported';
  fcmToken: string | null;
  message: string;
}> {
  if (isIosSafariNotStandalone()) {
    return {
      ok: false,
      permission: 'unsupported',
      fcmToken: null,
      message:
        "iPhone'da bildirim almak için Safari'de Paylaş → Ana Ekrana Ekle yapıp uygulamayı ana ekrandan açın.",
    };
  }

  if (!isNotificationApiSupported()) {
    return {
      ok: false,
      permission: 'unsupported',
      fcmToken: null,
      message: 'Bu tarayıcı bildirim özelliğini desteklemiyor.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    setNotificationsEnabledLocal(false);
    return {
      ok: false,
      permission,
      fcmToken: null,
      message:
        permission === 'denied'
          ? 'Bildirim izni tarayıcıda engellenmiş. Tarayıcı site ayarlarından izin verebilirsiniz.'
          : 'Bildirim izni verilmedi.',
    };
  }

  setNotificationsEnabledLocal(true);
  await registerNotificationServiceWorker();
  const fcmToken = await registerDevicePushToken(vapidKey);

  return {
    ok: true,
    permission: 'granted',
    fcmToken,
    message: fcmToken
      ? 'Bildirimler açıldı ve bu cihaz arka plan push bildirimlerine kaydedildi.'
      : 'Bildirimler bu cihazda açıldı (3, 2, 1 gün kala ve son gün hatırlatılacak).',
  };
}

async function dispatchSystemNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (!isNotificationApiSupported() || Notification.permission !== 'granted') return false;

  try {
    const reg =
      ('serviceWorker' in navigator && (await navigator.serviceWorker.getRegistration('/'))) ||
      (await registerNotificationServiceWorker());

    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/favicon-32.png',
        tag,
        data: { url: '/' },
      });
      return true;
    }

    new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

function loadSentMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SENT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveSentMap(map: Record<string, string>): void {
  try {
    const entries = Object.entries(map).slice(-120);
    localStorage.setItem(SENT_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore
  }
}

/**
 * Sadece 3, 2, 1 gün kala ve son gün (0) olan ödenmemiş ödemeler için
 * günde en fazla 1 kez sistem bildirimi gönderir. Bunun dışında bildirim göndermez.
 */
export async function checkAndSendLocalPaymentReminders(
  finance: FinanceState
): Promise<PaymentReminderItem[]> {
  if (!getNotificationsEnabledLocal()) return [];
  if (!isNotificationApiSupported() || Notification.permission !== 'granted') return [];

  const due = getDuePaymentReminders(finance);
  if (due.length === 0) return [];

  const sentMap = loadSentMap();
  const newlySent: PaymentReminderItem[] = [];

  for (const item of due) {
    if (sentMap[item.dedupeKey]) continue;
    const ok = await dispatchSystemNotification(
      item.notificationTitle,
      item.notificationBody,
      item.dedupeKey
    );
    if (ok) {
      sentMap[item.dedupeKey] = new Date().toISOString();
      newlySent.push(item);
    }
  }

  if (newlySent.length > 0) {
    saveSentMap(sentMap);
  }
  return newlySent;
}

export async function sendTestNotification(): Promise<boolean> {
  return dispatchSystemNotification(
    'Limbigames Bildirim Testi',
    'Ödeme hatırlatıcıları bu cihazda aktif. Sadece ödemelere 3, 2, 1 gün kala ve son gün bildirim alacaksınız.',
    `limbigames-test-${Date.now()}`
  );
}
