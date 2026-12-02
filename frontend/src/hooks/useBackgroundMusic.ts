"use client";

import { useEffect, useRef } from "react";
import { useSound } from "./useSound";

const MUSIC_VOLUME = 0.25;

/**
 * O'yin fon musiqasi: `active` va ovoz yoqilgan bo'lsa `src` aylanib (loop) chaladi; pauza,
 * o'yin oxiri yoki ovoz o'chirilganda to'xtaydi. Brauzer avtoijroni bloklasa — keyingi bosishda.
 */
export function useBackgroundMusic(src: string, active: boolean) {
  const { muted } = useSound();
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const element = new Audio(src);
    element.loop = true;
    element.volume = MUSIC_VOLUME;
    element.preload = "auto";
    audio.current = element;
    return () => {
      element.pause();
      element.removeAttribute("src");
      element.load();
      audio.current = null;
    };
  }, [src]);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    if (!active || muted) {
      element.pause();
      return;
    }
    const start = () => void Promise.resolve(element.play()).catch(() => undefined);
    Promise.resolve()
      .then(() => element.play())
      .catch(() => window.addEventListener("pointerdown", start, { once: true }));
    return () => window.removeEventListener("pointerdown", start);
  }, [active, muted]);
}
