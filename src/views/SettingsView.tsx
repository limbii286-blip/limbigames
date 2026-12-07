import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Building2,
  CheckCircle2,
  Download,
  Send,
  Shield,
  Smartphone,
  Upload,
} from 'lucide-react';
import { PortalProfile, PortalSnapshot } from '../types';
import { collectPaymentReminders } from '../utils/paymentReminders';
import {
  checkAndSendLocalPaymentReminders,
  enableNotificationsForDevice,
  fetchRegisteredDevices,
  getNotificationsEnabledLocal,
  getStoredVapidKey,
  isIosSafariNotStandalone,
  isNotificationApiSupported,
  NotificationDeviceToken,
  saveStoredVapidKey,
  sendTestNotification,
  setNotificationsEnabledLocal,
} from '../utils/notifications';
import { formatDateTr, formatTry } from '../utils/format';

function sanitizeJsonObject<T>(val: T): T {
  if (Array.isArray(val)) return val.map(sanitizeJsonObject) as unknown as T;
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = sanitizeJsonObject(v);
    }
    return out as T;
  }
  return val;
}

interface SettingsViewProps {
  snapshot: PortalSnapshot;
  onSaveProfile: (patch: Partial<PortalProfile>) => void;
  onRestoreBackup: (next: PortalSnapshot) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  snapshot,
  onSaveProfile,
  onRestoreBackup,
  onNotify,
}) => {
  const [profile, setProfile] = useState<PortalProfile>(snapshot.profile);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [notifEnabled, setNotifEnabled] = useState<boolean>(() =>
    getNotificationsEnabledLocal()
  );
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => (isNotificationApiSupported() ? Notification.permission : 'unsupported'));
  const [vapidKey, setVapidKey] = useState<string>(() => getStoredVapidKey());
  const [registeredDevices, setRegisteredDevices] = useState<NotificationDeviceToken[]>([]);
  const [notifBusy, setNotifBusy] = useState(false);

  const iosNeedsInstall = useMemo(() => isIosSafariNotStandalone(), []);
  const reminders = useMemo(
    () => collectPaymentReminders(snapshot.finance),
    [snapshot.finance]
  );

  useEffect(() => {
    setProfile(snapshot.profile);
  }, [snapshot.profile]);

  useEffect(() => {
    fetchRegisteredDevices().then(setRegisteredDevices).catch(() => {});
  }, []);

  const handleField = (field: keyof PortalProfile, value: string) => {
    const next = { ...profile, [field]: value };
    setProfile(next);
    onSaveProfile({ [field]: value });
  };

  const handleEnableNotifications = async () => {
    setNotifBusy(true);
    try {
      saveStoredVapidKey(vapidKey);
      const res = await enableNotificationsForDevice(vapidKey);
      setNotifPermission(res.permission);
      setNotifEnabled(res.ok);
      onNotify(res.message);
      if (res.ok) {
        await checkAndSendLocalPaymentReminders(snapshot.finance);
        const devices = await fetchRegisteredDevices();
        setRegisteredDevices(devices);
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const handleDisableNotifications = () => {
    setNotificationsEnabledLocal(false);
    setNotifEnabled(false);
    onNotify('Bu cihazda ödeme bildirimleri duraklatıldı.');
  };

  const handleTestNotification = async () => {
    const ok = await sendTestNotification();
    onNotify(
      ok
        ? 'Test bildirimi gönderildi.'
        : 'Test bildirimi gönderilemedi. Önce bu cihazda bildirim izni verin.'
    );
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Limbigames-Yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('JSON yedeği indirildi.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 950 * 1024) {
      onNotify('Yedek dosyası çok büyük (maksimum 950 KB).');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as PortalSnapshot;
      const parsed = sanitizeJsonObject(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        typeof parsed.finance !== 'object' ||
        typeof parsed.invoicesAndCosts !== 'object' ||
        typeof parsed.profitAnalysis !== 'object' ||
        !Array.isArray(parsed.inventory) ||
        !Array.isArray(parsed.listings) ||
        !Array.isArray(parsed.channelPricing) ||
        !Array.isArray(parsed.monthlySales)
      ) {
        onNotify('Geçersiz veya eksik yedek dosyası.');
        return;
      }
      await onRestoreBackup(parsed);
      onNotify('Yedek başarıyla geri yüklendi.');
    } catch {
      onNotify('Yedek dosyası okunamadı.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const isActiveOnDevice = notifEnabled && notifPermission === 'granted';

  return (
    <div className="space-y-5">
      {/* Ödeme Bildirimleri Kartı */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Ödeme Bildirimleri (Bilgisayar &amp; Telefon)
              </h3>
              <p className="text-xs text-slate-500">
                Sadece ödenmemiş tüm ödemelere <strong>3 gün</strong>, <strong>2 gün</strong>,{' '}
                <strong>1 gün kala</strong> ve <strong>son gün</strong> bildirim verir; bunun
                dışında bildirim göndermez.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isActiveOnDevice ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Bu Cihazda Aktif
                </span>
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" /> Test Bildirimi
                </button>
                <button
                  type="button"
                  onClick={handleDisableNotifications}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  <BellOff className="w-3.5 h-3.5" /> Duraklat
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={notifBusy}
                onClick={handleEnableNotifications}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A81B33] hover:bg-[#8E162B] disabled:opacity-60 text-white text-xs font-bold shadow-sm"
              >
                <Bell className="w-4 h-4" />
                {notifBusy ? 'Etkinleştiriliyor...' : 'Bu Cihazda Bildirimleri Aç'}
              </button>
            )}
          </div>
        </div>

        {iosNeedsInstall && (
          <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-sky-900">
            <Smartphone className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <span>
              <strong>iPhone için:</strong> Safari&apos;de <strong>Paylaş → Ana Ekrana Ekle</strong>{' '}
              yapıp Limbigames&apos;i ana ekrandaki ikondan açtıktan sonra bildirimleri etkinleştirin.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          {/* Takip Edilen Ödemeler */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-slate-800">
              Takip Edilen Ödenmemiş Ödemeler ({reminders.length})
            </div>
            {reminders.length === 0 ? (
              <p className="text-xs text-slate-500">
                Tarihli ödenmemiş ödeme bulunmuyor.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {reminders.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 text-xs bg-white px-3 py-2 rounded-lg border border-slate-200/70"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{r.title}</div>
                      <div className="text-[11px] text-slate-500">
                        Son Ödeme: {formatDateTr(r.dueDateIso)} · {formatTry(r.amount)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        r.isDueForNotification
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.daysLeft === 0
                        ? 'Bugün son gün'
                        : r.daysLeft > 0
                        ? `${r.daysLeft} gün kaldı`
                        : `${Math.abs(r.daysLeft)} gün geçti`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Arka Plan Push (FCM VAPID) */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 text-xs">
            <div className="font-extrabold text-slate-800">
              Uygulama Kapalıyken Arka Plan Push (Opsiyonel FCM)
            </div>
            <p className="text-[11.5px] text-slate-600 leading-relaxed">
              Uygulama tamamen kapalıyken de Mac ve telefonuna sabah otomatik bildirim düşmesi
              için Firebase Console → Cloud Messaging → Web Push certificates (VAPID) anahtarını
              girip <strong>Bildirimleri Aç</strong> butonuna basabilirsin.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={vapidKey}
                onChange={(e) => setVapidKey(e.target.value)}
                placeholder="Firebase Web Push VAPID anahtarı (opsiyonel)"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-[11px]"
              />
              <button
                type="button"
                disabled={notifBusy || !vapidKey.trim()}
                onClick={handleEnableNotifications}
                className="px-3 py-2 rounded-lg bg-[#0B1D3A] hover:bg-[#132E59] disabled:opacity-50 text-white font-bold whitespace-nowrap"
              >
                Cihazı Kaydet
              </button>
            </div>
            {registeredDevices.length > 0 && (
              <div className="text-[11px] text-emerald-700 font-semibold">
                Kayıtlı push cihazları:{' '}
                {registeredDevices.map((d) => d.deviceLabel).join(', ')}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B1D3A]/10 text-[#0B1D3A] flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Portal &amp; Marka Profili</h3>
                <p className="text-xs text-slate-500">Değişiklikler otomatik olarak buluta kaydedilir</p>
              </div>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Marka Adı</label>
              <input
                type="text"
                value={profile.brandName}
                onChange={(e) => handleField('brandName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Alt Başlık</label>
              <input
                type="text"
                value={profile.subtitle}
                onChange={(e) => handleField('subtitle', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Yönetici Adı</label>
                <input
                  type="text"
                  value={profile.managerName}
                  onChange={(e) => handleField('managerName', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Yetki / Rol</label>
                <input
                  type="text"
                  value={profile.managerRole}
                  onChange={(e) => handleField('managerRole', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Kontrol Paneli Notu</label>
              <textarea
                rows={3}
                value={profile.notes}
                onChange={(e) => handleField('notes', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Yedekleme &amp; Geri Yükleme</h3>
                <p className="text-xs text-slate-500">
                  Tüm finans, envanter, satış ve ilan verilerini JSON olarak indirin veya yükleyin
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1D3A] hover:bg-[#132E59] text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" /> JSON Yedeği İndir
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                <Upload className="w-4 h-4" /> Yedekten Geri Yükle
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#A81B33]/10 text-[#A81B33] flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Güvenlik &amp; Erişim</h3>
                <p className="text-xs text-slate-500">
                  Firebase Authentication + UID Kilitli Cloud Firestore (europe-west3)
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bu portal tek yetkili yönetici hesabı ile korunmaktadır. Veritabanı kuralları yetkisiz
              tüm okuma ve yazma isteklerini sunucu tarafında reddeder.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
