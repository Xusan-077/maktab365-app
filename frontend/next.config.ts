import type { NextConfig } from "next";
/**
 * `next-intl/config` → so'rov konfiguratsiyasi. `next-intl/plugin` ishlatilmaydi: u yuklanganda `@swc/core`
 * native binarini talab qiladi (faqat xabar ekstraktsiyasi uchun, bizda yo'q), Cloudflare build muhitida esa
 * u kesh papkasi tekshiruvidan o'tmay build'ni yiqitadi. Plagin bizga qiladigan yagona ish — shu alias.
 */
const NEXT_INTL_REQUEST_CONFIG = "./src/lib/i18n/request.ts";

/** `lib/i18n/config.ts` dagi tillar (u yerdan import qilib bo'lmaydi: config fayli alohida yuklanadi). */
const LOCALE = ":locale(uz|uz-Cyrl|ru|en)";

/**
 * Mavzu tizimi olib tashlangach eski manzillar yangi joyga yo'naltiriladi (308, saqlanadigan
 * qidiruv natijalari va xatcho'plar uchun). Tilsiz manzillar avval til prefiksini oladi (proxy),
 * keyin shu qoidalarga tushadi.
 */
const MOVED: { source: string; destination: string }[] = [
  // PDF darsliklar asosiy "Darsliklar" bo'limiga ko'chdi
  { source: `/${LOCALE}/pdf-kitoblar`, destination: "/:locale/textbooks" },
  { source: `/${LOCALE}/pdf-kitoblar/:id`, destination: "/:locale/textbooks/:id" },
  // Eski kitob/mavzu sahifalari: `/darsliklar/{kitob}/{mavzu}`. Sinf (`9`) bilan boshlangan yo'llar
  // yangi `/darsliklar/{sinf}/{slug}` manzillari — ularga tegilmaydi. (Pattern ichida `$` butun
  // yo'l oxirini bildiradi, shuning uchun sinf bo'lagi `/` bilan tekshiriladi.)
  {
    source: `/${LOCALE}/darsliklar/:book((?![0-9]{1,2}/)[^/]+)/:topic`,
    destination: "/:locale/textbooks",
  },
  // Sinf sahifasi yo'q: `/darsliklar/9` → katalog filtri (so'rov parametrlari, masalan `?q=`, saqlanadi)
  {
    source: `/${LOCALE}/darsliklar/:sinf([0-9]{1,2})`,
    destination: "/:locale/textbooks?sinf=:sinf",
  },
  // Ochiq kitob xaritasi o'quvchi paneliga (`/kabinet/darsliklar/N/<slug>`) ko'chdi: kitob o'qish oynasida ochiladi
  {
    source: `/${LOCALE}/darsliklar/:sinf([0-9]{1,2})/:slug/xarita`,
    destination: "/:locale/textbooks/:sinf/:slug/read",
  },
  { source: `/${LOCALE}/kabinet/xaritam`, destination: "/:locale/student/textbooks" },
  // Alohida aloqa sahifasi yo'q (footer havolasi 404 berardi): murojaat formasi Yordam sahifasida
  { source: `/${LOCALE}/aloqa`, destination: "/:locale/help" },
  // "Fanlar" sahifasi olib tashlandi: fanlar katalog filtrida (`?fan=`)
  { source: `/${LOCALE}/fanlar`, destination: "/:locale/textbooks" },
  { source: `/${LOCALE}/fanlar/:subject`, destination: "/:locale/textbooks?fan=:subject" },
  // Panel ichidagi eski bo'limlar
  // Fanlarim, Natijalar va Saqlanganlar sahifalari olib tashlandi: panel bosh sahifasiga
  { source: `/${LOCALE}/kabinet/fanlar/:path*`, destination: "/:locale/student" },
  { source: `/${LOCALE}/kabinet/natijalar`, destination: "/:locale/student" },
  { source: `/${LOCALE}/kabinet/saqlanganlar`, destination: "/:locale/student" },
  { source: `/${LOCALE}/kabinet/oyinlar`, destination: "/:locale/student" },
  { source: `/${LOCALE}/ustoz/saqlanganlar`, destination: "/:locale/teacher" },
  { source: `/${LOCALE}/ustoz/fanlar/:path*`, destination: "/:locale/textbooks" },
  { source: `/${LOCALE}/ustoz/mavzular`, destination: "/:locale/teacher" },
  // Alohida ro'yxatdan o'tish yo'q: email kodi bilan kirganda akkaunt o'zi yaratiladi
  { source: `/${LOCALE}/royxatdan-otish`, destination: "/:locale/login" },
  // Yangi manzillarda ham shu sahifalar yo'q
  {
    source: `/${LOCALE}/textbooks/:sinf([0-9]{1,2})`,
    destination: "/:locale/textbooks?sinf=:sinf",
  },
  { source: `/${LOCALE}/presentation`, destination: "/:locale/presentations" },
  { source: `/${LOCALE}/admin/presentation`, destination: "/:locale/admin/presentations" },
  { source: `/${LOCALE}/admin/presentations/:id`, destination: "/:locale/admin/presentations" },
  { source: `/${LOCALE}/admin/library`, destination: "/:locale/admin/books?bolim=kutubxona" },
  // Admin: PDF kitoblar `/admin/kitoblar` ga ko'chdi, mavzu sahifalari yo'q
  { source: `/${LOCALE}/admin/pdf-kitoblar/yangi`, destination: "/:locale/admin/books/new" },
  { source: `/${LOCALE}/admin/pdf-kitoblar/:path*`, destination: "/:locale/admin/books/:path*" },
  { source: `/${LOCALE}/admin/mavzular/:path*`, destination: "/:locale/admin/books" },
  // «Taqdimot qo'shish» sahifasi «Taqdimotlar» ichidagi modalga aylandi; darslik mavzusi
  // (interaktiv) taqdimot muharriri olib tashlandi — eski havolalar ro'yxatga.
  { source: `/${LOCALE}/admin/taqdimot`, destination: "/:locale/admin/presentations" },
  { source: `/${LOCALE}/admin/taqdimotlar/:id`, destination: "/:locale/admin/presentations" },
  // Ikkinchi (shablonli) taqdimotlar katalogi yagona `/taqdimotlar` ga birlashdi; taqdimot
  // sahifasi `/taqdimot/<id>` qoladi.
  { source: `/${LOCALE}/taqdimot`, destination: "/:locale/presentations" },
  // Kutubxona va Statistika — endi «Kitoblar» sahifasining tablari (`/kutubxona/<id>` qoladi).
  {
    source: `/${LOCALE}/admin/kutubxona`,
    destination: "/:locale/admin/books?bolim=kutubxona",
  },
  {
    source: `/${LOCALE}/admin/statistika`,
    destination: "/:locale/admin/books?bolim=analitika",
  },
  // Shablonlar — endi «Taqdimotlar» sahifasining tabi.
  {
    source: `/${LOCALE}/admin/shablonlar`,
    destination: "/:locale/admin/presentations?bolim=shablonlar",
  },
];

