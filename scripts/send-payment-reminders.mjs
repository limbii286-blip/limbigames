/**
 * Limbigames — Arka Plan Ödeme Hatırlatıcısı (FCM Push Gönderici)
 *
 * Kural: Sadece ödenmemiş tüm ödemelere (kredi kartları + sabit giderler)
 * 3 gün kala, 2 gün kala, 1 gün kala ve son gün (0) bildirim gönderir.
 * Bunun dışında hiçbir bildirim göndermez.
 *
 * Gereken ortam değişkeni:
 *   FIREBASE_SERVICE_ACCOUNT_JSON — Firebase proje service account JSON içeriği
 */

import crypto from 'node:crypto';

const PROJECT_ID = 'limbigames-panel-54';

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      sub: sa.client_email,
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
      scope:
        'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    })
  );
  const signingInput = `${header}.${payload}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(signingInput);
  sign.end();
  const signature = sign
    .sign(sa.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${signingInput}.${signature}`,
    }),
  });
  if (!res.ok) {
    throw new Error(`OAuth token error: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

function fromFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function getIstanbulTodayIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  const d = parts.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

function diffDays(fromIso, toIso) {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function resolveFixedExpenseDueIso(exp, todayIso) {
  if (exp.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(exp.dueDate).trim())) {
    return String(exp.dueDate).trim();
  }
  const [refYear, refMonth] = todayIso.split('-').map(Number);
  for (const raw of [exp.dueDateLabel || '', exp.statusNote || '']) {
    const full = String(raw).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (full) return `${full[3]}-${pad2(Number(full[2]))}-${pad2(Number(full[1]))}`;
    const short = String(raw).match(/(\d{1,2})\.(\d{1,2})/);
    if (short) {
      const d = Number(short[1]);
      const m = Number(short[2]);
      const y = refMonth === 12 && m === 1 ? refYear + 1 : refYear;
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }
  return null;
}

function formatTry(n) {
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Number(n) || 0)} ₺`;
}

function buildMessage(title, amount, daysLeft, dueIso) {
  const [y, m, d] = dueIso.split('-');
  const dateTr = `${d}.${m}.${y}`;
  if (daysLeft === 0) {
    return {
      title: `Bugün Son Gün: ${title}`,
      body: `${title} ödemesi için bugün (${dateTr}) son gün. Tutar: ${formatTry(amount)}`,
    };
  }
  if (daysLeft === 1) {
    return {
      title: `Yarın Son Gün: ${title}`,
      body: `${title} ödemesine 1 gün kaldı (${dateTr}). Tutar: ${formatTry(amount)}`,
    };
  }
  return {
    title: `Ödeme Hatırlatıcısı (${daysLeft} gün kaldı)`,
    body: `${title} ödemesine ${daysLeft} gün kaldı (${dateTr}). Tutar: ${formatTry(amount)}`,
  };
}

async function fetchDoc(accessToken, path) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore GET ${path} failed: ${res.status}`);
  const doc = await res.json();
  return fromFirestoreValue({ mapValue: { fields: doc.fields || {} } });
}

async function sendFcmMessage(accessToken, deviceToken, title, body, tag) {
  const url = `https://fcm.googleapis.com/v1/projects/${PROJECT_ID}/messages:send`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        token: deviceToken,
        notification: { title, body },
        data: { title, body, tag, url: '/' },
        webpush: {
          notification: {
            icon: '/icon-192.png',
            badge: '/favicon-32.png',
            tag,
          },
          fcm_options: { link: '/' },
        },
      },
    }),
  });
  return res.ok;
}

async function main() {
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawSa) {
    console.log('FIREBASE_SERVICE_ACCOUNT_JSON tanımlı değil, çıkılıyor.');
    return;
  }

  const sa = JSON.parse(rawSa);
  const accessToken = await getGoogleAccessToken(sa);
  const [state, notifConfig] = await Promise.all([
    fetchDoc(accessToken, 'portal_state/main'),
    fetchDoc(accessToken, 'portal_notifications/config'),
  ]);

  if (!state?.finance || !notifConfig?.enabled || !Array.isArray(notifConfig.tokens)) {
    console.log('Bildirim yapılandırması veya kayıtlı cihaz bulunamadı.');
    return;
  }

  const tokens = notifConfig.tokens.map((t) => t.token).filter(Boolean);
  if (tokens.length === 0) {
    console.log('Kayıtlı cihaz tokenı yok.');
    return;
  }

  const todayIso = getIstanbulTodayIso();
  const dueReminders = [];

  for (const cc of state.finance.creditCards || []) {
    if (cc.isPaid || !(Number(cc.remainingAmount) > 0) || !cc.dueDate) continue;
    const daysLeft = diffDays(todayIso, cc.dueDate);
    if (daysLeft === 3 || daysLeft === 2 || daysLeft === 1 || daysLeft === 0) {
      const msg = buildMessage(cc.bank, cc.remainingAmount, daysLeft, cc.dueDate);
      dueReminders.push({
        ...msg,
        tag: `cc:${cc.id}:${cc.dueDate}:d${daysLeft}:${todayIso}`,
      });
    }
  }

  for (const exp of state.finance.fixedExpenses || []) {
    if (exp.isPaid || !(Number(exp.amount) > 0)) continue;
    const dueIso = resolveFixedExpenseDueIso(exp, todayIso);
    if (!dueIso) continue;
    const daysLeft = diffDays(todayIso, dueIso);
    if (daysLeft === 3 || daysLeft === 2 || daysLeft === 1 || daysLeft === 0) {
      const msg = buildMessage(exp.title, exp.amount, daysLeft, dueIso);
      dueReminders.push({
        ...msg,
        tag: `exp:${exp.id}:${dueIso}:d${daysLeft}:${todayIso}`,
      });
    }
  }

  if (dueReminders.length === 0) {
    console.log(`[${todayIso}] 3-2-1-0 gün içinde bekleyen ödeme yok; bildirim gönderilmedi.`);
    return;
  }

  let sentCount = 0;
  for (const item of dueReminders) {
    for (const token of tokens) {
      const ok = await sendFcmMessage(accessToken, token, item.title, item.body, item.tag);
      if (ok) sentCount += 1;
    }
  }
  console.log(
    `[${todayIso}] ${dueReminders.length} ödeme için toplam ${sentCount} cihaz bildirimi gönderildi.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
