import { HomeRingHero } from "./HomeRingHero";

/**
 * `data-ring="on"` — WebGL bor: hero'dagi karusel o'rnini halqa sahnasi egallaydi (CSS eski devorni
 * yashiradi; WebGL yo'q bo'lsa devor qoladi). `data-intro="skip"` — kirish animatsiyasi o'tkazib
 * yuboriladi: sessiyadagi birinchi kirish bosh sahifa bo'lmasa, qaytganlarga, reduced-motion'da,
 * WebGL yo'qda.
 */
const GATE_SCRIPT = `try{var d=document.documentElement,s=sessionStorage,ok=false;try{var c=document.createElement("canvas");ok=!!(c.getContext("webgl2")||c.getContext("webgl"))}catch(e){}if(ok)d.dataset.ring="on";var h=location.pathname.replace(/^\\/(uz-Cyrl|uz|ru|en)(?=\\/|$)/,"")||"/";if(!ok||h!=="/"||s.getItem("hero-intro")||matchMedia("(prefers-reduced-motion: reduce)").matches){s.setItem("hero-intro","1");d.dataset.intro="skip"}}catch(e){}`;

/** Skript HTML'ga birinchi paintdan oldin yoziladi — qoplama va devor miltillamaydi. */
export function HeroIntro() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />
      <noscript>
        <style>{".intro-cover{display:none!important}"}</style>
      </noscript>
      <HomeRingHero />
    </>
  );
}
