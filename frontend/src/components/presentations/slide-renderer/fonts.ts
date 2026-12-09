import {
  Arimo,
  Caladea,
  Carlito,
  Cousine,
  Inter,
  Lato,
  Lora,
  Montserrat,
  Noto_Sans,
  Noto_Serif,
  Nunito,
  Open_Sans,
  Playfair_Display,
  Poppins,
  Raleway,
  Roboto,
  Roboto_Condensed,
  Tinos,
} from "next/font/google";

/**
 * Shablon shriftlari brauzerda: backend `pptx_rules.FONT_CHOICES` (serverda o'rnatilgan, PDF ham
 * shular bilan chiziladi) → `next/font` (build vaqtida o'z serverimizdan beriladi, tashqi so'rov
 * yo'q). `preload: false` — fayl faqat shrift ishlatilganda yuklanadi. Office shriftlari o'rniga
 * metrik mos ochiq nusxalari (LibreOffice ham shularni qo'yadi): Calibri → Carlito, Cambria →
 * Caladea, Arial → Arimo, Times New Roman → Tinos, Courier New → Cousine.
 */
// `next/font` faqat literal parametrlarni qabul qiladi (spread va o'zgaruvchi yo'q).
const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const playfair = Playfair_Display({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const openSans = Open_Sans({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const roboto = Roboto({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const robotoCondensed = Roboto_Condensed({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const lato = Lato({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const arimo = Arimo({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const tinos = Tinos({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const cousine = Cousine({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const carlito = Carlito({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const caladea = Caladea({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const notoSans = Noto_Sans({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const notoSerif = Noto_Serif({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});

const poppins = Poppins({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
  preload: false,
});
const nunito = Nunito({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const raleway = Raleway({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});
const lora = Lora({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  preload: false,
});

const FAMILIES: Record<string, string> = {
  inter: inter.style.fontFamily,
  "playfair display": playfair.style.fontFamily,
  "open sans": openSans.style.fontFamily,
  roboto: roboto.style.fontFamily,
  "roboto condensed": robotoCondensed.style.fontFamily,
  lato: lato.style.fontFamily,
  poppins: poppins.style.fontFamily,
  nunito: nunito.style.fontFamily,
  raleway: raleway.style.fontFamily,
  lora: lora.style.fontFamily,
  montserrat: montserrat.style.fontFamily,
  arial: arimo.style.fontFamily,
  "liberation sans": arimo.style.fontFamily,
  "times new roman": tinos.style.fontFamily,
  "liberation serif": tinos.style.fontFamily,
  "courier new": cousine.style.fontFamily,
  "liberation mono": cousine.style.fontFamily,
  "dejavu sans mono": cousine.style.fontFamily,
  calibri: carlito.style.fontFamily,
  "calibri light": carlito.style.fontFamily,
  carlito: carlito.style.fontFamily,
  cambria: caladea.style.fontFamily,
  caladea: caladea.style.fontFamily,
  "dejavu sans": notoSans.style.fontFamily,
  "dejavu serif": notoSerif.style.fontFamily,
};

const SERIF = /serif|times|cambria|caladea|playfair|georgia/i;

/** Shablon shrifti → CSS `font-family` (noma'lum nom — qurilmada bo'lsa o'zi, aks holda o'xshash). */
export function fontStack(name: string): string {
  const known = FAMILIES[name.trim().toLowerCase()];
  if (known) return known;
  const generic = SERIF.test(name) && !/sans/i.test(name) ? "serif" : "sans-serif";
  return `"${name.replace(/"/g, "")}", ${generic}`;
}

/** Maket muharriridagi shriftlar ro'yxati (Google Fonts, `next/font`; o'zbek lotin harflari —
 * latin-ext: o', g', sh, ch). */
export const LAYOUT_FONTS = [
  "Inter",
  "Montserrat",
  "Poppins",
  "Roboto",
  "Playfair Display",
  "Nunito",
  "Open Sans",
  "Lato",
  "Raleway",
  "Lora",
  "Roboto Condensed",
  "Noto Sans",
  "Noto Serif",
] as const;
