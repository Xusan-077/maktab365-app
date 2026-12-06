/**
 * Lokal test uchun taqdimotlar (backend hali yo'q) — **yangi taqdimot faqat shu ro'yxatga qo'shiladi**:
 * katalog kartasi (`/taqdimotlar`) va ko'rgich (`/presentation-demo/<slug>`) shu yerdan oladi.
 *
 * Ikki xil manba, ko'rgich ikkalasida bir xil (`ViewerShell`: panel, to'liq ekran, klaviatura):
 * - `json` — slaydlar ma'lumot sifatida (`lib/presentation-demo/types.ts`), viewer o'zi chizadi; kartada
 *   birinchi slayd jonli chiziladi.
 * - `html` — o'z shablonidagi tayyor HTML (`public/` da, iframe'da `?embed=1` bilan ochiladi; slaydlarni
 *   `postMessage` orqali ko'rgich boshqaradi — protokol `lib/presentation-demo/embed.ts`); kartada
 *   birinchi slaydning rasmi (`cover`).
 *
 * Boshqa demo JSON'lar (algebra, biologiya, Amir Temur, geografiya) papkada qolgan, lekin ro'yxatda yo'q.
 */

import type { DemoPresentationSource } from "@/lib/presentation-demo/decks";
import historyAsiaAfrica from "./tarix-osiyo-afrika-anaviy-jamiyat.json";

/** Tartib — katalog va bosh sahifadagi kartalar tartibi (fan nomi bo'yicha). */
export const DEMO_PRESENTATIONS: DemoPresentationSource[] = [
  {
    kind: "html",
    slug: "biologiya-oqsillar-funksiyasi",
    // Manba: `docs/prototype/gen_biologiya_oqsillar.py` (shablon `docs/prototype/biyalogiya.html`).
    src: "/presentations/biologiya-oqsillar/index.html",
    cover: "/presentations/biologiya-oqsillar/cover.jpg",
    theme: "bio",
    kicker: "Biologiya · 9-sinf · 27-mavzu",
    title: "Oqsillarning funksiyasi",
    subtitle: "Oqsillarning 9 ta funksiyasi (71–72-bet)",
    slides: 11,
  },
  {
    kind: "html",
    slug: "fizika-issiqlik-qaytmasligi",
    // Manba: `docs/prototype/gen_fizika_qaytmaslik.py` (shablon `docs/prototype/fizika.html`), darslik 72–73-bet.
    src: "/presentations/fizika-qaytmaslik/index.html",
    cover: "/presentations/fizika-qaytmaslik/cover.jpg",
    theme: "math",
    kicker: "Fizika · 9-sinf · 24-§",
    title: "Issiqlik jarayonlarining qaytmasligi",
    subtitle: "Termodinamikaning ikkinchi qonuni (72–73-bet)",
    slides: 11,
  },
  {
    kind: "html",
    slug: "geografiya-yevropa-iqtisodiyoti",
    // Manba: `docs/prototype/gen_geografiya_yevropa.py` (shablon `docs/prototype/geografiya.html`), darslik 72–74-bet.
    src: "/presentations/geografiya-yevropa/index.html",
    cover: "/presentations/geografiya-yevropa/cover.jpg",
    theme: "geo",
    kicker: "Geografiya · 9-sinf · 25-§",
    title: "Yevropa mamlakatlarining iqtisodiyoti",
    subtitle: "Sanoat, qishloq xo‘jaligi va turizm (72–74-bet)",
    slides: 12,
  },
  {
    kind: "html",
    slug: "kimyo-metallar-tabiatda",
    // Manba: `docs/prototype/gen_kimyo_metallar.py` (shablon `docs/prototype/kimyo.html`).
    src: "/presentations/kimyo-metallar/index.html",
    cover: "/presentations/kimyo-metallar/cover.jpg",
    theme: "bio",
    kicker: "Kimyo · 9-sinf · 15-§",
    title: "Metallarning tabiatda tarqalishi",
    subtitle: "Olinishi va ishlatilishi",
    slides: 12,
  },
  // «Jahon tarixi» 9-sinf, 14-mavzu — darslik365.uz dagi PDF (har slaydda `source`).
  { kind: "json", slug: "tarix-osiyo-afrika-anaviy-jamiyat", data: historyAsiaAfrica },
];
