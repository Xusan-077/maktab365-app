/**
 * `data-intro="play"` — kirish animatsiyasi o'ynaydi (`intro.ts`): faqat sessiyadagi birinchi kirish
 * bosh sahifa bo'lsa va reduced-motion so'ralmagan bo'lsa.
 */
const GATE_SCRIPT = `try{var s=sessionStorage,h=location.pathname.replace(/^\\/(uz-Cyrl|uz|ru|en)(?=\\/|$)/,"")||"/";if(h==="/"&&!s.getItem("hero-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="play";s.setItem("hero-intro","1")}catch(e){}`;

/** Skript layout'da: hero keyinroq stream bo'lsa ham kitoblar devori miltillamaydi. */
export function HeroIntro() {
  return <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />;
}
