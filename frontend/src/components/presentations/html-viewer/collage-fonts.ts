import { Bebas_Neue, David_Libre } from "next/font/google";

/** Tarix kollaj temasining shriftlari: Bebas Neue — sarlavha, yorliq; David Libre — matn. Faqat lotin. */
const bebas = Bebas_Neue({
  variable: "--font-bebas",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  preload: false,
});

const davidLibre = David_Libre({
  variable: "--font-david-libre",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});

/** Taqdimot ildiziga qo'yiladigan CSS o'zgaruvchilari (`--font-bebas`, `--font-david-libre`). */
export const COLLAGE_FONT_VARIABLES = `${bebas.variable} ${davidLibre.variable}`;
