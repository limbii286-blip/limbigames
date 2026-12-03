import React, { useEffect, useRef, useState } from 'react';
import { Building2, Download, Shield, Upload } from 'lucide-react';
import { PortalProfile, PortalSnapshot } from '../types';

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

  useEffect(() => {
    setProfile(snapshot.profile);
  }, [snapshot.profile]);

  const handleField = (field: keyof PortalProfile, value: string) => {
    const next = { ...profile, [field]: value };
    setProfile(next);
    onSaveProfile({ [field]: value });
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

  return (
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
  );
};
