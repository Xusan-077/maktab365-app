"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { HERO_COVERS } from "@/lib/hero-covers";
import { usePathname } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";

/** Three.js faqat bosh sahifada va faqat brauzerda (WebGL bo'lsa) yuklanadi. */
const HaloRingHero = dynamic(
  () => import("@/components/ui/halo-ring-hero").then((module) => module.HaloRingHero),
  { ssr: false },
);

const STORAGE_KEY = "hero-intro";
const SLOT = "[data-ring-slot]";
const SLOT_WAIT_MS = 8000;
const LAND_MS = 1100;
const EASE = "cubic-bezier(0.45, 0, 0.2, 1)";

const root = () => document.documentElement;

/** Scrollbar joyi saqlanadi: qulf ochilganda sahifa 15px siljimasin (tushish joyi aniq qoladi). */
function lockScroll() {
  root().style.overflow = "hidden";
  root().style.scrollbarGutter = "stable";
}

function unlockScroll() {
  root().style.overflow = "";
  root().style.scrollbarGutter = "";
}

/** Sahna sahifaga (hujjat koordinatalariga) joylanadi va faqat karusel uyasi ko'rinadi. */
function dock(cover: HTMLElement, slot: HTMLElement, height: number) {
  const rect = slot.getBoundingClientRect();
  const gap = Math.max(0, (height - rect.height) / 2);
  const right = Math.max(0, cover.clientWidth - rect.right);
  cover.style.height = `${height}px`;
  cover.style.top = `${window.scrollY + rect.top + rect.height / 2 - height / 2}px`;
  cover.style.clipPath = `inset(${gap}px ${right}px ${gap}px ${Math.max(0, rect.left)}px)`;
}

/**
 * Uyani kutadi (sahifa oqimi bilan kelishi mumkin), joylaydi va o'lcham o'zgarsa qayta joylaydi.
 * Balandlik faqat kenglik o'zgarganda yangilanadi — mobil manzil paneli sahnani qimirlatmasin.
 */
function keepDocked(
  cover: HTMLElement,
  height: { current: number },
  onVisible: (visible: boolean) => void,
): () => void {
  let slot: HTMLElement | null = null;
  let raf = 0;
  let width = window.innerWidth;
  const place = () => slot && dock(cover, slot, height.current);
  const resizeObserver = new ResizeObserver(place);
  const visibility = new IntersectionObserver((entries) =>
    onVisible(entries.some((entry) => entry.isIntersecting)),
  );
  const onResize = () => {
    if (window.innerWidth !== width) {
      width = window.innerWidth;
      height.current = window.innerHeight;
    }
    place();
  };
  const started = performance.now();
  const find = () => {
    slot = document.querySelector<HTMLElement>(SLOT);
    if (!slot) {
      if (performance.now() - started < SLOT_WAIT_MS) raf = requestAnimationFrame(find);
      return;
    }
    place();
    resizeObserver.observe(slot);
    resizeObserver.observe(document.body);
    visibility.observe(slot);
  };
  window.addEventListener("resize", onResize);
  find();
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
    resizeObserver.disconnect();
    visibility.disconnect();
  };
}

/** Butun ekrandan karusel uyasiga tushadi (sahna so'nmaydi); osmon opacity bilan sahifa fonigacha ochiladi. */
function landInto(cover: HTMLElement, slot: HTMLElement, height: number, done: () => void) {
  const rect = slot.getBoundingClientRect();
  const gap = Math.max(0, (height - rect.height) / 2);
  const dy = rect.top + rect.height / 2 - height / 2;
  const right = Math.max(0, cover.clientWidth - rect.right);
  const to = `inset(${gap}px ${right}px ${gap}px ${Math.max(0, rect.left)}px)`;
  const opts = { duration: LAND_MS, easing: EASE, fill: "forwards" as const };
  const sky = cover.querySelector<HTMLElement>(".hrh-sky");
  const page = cover.querySelector<HTMLElement>(".hrh-cover");
  sky?.animate([{ opacity: getComputedStyle(sky).opacity }, { opacity: 0 }], opts);
  page?.animate([{ opacity: getComputedStyle(page).opacity }, { opacity: 1 }], opts);
  cover.style.willChange = "clip-path, transform";
  const move = cover.animate(
    [
      { clipPath: "inset(0px 0px 0px 0px)", transform: "translateY(0px)" },
      { clipPath: to, transform: `translateY(${dy}px)` },
    ],
    opts,
  );
  const settle = () => {
    root().dataset.intro = "done";
    dock(cover, slot, height);
    move.cancel();
    cover.style.willChange = "";
    done();
  };
  move.finished.then(settle, settle);
}

/**
 * Bosh sahifadagi yagona karusel: birinchi kirishda butun ekranda kirish animatsiyasi o'ynaydi, so'ng
 * shu sahna hero'dagi karusel o'rniga tushadi va o'sha joyda aylanib turaveradi. Keyingi kirishlarda
 * sahna darhol shu joyda turadi. WebGL yo'q bo'lsa (`data-ring` yo'q) eski CSS devor qoladi.
 */
export function HomeRingHero() {
  const t = useTranslations("home.ring");
  const isHome = usePathname() === ROUTES.home;
  const coverRef = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const stopDocking = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<"off" | "intro" | "docked">("off");
  const [instant, setInstant] = useState(false);
  const [landing, setLanding] = useState(false);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (!isHome || root().dataset.ring !== "on") return;
    const intro = !root().dataset.intro;
    height.current = window.innerHeight;
    if (intro) {
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* xususiy rejim: har safar o'ynaydi */
      }
      window.scrollTo(0, 0);
      lockScroll();
    }
    root().dataset.ring = "live";
    // sessionStorage/matchMedia faqat brauzerda: hydration'dan keyin bir marta o'qiladi
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstant(!intro);
    setMode(intro ? "intro" : "docked");
    return () => {
      stopDocking.current?.();
      unlockScroll();
      root().dataset.ring = "on";
      setMode("off");
    };
  }, [isHome]);

  useEffect(() => {
    const cover = coverRef.current;
    if (mode !== "docked" || !cover) return;
    stopDocking.current = keepDocked(cover, height, setInView);
    return () => stopDocking.current?.();
  }, [mode]);

  const land = () => {
    const cover = coverRef.current;
    if (!cover) return;
    setLanding(true);
    const started = performance.now();
    const wait = () => {
      const slot = document.querySelector<HTMLElement>(SLOT);
      if (!slot && performance.now() - started < SLOT_WAIT_MS) {
        requestAnimationFrame(wait);
        return;
      }
      const finish = () => {
        unlockScroll();
        setLanding(false);
        setMode("docked");
      };
      if (!slot) {
        root().dataset.intro = "done";
        finish();
        return;
      }
      landInto(cover, slot, height.current, finish);
    };
    wait();
  };

  if (!isHome) return null;

  return (
    <div ref={coverRef} className="intro-cover" aria-hidden>
      {mode !== "off" && (
        <HaloRingHero
          height="100%"
          name="darslik"
          nameSuffix="365"
          cards={HERO_COVERS}
          sky={mode === "intro" ? "/hero/sky.webp" : ""}
          loadingLabel={t("loadingLabel")}
          chrome={false}
          instant={instant}
          paused={landing || !inView}
          onIntroEnd={mode === "intro" ? land : undefined}
        />
      )}
    </div>
  );
}