/**
 * Kitoblar bo'limi "Kutubxona"ga birlashdi: eski `/kitoblar/...` havolalari 301 bilan (saqlangan
 * havolalar va qidiruv indeksi uchun). Query (`?bet=`) saqlanadi; `/kitoblar/<uuid>` sahifaning
 * o'zida slug'ga yo'naltiriladi.
 */
/**
 * Bitta kanonik domen: `www` bilan ishlasak, `www`siz domen 301 bilan `www`ga o'tadi (https ni
 * Vercel o'zi majburlaydi). Domen `NEXT_PUBLIC_SITE_URL` dan; lokal/preview'da qoida yo'q.
 */
function canonicalHostRedirects() {
  const site = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.darslik365.uz").replace(
    /\/+$/,
    "",
  );
  let host = "";
  try {
    host = new URL(site).hostname;
  } catch {
    return [];
  }
  if (!host.startsWith("www.")) return [];
  return [
    {
      source: "/:path*",
      has: [{ type: "host" as const, value: host.slice(4) }],
      destination: `${site}/:path*`,
      statusCode: 301 as const,
    },
  ];
}

const MOVED_301: { source: string; destination: string }[] = [
  { source: `/${LOCALE}/kitoblar`, destination: "/:locale/library" },
  { source: `/${LOCALE}/kitoblar/:ref/oqish`, destination: "/:locale/library/:ref/read" },
  { source: `/${LOCALE}/kitoblar/:path*`, destination: "/:locale/library/:path*" },
];

const nextConfig: NextConfig = {
  /**
   * `cacheComponents` (PPR) O'CHIQ: Cloudflare Workers'da (OpenNext 1.20, Next 16.4) kesh eskirganda
   * sahifani runtime'da qayta render qilish Next'ning taymer bosqichlarida (`runInSequentialTasks`)
   * osilib qoladi; keyin `ResponseCache` batcher'i shu promise'ni izolyatdagi boshqa so'rovlarga
   * ulashadi → "Internal Server Error" (2026-12-01 hodisasi). OpenNext buni hali to'liq qo'llamaydi:
   * https://github.com/opennextjs/opennextjs-cloudflare/pull/1318. `"use cache"` alohida yoqilgan.
   */
  experimental: { useCache: true },
  turbopack: {
    resolveAlias: { "next-intl/config": NEXT_INTL_REQUEST_CONFIG },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  redirects: async () => [
    ...canonicalHostRedirects(),
    ...MOVED_301.map((rule) => ({ ...rule, statusCode: 301 as const })),
    ...MOVED.map((rule) => ({ ...rule, permanent: true })),
  ],
  // Kirish sahifalari brauzer keshida turmasin: kirgan foydalanuvchini proxy har safar o'z paneliga
  // yo'naltiradi (aks holda `s-maxage`/`stale-while-revalidate` bilan eski "kirish" sahifasi ko'rinib qoladi).
  headers: async () => [
    // https ni brauzer eslab qoladi (HSTS); kanonik domen http'da ochilmasin.
    {
      source: "/:path*",
      headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }],
    },
    {
      source: `/${LOCALE}/:page(login|onboarding)`,
      headers: [{ key: "Cache-Control", value: "private, no-cache, no-store, max-age=0" }],
    },
  ],
};

export default nextConfig;
