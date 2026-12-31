/** Kirish animatsiyasining davomiyligi. */
export const INTRO_MS = 3500;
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
 * `html[data-intro="play"]` bo'lsa kirishni o'ynatadi: `run` — kitoblar devor o'rnida halqa bo'lib
 * teriladi va karuselga oqib kiradi (`ring.ts`), `done` — tugadi. Sahifaning qolgan qismi (sarlavha,
 * qidiruv, scroll) bu paytda ham ishlayveradi.
 */
export function playIntro(stage: HTMLElement, onStart: (startedAt: number) => void): () => void {
  const root = document.documentElement;
  if (root.dataset.intro !== "play") return () => {};

  let timer = 0;
  let alive = true;
  const finish = () => {
    root.dataset.intro = "done";
  };

  imagesReady(stage).then(() => {
    if (!alive) return;
    root.dataset.intro = "run";
    onStart(performance.now());
    timer = window.setTimeout(finish, INTRO_MS);
  });
  // Boshlanmasdan uzilsa (dev rejimidagi ikki marta ishga tushish) holat "play" da qoladi.
  return () => {
    alive = false;
    clearTimeout(timer);
    if (root.dataset.intro === "run") finish();
  };
}
