"use client";

import { useEffect } from "react";
import { useSound } from "@/hooks/useSound";

/** Soniya → "m:ss" (yuqoriga yaxlitlanadi: 0:30 dan boshlanadi). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
}

/** Oxirgi `below` soniyada har soniyada `beep`. */
export function useCountdownBeep(seconds: number, below: number, active: boolean) {
  const { play } = useSound();
  const whole = Math.ceil(seconds);
  useEffect(() => {
    if (active && whole > 0 && whole <= below) play("beep");
  }, [active, whole, below, play]);
}
