// 《我们生活在南京》时间轴地图 · Service Worker
// 页面导航：网络优先（在线总是最新），离线回退缓存的 index.html
// 同源静态资源：缓存优先 + 后台更新
// 高德瓦片 / Leaflet CDN：stale-while-revalidate，运行时缓存上限 600 条
const VER = "nj-tl-v1";
const TILE = "nj-tiles-v1";
const CORE = [
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(VER).then(c => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VER && k !== TILE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function trim(name, max) {
  caches.open(name).then(c => c.keys().then(ks => {
    if (ks.length > max) return Promise.all(ks.slice(0, ks.length - max).map(k => c.delete(k)));
  })).catch(() => {});
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 页面导航
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VER).then(c => c.put("./index.html", copy)).catch(() => {});
        }
        return res;
      }).catch(() =>
        caches.match("./index.html", { ignoreSearch: true }).then(r => r || caches.match("./"))
      )
    );
    return;
  }

  // 同源静态资源
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(hit => {
        const net = fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VER).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // 高德瓦片 & Leaflet CDN
  if (/(^|\.)autonavi\.com$/.test(url.hostname) || /(^|\.)unpkg\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.open(TILE).then(c => c.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res && (res.ok || res.type === "opaque")) {
            c.put(req, res.clone()).catch(() => {});
            if (Math.random() < 0.05) trim(TILE, 600);
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      }))
    );
  }
});
