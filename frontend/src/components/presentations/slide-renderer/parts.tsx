"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import type { ResolvedKind } from "@/lib/presentations/slide-renderer/theme";
import { cn } from "@/lib/utils/cn";
import { FitText } from "./FitText";
import { fontStack } from "./fonts";

/**
 * Slayd bloklari (1920 × 1080 sahna, px). O'lchamlar backend `deck/typography.py` va
 * `kinds/_parts.py` dan (20 × 11.25" slayd: 1pt = 4/3 px): sarlavha 54pt = 72px, karta sarlavhasi va
 * matn 30pt = 40px, titul 72pt = 96px. Joylashuv faqat flex/grid.
 */
export const SIZE = {
  coverTitle: 96,
  coverTitleMin: 48,
  coverSubtitle: 43,
  slideTitle: 72,
  body: 40,
  /** Karta / ustun sarlavhasi (32pt). */
  cardTitle: 43,
  /** Bitta asosiy fikr, savol (40pt). */
  large: 53,
  /** Statistika qiymati (80pt). */
  number: 107,
  date: 53,
  dateMin: 37,
  badge: 76,
  badgeText: 36,
  edge: 10,
  radius: 22,
  pad: 30,
  gap: 27,
} as const;

export const KindContext = createContext<ResolvedKind | null>(null);

/** Yuklangan rasm yo'li (`asset_id`) → manzil (`SlideRenderer imageUrl`); berilmasa `null`. */
export type ImageUrlResolver = (assetId: string) => string | null;
export const ImageUrlContext = createContext<ImageUrlResolver | null>(null);

export function useKind(): ResolvedKind {
  const kind = useContext(KindContext);
  if (!kind) throw new Error("useKind: SlideRenderer ichida emas");
  return kind;
}

export function useFonts() {
  const kind = useKind();
  return { heading: fontStack(kind.headingFont), body: fontStack(kind.bodyFont) };
}

/** Slayd sarlavhasi (hududning 17% i, pastga tekis) va accent chiziq; qolgan joy — `children`. */
export function SlideHeading({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useKind();
  const fonts = useFonts();
  return (
    <div className="flex size-full flex-col">
      <div className="flex basis-[17%] flex-col">
        <FitText
          text={title}
          max={SIZE.slideTitle}
          anchor="bottom"
          className="flex-1"
          lineHeight={1.25}
          font={fonts.heading}
          style={{ fontFamily: fonts.heading, color: colors.heading, fontWeight: 700 }}
          data-testid="slide-heading"
        />
      </div>
      <div
        className="mt-[20px] w-[min(173px,25%)] shrink-0 rounded-full"
        style={{ height: SIZE.edge, background: colors.accent }}
      />
      <div className="mt-[38px] flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

/**
 * Blok (karta o'rnida): fonsiz, soyasiz va chegarasiz — matnning o'zi slayd foni ustida; faqat
 * ingichka accent chiziq (tepada yoki chapda) bloklarni ajratadi.
 */
export function Card({
  edge = "top",
  color,
  className,
  style,
  children,
}: {
  edge?: "top" | "left";
  /** Chiziq rangi (standart — accent). */
  color?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const kind = useKind();
  return (
    <div
      className={cn("relative flex min-h-0 min-w-0 overflow-hidden", className)}
      style={{
        color: kind.colors.text,
        ...style,
      }}
      data-testid="slide-card"
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute rounded-full",
          edge === "top" ? "inset-x-0 top-0" : "inset-y-0 left-0",
        )}
        style={{
          background: color ?? kind.colors.accent,
          [edge === "top" ? "height" : "width"]: SIZE.edge * 0.6,
        }}
      />
      {children}
    </div>
  );
}

/** Juftlikdagi tomon: `a` — accent, `b` — ikkinchi accent. */
export type Tone = "a" | "b";

export function toneColors(colors: ResolvedKind["colors"], tone: Tone) {
  return tone === "a"
    ? { fill: colors.accent, on: colors.onAccent, text: colors.accentText }
    : { fill: colors.accent2, on: colors.onAccent2, text: colors.accent2Text };
}

/** Raqam doirasi (accent fonda). */
export function Badge({
  label,
  size = SIZE.badge,
  tone = "a",
  fontSize = SIZE.badgeText,
}: {
  label: string;
  size?: number;
  tone?: Tone;
  fontSize?: number;
}) {
  const { colors } = useKind();
  const { fill, on } = toneColors(colors, tone);
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-bold"
      style={{
        width: size,
        height: size,
        background: fill,
        color: on,
        fontSize,
      }}
    >
      {label}
    </div>
  );
}
