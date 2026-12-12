"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BOOK_PADDING,
  BOOK_PAN_ZOOM,
  clampPan,
  fitScale,
  panBounds,
  zoomAround,
  type Size,
} from "@/lib/pdf/book";
import {
  clampZoomSmooth,
  doubleTapZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  wheelZoomSmooth,
  ZOOM_BUTTON_ANIMATION_MS,
  ZOOM_COMMIT_DEBOUNCE_MS,
  ZOOM_SETTLE_LOCK_MS,
} from "@/lib/pdf/zoom";
import { createViewTransform } from "@/lib/pdf/view-transform";

interface Point {
  x: number;
  y: number;
}

/** Ctrl+g'ildirak to'xtagach shuncha ms dan keyin zoom holatga yoziladi. */
const WHEEL_COMMIT_MS = ZOOM_COMMIT_DEBOUNCE_MS;
/** Zoom tinchigach betlar shuncha ms dan keyin aniqroq qayta chiziladi. */
const RERENDER_DEBOUNCE_MS = 150;
/**
 * Pinch/g'ildirak/tugma zoom'i tugagach shuncha ms davomida swipe/varaq ag'darish qabul qilinmaydi:
 * barmoqlar bir vaqtda ko'tarilmaydi va qolgan barmoq harakati boshqa betga o'tkazib yubormasin.
 */
const GESTURE_COOLDOWN_MS = ZOOM_SETTLE_LOCK_MS;
/** Zoom/fit animatsiyasi (tugma, klaviatura, ikki marta bosish), ms. */
const SPRING_MS = ZOOM_BUTTON_ANIMATION_MS;

/** Safari'ning trackpad / iOS pinch hodisasi (standart `lib.dom` da yo'q). */
interface GestureLike extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

const distance = (touches: TouchList) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
const midpoint = (touches: TouchList): Point => ({
  x: (touches[0].clientX + touches[1].clientX) / 2,
  y: (touches[0].clientY + touches[1].clientY) / 2,
});

/**
 * Kitob rejimi zoom'i va pan'i: kitob joylashuvi (`book`) o'zgarmaydi, ko'rinish faqat GPU
 * transform'da (`view`: `scale` = «Moslash» × zoom, `x`/`y` — pan). Zoom holati umumiy store'da (`zoom`,
 * 1 = «Moslash»); tugma/klaviatura o'zgarishi prujina bilan, fokus nuqtasi (kursor, barmoqlar,
 * yo'q bo'lsa markaz) joyida qoladi. Pinch va Ctrl+g'ildirak harakat paytida transformni to'g'ridan
 * to'g'ri o'zgartiradi, qo'yib yuborilganda holatga yoziladi. Stage o'zgarsa (oyna, Mavzu paneli)
 * «Moslash» qayta hisoblanadi va kitob silliq o'tadi.
 */
