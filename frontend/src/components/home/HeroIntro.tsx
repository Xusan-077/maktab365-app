import Image from "next/image";

/**
 * `data-intro="play"` — kirish animatsiyasi o'ynaydi (`intro.ts`): faqat sessiyadagi birinchi kirish
 * bosh sahifa bo'lsa va reduced-motion so'ralmagan bo'lsa.
 */
const GATE_SCRIPT = `try{var s=sessionStorage,h=location.pathname.replace(/^\\/(uz-Cyrl|uz|ru|en)(?=\\/|$)/,"")||"/";if(h==="/"&&!s.getItem("hero-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="play";s.setItem("hero-intro","1")}catch(e){}`;

const LOGO = { width: 1537, height: 293, unoptimized: true, priority: true };

/** Skript va fon layout'da: hero keyinroq stream bo'lsa ham sahifa miltillamaydi. */
export function HeroIntro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />
      <div className="hero-intro-backdrop" aria-hidden>
        <span className="block w-44 sm:w-64">
          <Image
            src="/logo-horizontal.svg"
            alt=""
            {...LOGO}
            className="h-auto w-full dark:hidden"
          />
          <Image
            src="/logo-horizontal-dark.svg"
            alt=""
            {...LOGO}
            className="hidden h-auto w-full dark:block"
          />
        </span>
        <span data-intro-count>0%</span>
      </div>
    </>
  );
}
