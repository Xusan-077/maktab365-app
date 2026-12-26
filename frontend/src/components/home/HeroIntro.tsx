import { useTranslations } from "next-intl";

/**
 * `data-intro="play"` — kirish animatsiyasi o'ynaydi (`intro.ts`): faqat sessiyadagi birinchi kirish
 * bosh sahifa bo'lsa va reduced-motion so'ralmagan bo'lsa.
 */
const GATE_SCRIPT = `try{var s=sessionStorage,h=location.pathname.replace(/^\\/(uz-Cyrl|uz|ru|en)(?=\\/|$)/,"")||"/";if(h==="/"&&!s.getItem("hero-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="play";s.setItem("hero-intro","1")}catch(e){}`;

/** Skript va fon layout'da: hero keyinroq stream bo'lsa ham sahifa miltillamaydi. */
export function HeroIntro() {
  const brand = useTranslations("brand");
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />
      <div className="hero-intro-backdrop" aria-hidden>
        <span>{brand("name")}</span>
      </div>
    </>
  );
}
