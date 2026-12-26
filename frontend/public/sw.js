/* maktab365 Service Worker: oflayn qobiq va ochiq kontent keshi.
 *
 * - /_next/static/*, ikonkalar: cache-first (fayl nomida xesh bor).
 * - Sahifa navigatsiyasi: network-first (4 s), muvaffaqiyatli javob keshlanadi; internet yo'q bo'lsa
 *   avval ko'rilgan sahifa, aks holda /offline.html.
 * - Ochiq kitob ma'lumoti (`/api/backend/api/v1/pdf-books/…` GET): network-first, kesh faqat
 *   internet yo'q bo'lsa. (Avval stale-while-revalidate edi: bet rasmlari qayta aylantirilgach
 *   keshdagi eski `page_images.base_url` o'chirilgan versiyaga ishora qilib, darslik birinchi
 *   ochilishda «ochilmadi» xatosini berardi, refresh'dan keyingina ochilardi.)
 *   Imzolangan URL, yuklab olish, qidiruv va statistika keshlanmaydi.
 * - PDF fayllar bu yerda KESHLANMAYDI: "Oflayn saqlash" ularni sahifaning o'zi `maktab365-pdf-v1`
 *   keshiga yozadi (shu nomli kesh yangilanishda o'chirilmaydi).
 * - Bet rasmlari va matni (ommaviy CDN, URL'da versiya — o'zgarmaydi): cache-first, ochilganlari
 *   `m365-page-images-v1` da; "Oflayn saqlash" nusxasi `maktab365-offline-pages-v1` da.
 */
const VERSION = "v5";
const STATIC_CACHE = `m365-static-${VERSION}`;
const PAGE_CACHE = `m365-pages-${VERSION}`;
const DATA_CACHE = `m365-data-${VERSION}`;
const IMAGE_CACHE = "m365-page-images-v1";
const KEEP = new Set([
  STATIC_CACHE,
  PAGE_CACHE,
  DATA_CACHE,
  IMAGE_CACHE,
  "maktab365-pdf-v1",
  "maktab365-offline-pages-v1",
]);
const PAGE_LIMIT = 40;
const IMAGE_LIMIT = 300;
const PAGE_ASSET = /\/pages\/[0-9a-f-]{36}\/[0-9a-f]{32}\/\d+(-\d+\.webp|\.json)$/;

const NEVER_CACHE = ["/file-url/", "/download/", "/search/", "/stats/", "/slides/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGE_CACHE)
      .then((cache) => cache.add(new Request("/offline.html", { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => !KEEP.has(name)).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - limit))) {
    if (new URL(key.url).pathname !== "/offline.html") await cache.delete(key);
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    // Vaqt chegarasi yo'q: sekin javob (sovuq start) eski deploy'ning keshdagi sahifasiga
    // almashtirilmaydi — eski HTML o'chirilgan bo'laklarni so'rab xato oynasiga olib kelardi.
    // Kesh/offline faqat tarmoq haqiqatan uzilganda.
    const response = await fetch(request);
    if (response.ok && response.type === "basic") {
      cache.put(request, response.clone());
      trim(PAGE_CACHE, PAGE_LIMIT);
    }
    return response;
  } catch {
    return (await cache.match(request)) || (await cache.match("/offline.html")) || Response.error();
  }
}

async function networkFirstData(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request)) || Response.error();
  }
}

async function pageAsset(request) {
  // Har qanday keshdan (ochilgan betlar yoki oflayn nusxa).
  const hit = await caches.match(request, { ignoreVary: true });
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.type !== "opaque") {
    const cache = await caches.open(IMAGE_CACHE);
    cache.put(request, response.clone()).then(() => trim(IMAGE_CACHE, IMAGE_LIMIT));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (PAGE_ASSET.test(url.pathname)) {
    event.respondWith(pageAsset(request));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || /^\/(icon|apple-icon|logo)/.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (
    url.pathname.startsWith("/api/backend/api/v1/pdf-books/") &&
    !NEVER_CACHE.some((part) => url.pathname.includes(part))
  ) {
    event.respondWith(networkFirstData(request));
  }
});
