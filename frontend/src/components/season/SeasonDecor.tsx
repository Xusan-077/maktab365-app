"use client";

import type { ComponentType } from "react";
import type { Season } from "@/lib/season/season";
import { AUTUMN_DECOR } from "./decor/autumn";
import { SPRING_DECOR } from "./decor/spring";
import { SUMMER_DECOR } from "./decor/summer";
import { WINTER_DECOR } from "./decor/winter";
import type { DecorKind, DecorProps } from "./decor/types";
import { useSeasonDecor, type SeasonDecorState } from "./SeasonProvider";

const DECOR: Record<Season, Record<DecorKind, ComponentType<DecorProps>>> = {
  winter: WINTER_DECOR,
  spring: SPRING_DECOR,
  summer: SUMMER_DECOR,
  autumn: AUTUMN_DECOR,
};

const STATE_KINDS: DecorKind[] = ["empty", "loading"];

function allowed(kind: DecorKind, zone: SeasonDecorState["zone"]): boolean {
  if (kind === "logo" || kind === "footer" || kind === "notFound") return true;
  return zone === "full" || (zone === "states" && STATE_KINDS.includes(kind));
}

/** Shu joyda mavsum bezagi bormi (masalan, spinner o'rniga qor parchasi). */
export function useHasSeasonDecor(kind: DecorKind): boolean {
  const state = useSeasonDecor();
  return Boolean(state && allowed(kind, state.zone));
}

/**
 * Yagona mavsum bezagi. `relative` konteyner ichiga qo'yiladi; joyini `kind` belgilaydi, matn va
 * bosishga xalaqit bermaydi. Mavsum, bayram va hudud `SeasonProvider` dan. Tugmalar bezagi — CSS'da
 * (`.season-button`, `seasons.css`).
 */
export function SeasonDecor({ kind, className }: { kind: DecorKind; className?: string }) {
  const state = useSeasonDecor();
  if (!state || !allowed(kind, state.zone)) return null;
  const Decor = DECOR[state.season][kind];
  return <Decor holiday={state.holiday} className={className} />;
}
