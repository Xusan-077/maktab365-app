export interface View {
  x: number;
  y: number;
  scale: number;
}

export interface ViewTransform {
  get(): View;
  /** Darhol qo'llaydi (animatsiya to'xtamaydi — avval `stop`). */
  set(next: Partial<View>): void;
  /** Joriy holatdan `next` ga so'nib boradigan harakat. */
  animate(next: View, duration: number): void;
  stop(): void;
  /** Transform yoziladigan element (ulanganda joriy holat darhol qo'llanadi). */
  attach(element: HTMLElement | null): void;
}

export function viewCss({ x, y, scale }: View): string {
  return [
    x ? `translateX(${x}px)` : "",
    y ? `translateY(${y}px)` : "",
    scale === 1 ? "" : `scale(${scale})`,
  ]
    .filter(Boolean)
    .join(" ");
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Zoom/pan faqat DOM transform'da: React qayta chizilmaydi, animatsiya kutubxonasi kerak emas. */
export function createViewTransform(): ViewTransform {
  let view: View = { x: 0, y: 0, scale: 1 };
  let element: HTMLElement | null = null;
  let frame = 0;

  const apply = (next: View) => {
    view = next;
    if (element) element.style.transform = viewCss(view);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  return {
    get: () => view,
    set: (next) => apply({ ...view, ...next }),
    animate(next, duration) {
      stop();
      const from = view;
      let start: number | null = null;
      const step = (now: number) => {
        start ??= now;
        const t = easeOut(Math.min(1, (now - start) / duration));
        apply({
          x: from.x + (next.x - from.x) * t,
          y: from.y + (next.y - from.y) * t,
          scale: from.scale + (next.scale - from.scale) * t,
        });
        frame = now - start < duration ? requestAnimationFrame(step) : 0;
      };
      frame = requestAnimationFrame(step);
    },
    stop,
    attach(next) {
      element = next;
      apply(view);
    },
  };
}
