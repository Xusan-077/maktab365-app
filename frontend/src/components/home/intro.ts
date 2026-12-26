/** Kirish animatsiyasining davomiyligi; `globals.css` dagi `.hero-intro` keyframe'lari ham shuncha. */
export const INTRO_MS = 5300;
const IMAGE_WAIT_MS = 1500;

function imagesReady(stage: HTMLElement) {
  const loads = Array.from(stage.querySelectorAll("img"), (image) => {
    image.loading = "eager";
    return image.decode().catch(() => undefined);
  });
  const limit = new Promise((resolve) => setTimeout(resolve, IMAGE_WAIT_MS));
  return Promise.race([Promise.all(loads), limit]);
}

/**
 * `html[data-intro="play"]` bo'lsa kirishni o'ynatadi: `run` — kitoblar halqa bo'lib teriladi va
 * karuselga oqib kiradi (`ring.ts`), `done` — tugadi. Bosish, tugma yoki scroll kirishni o'tkazib
 * yuboradi.
 */
export function playIntro(stage: HTMLElement, onStart: (startedAt: number) => void): () => void {
  const root = document.documentElement;
  if (root.dataset.intro !== "play") return () => {};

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
    root.dataset.intro = "run";
    onStart(performance.now());
    timer = window.setTimeout(finish, INTRO_MS);
  });
  // Boshlanmasdan uzilsa (dev rejimidagi ikki marta ishga tushish) holat "play" da qoladi.
  return () => (root.dataset.intro === "run" ? finish() : stop());
}
