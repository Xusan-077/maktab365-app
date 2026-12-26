/** Kirish animatsiyasining davomiyligi; `globals.css` dagi `.hero-intro` keyframe'lari ham shuncha. */
export const INTRO_MS = 3000;
/** Karusel shuncha kartani aylanib o'tib o'z o'rnida to'xtaydi. */
const TRAVEL = 16;
const IMAGE_WAIT_MS = 1500;

/**
 * Oddiy aylanishga qo'shiladigan siljish (kartalarda). Faqat oldinga yuradi, tezligi asta nolga
 * tushadi — oxirida karusel to'xtamasdan o'z tezligiga o'tadi.
 */
export function introLead(elapsedMs: number): number {
  const left = 1 - Math.min(1, Math.max(0, elapsedMs / INTRO_MS));
  return left === 0 ? 0 : -TRAVEL * left ** 4;
}

function imagesReady(stage: HTMLElement) {
  const loads = Array.from(stage.querySelectorAll("img"), (image) => {
    image.loading = "eager";
    return image.decode().catch(() => undefined);
  });
  const limit = new Promise((resolve) => setTimeout(resolve, IMAGE_WAIT_MS));
  return Promise.race([Promise.all(loads), limit]);
}

/**
 * `html[data-intro="play"]` bo'lsa kirishni o'ynatadi: `run` — CSS sahnani markazdan o'z joyiga
 * olib boradi, `done` — tugadi. Bosish, tugma yoki scroll kirishni o'tkazib yuboradi.
 */
export function playIntro(stage: HTMLElement, onStart: (startedAt: number) => void): () => void {
  const root = document.documentElement;
  const slot = stage.parentElement;
  if (!slot || root.dataset.intro !== "play") return () => {};

  const skips = ["click", "keydown", "wheel", "touchmove"] as const;
  let timer = 0;
  let alive = true;
  const stop = () => {
    alive = false;
    clearTimeout(timer);
    skips.forEach((type) => window.removeEventListener(type, finish));
    root.style.overflow = "";
    root.style.scrollbarGutter = "";
  };
  const finish = () => {
    stop();
    root.dataset.intro = "done";
  };

  window.scrollTo(0, 0);
  root.style.overflow = "hidden";
  root.style.scrollbarGutter = "stable";
  skips.forEach((type) => window.addEventListener(type, finish, { passive: true }));
  imagesReady(stage).then(() => {
    if (!alive) return;
    const { top, height } = slot.getBoundingClientRect();
    slot.style.setProperty("--intro-y", `${window.innerHeight / 2 - top - height / 2}px`);
    root.dataset.intro = "run";
    onStart(performance.now());
    timer = window.setTimeout(finish, INTRO_MS);
  });
  // Boshlanmasdan uzilsa (dev rejimidagi ikki marta ishga tushish) holat "play" da qoladi.
  return () => (root.dataset.intro === "run" ? finish() : stop());
}
