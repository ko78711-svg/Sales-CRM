// 商用車 CRM Service Worker：離線可開啟，且每次連網都優先取得最新版
const CACHE = 'cv-crm-v1';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Firebase 資料／驗證／儲存的 API 請求一律走網路，不快取
  if (/firestore\.googleapis\.com|identitytoolkit|securetoken|firebasestorage|googleapis\.com\/(upload|v0)/.test(url.href)) return;

  const cacheable = url.origin === location.origin || ['script', 'style', 'font'].includes(req.destination);
  if (!cacheable) return;

  // 網路優先、失敗時回退快取
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