export function useBookZoom({
  stage,
  book,
  zoom,
  setZoom,
  instant,
  onLayerHint,
}: {
  /**
   * Transform qilinadigan element (kitob) uchun: gesture paytida `true` — `will-change: transform`
   * (GPU qatlami, silliq), tugagach `false` — brauzer qatlamni yangi masshtabda aniq qayta chizadi.
   */
  onLayerHint?: (active: boolean) => void;
  stage: HTMLElement | null;
  /** Kitobning joylashuv o'lchami (transform'siz). */
  book: Size;
  zoom: number;
  setZoom: (zoom: number) => void;
  /** Animatsiyasiz (prefers-reduced-motion / sust qurilma). */
  instant: boolean;
}) {
  const [transform] = useState(createViewTransform);
  const [stageSize, setStageSize] = useState<Size>({ width: 0, height: 0 });
  const stageCenter = useRef<Point | null>(null);
  /** Keyingi zoom o'zgarishining fokus nuqtasi (stage markaziga nisbatan). */
  const focal = useRef<Point | null>(null);
  const initialized = useRef(false);
  /** Pinch / g'ildirak davom etmoqda: varaq ag'darish va pan to'xtaydi. */
  const live = useRef(false);
  /** Oxirgi pinch / g'ildirak zoom tugagan vaqt (`performance.now()`). */
  const liveEndedAt = useRef(0);

  const fit = fitScale(book, stageSize, BOOK_PADDING);
  const target = fit * zoom;

  // Stage o'lchami va markazi. Markaz siljisa (Mavzu paneli) kitob shu zahoti joyida qoladi, keyin
  // pastdagi effekt uni yangi markazga silliq olib boradi.
  useEffect(() => {
    if (!stage) return;
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      const previous = stageCenter.current;
      stageCenter.current = center;
      if (previous && initialized.current) {
        const { x, y } = transform.get();
        transform.set({ x: x - (center.x - previous.x), y: y - (center.y - previous.y) });
      }
      setStageSize({ width: rect.width, height: rect.height });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stage, transform]);

  const bounds = useCallback(
    (value: number) => panBounds(book, value, stageSize, BOOK_PADDING),
    [book, stageSize],
  );

  // Zoom yoki «Moslash» o'zgardi → yangi masshtab va pan (fokus nuqtasi joyida, chegaralar ichida).
  useLayoutEffect(() => {
    if (!book.width || !stageSize.width) return;
    const from = transform.get();
    const point = focal.current ?? { x: 0, y: 0 };
    focal.current = null;
    const pan = clampPan(zoomAround(from, point, from.scale, target), bounds(target));
    transform.stop();
    // Har qanday manbadan zoom (tugma, klaviatura, Aa, pinch commit): animatsiya va undan keyingi
    // `GESTURE_COOLDOWN_MS` davomida swipe/varaq ag'darish yo'q.
    if (initialized.current) {
      liveEndedAt.current = Math.max(liveEndedAt.current, performance.now() + SPRING_MS);
    }
    if (instant || !initialized.current) {
      initialized.current = true;
      transform.set({ ...pan, scale: target });
      return;
    }
    transform.animate({ ...pan, scale: target }, SPRING_MS);
  }, [target, book.width, stageSize.width, instant, bounds, transform]);

  useEffect(() => transform.stop, [transform]);

  const toFocal = useCallback((client?: Point): Point | null => {
    const center = stageCenter.current;
    return client && center ? { x: client.x - center.x, y: client.y - center.y } : null;
  }, []);

  /** Aniq zoom (tugma, klaviatura, Aa): `client` — fokus nuqtasi (bo'lmasa markaz). */
  const zoomTo = useCallback(
    (next: number, client?: Point) => {
      focal.current = toFocal(client);
      setZoom(next);
    },
    [setZoom, toFocal],
  );

  /** Ikki marta bosish: «Moslash» ↔ 200%, bosilgan joy ekranda qoladi. */
  const toggleAt = useCallback(
    (client: Point) => zoomTo(doubleTapZoom(zoom), client),
    [zoom, zoomTo],
  );

  /** Pan (sichqoncha/barmoq/g'ildirak): chegaralar ichida, animatsiyasiz. */
  const panTo = useCallback(
    (next: Point) => {
      transform.stop();
      transform.set(clampPan(next, bounds(transform.get().scale)));
    },
    [bounds, transform],
  );

  /** Harakat paytidagi masshtab (holatga yozilmaydi): `client` atrofida. */
  const liveScale = useCallback(
    (next: number, client: Point | null, origin?: { pan: Point; scale: number; focal: Point }) => {
      if (!fit) return;
      transform.stop();
      const value = Math.min(fit * MAX_ZOOM, Math.max(fit * MIN_ZOOM, next));
      const point = toFocal(client ?? undefined) ?? { x: 0, y: 0 };
      // Pinch: boshlang'ich nuqtaga nisbatan (barmoqlar siljisa kitob ham suriladi).
      const pan = origin
        ? {
            x: point.x - (origin.focal.x - origin.pan.x) * (value / origin.scale),
            y: point.y - (origin.focal.y - origin.pan.y) * (value / origin.scale),
          }
        : zoomAround(transform.get(), point, transform.get().scale, value);
      onLayerHint?.(true);
      transform.set({ ...clampPan(pan, bounds(value)), scale: value });
    },
    [fit, toFocal, bounds, transform, onLayerHint],
  );

  const commitLive = useCallback(() => {
    live.current = false;
    liveEndedAt.current = performance.now();
    onLayerHint?.(false);
    if (fit) setZoom(transform.get().scale / fit);
  }, [fit, transform, setZoom, onLayerHint]);

  // Ctrl/⌘+g'ildirak (va trackpad pinch'i): brauzer zoomi o'rniga kitob; oddiy g'ildirak — pan.
  useEffect(() => {
    if (!stage) return;
    let timer = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        if (!fit) return;
        live.current = true;
        const inside = stage.contains(event.target as Node);
        // Uzluksiz: har hodisada 0.05 ga yaxlitlanmaydi (trackpad'ning mayda qadamlari to'planadi).
        const current = transform.get().scale / fit;
        liveScale(
          fit * clampZoomSmooth(wheelZoomSmooth(current, event.deltaY, event.deltaMode)),
          inside ? { x: event.clientX, y: event.clientY } : null,
        );
        window.clearTimeout(timer);
        timer = window.setTimeout(commitLive, WHEEL_COMMIT_MS);
        return;
      }
      if (!stage.contains(event.target as Node) || zoom <= BOOK_PAN_ZOOM) return;
      event.preventDefault();
      const { x, y } = transform.get();
      panTo({ x: x - event.deltaX, y: y - event.deltaY });
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("wheel", onWheel);
    };
  }, [stage, fit, zoom, transform, liveScale, commitLive, panTo]);

  // Ikki barmoq (pinch): harakat paytida transform, qo'yilganda holatga.
  useEffect(() => {
    if (!stage) return;
    let start: { distance: number; scale: number; pan: Point; focal: Point } | null = null;
    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      const point = midpoint(event.touches);
      live.current = true;
      start = {
        distance: distance(event.touches),
        scale: transform.get().scale,
        pan: { x: transform.get().x, y: transform.get().y },
        focal: toFocal(point) ?? { x: 0, y: 0 },
      };
    };
    const onMove = (event: TouchEvent) => {
      if (!start || event.touches.length !== 2) return;
      event.preventDefault();
      const ratio = start.distance > 0 ? distance(event.touches) / start.distance : 1;
      liveScale(start.scale * ratio, midpoint(event.touches), start);
    };
    const onEnd = (event: TouchEvent) => {
      if (!start || event.touches.length >= 2) return;
      start = null;
      commitLive();
    };
    // Safari: macOS trackpad pinch `ctrlKey` li wheel emas, `gesture*` hodisalari. Bekor qilinmasa
    // brauzer butun sahifani kattalashtiradi. iOS'da pinch touch orqali (`start`) — bu yerda faqat
    // brauzer zoom'i to'xtatiladi.
    let gesture: { scale: number; pan: Point; focal: Point; client: Point | null } | null = null;
    const onGestureStart = (event: Event) => {
      event.preventDefault();
      if (start) return;
      const { clientX, clientY } = event as GestureLike;
      const inside = event.target instanceof Node && stage.contains(event.target);
      const client = inside && Number.isFinite(clientX) ? { x: clientX, y: clientY } : null;
      live.current = true;
      gesture = {
        scale: transform.get().scale,
        pan: { x: transform.get().x, y: transform.get().y },
        focal: toFocal(client ?? undefined) ?? { x: 0, y: 0 },
        client,
      };
    };
    const onGestureChange = (event: Event) => {
      event.preventDefault();
      if (!gesture || start) return;
      liveScale(gesture.scale * ((event as GestureLike).scale || 1), gesture.client, gesture);
    };
    const onGestureEnd = (event: Event) => {
      event.preventDefault();
      const current = gesture;
      gesture = null;
      if (current && !start) commitLive();
    };
    window.addEventListener("gesturestart", onGestureStart, { passive: false });
    window.addEventListener("gesturechange", onGestureChange, { passive: false });
    window.addEventListener("gestureend", onGestureEnd, { passive: false });
    stage.addEventListener("touchstart", onStart, { passive: true });
    stage.addEventListener("touchmove", onMove, { passive: false });
    stage.addEventListener("touchend", onEnd);
    stage.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("gesturestart", onGestureStart);
      window.removeEventListener("gesturechange", onGestureChange);
      window.removeEventListener("gestureend", onGestureEnd);
      stage.removeEventListener("touchstart", onStart);
      stage.removeEventListener("touchmove", onMove);
      stage.removeEventListener("touchend", onEnd);
      stage.removeEventListener("touchcancel", onEnd);
    };
  }, [stage, transform, toFocal, liveScale, commitLive]);

  // Zoom tinchigach betlar `devicePixelRatio × masshtab` da qayta chiziladi (0.25 qadam bilan —
  // har mayda o'zgarishda emas).
  const [renderScale, setRenderScale] = useState(1);
  useEffect(() => {
    const next = Math.max(1, Math.ceil(target * 4) / 4);
    const timer = window.setTimeout(() => setRenderScale(next), RERENDER_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [target]);

  return {
    transform,
    stageSize,
    renderScale,
    /** Kattalashgan: sudrash — pan (varaq ag'darilmaydi). */
    panMode: zoom > BOOK_PAN_ZOOM,
    /** Pinch yoki Ctrl+g'ildirak davom etmoqda yoki hozirgina tugadi (swipe qabul qilinmaydi). */
    isLive: () => live.current || performance.now() - liveEndedAt.current < GESTURE_COOLDOWN_MS,
    /**
     * «Moslash» dan farqli masshtab (kattalashgan yoki kichraygan, animatsiya davomida ham):
     * swipe va chekkadan varaqlash o'chadi — sahifa faqat tugma/klaviatura bilan almashadi.
     */
    isZoomed: () =>
      Math.abs(zoom - 1) > BOOK_PAN_ZOOM - 1 ||
      (fit > 0 && Math.abs(transform.get().scale / fit - 1) > BOOK_PAN_ZOOM - 1),
    zoomTo,
    toggleAt,
    panTo,
  };
}
