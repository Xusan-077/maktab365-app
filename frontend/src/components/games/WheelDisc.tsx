"use client";

import type { Ref } from "react";
import { useTranslations } from "next-intl";
import { sectorAngle, WHEEL_SPIN_EASE, WHEEL_SPIN_SECONDS, wheelGradient } from "@/lib/games/wheel";
import { cn } from "@/lib/utils/cn";

/** Sektor raqami o'lchami: sektor qancha ko'p bo'lsa, shuncha kichik (24 tagacha sig'adi). */
const labelSize = (count: number) =>
  count <= 8
    ? "text-lg min-[601px]:text-[28px]"
    : count <= 12
      ? "text-base min-[601px]:text-2xl"
      : count <= 16
        ? "text-sm min-[601px]:text-xl"
        : "text-xs min-[601px]:text-base";

/**
 * Charx: har sektor — bitta savol (raqami bilan), `conic-gradient` keskin chegarali; o'ynalgan
 * sektor kulrang va raqami xira. Oq halqa va pinlar, tepada ko'rsatkich, markazda "AYLANTIRISH".
 * Burilish `rotation` — 4 s, sekinlashib to'xtaydi.
 */
export function WheelDisc({
  sectorCount,
  played,
  current,
  rotation,
  spinning,
  canSpin,
  pointerRef,
  onSpin,
}: {
  sectorCount: number;
  played: readonly number[];
  /** Hozir o'ynalayotgan (tushgan) sektor — ajratib ko'rsatiladi. */
  current: number | null;
  rotation: number;
  spinning: boolean;
  canSpin: boolean;
  pointerRef: Ref<HTMLDivElement>;
  onSpin: () => void;
}) {
  const t = useTranslations("games.play.wheel");
  const count = Math.max(1, sectorCount);
  const size = sectorAngle(count);
  const sectors = Array.from({ length: count }, (_, index) => index);

  return (
    <div
      className="relative mt-10 aspect-square w-[min(520px,100%)]"
      data-testid="wheel"
      data-rotation={rotation}
      data-sectors={count}
    >
      <div
        ref={pointerRef}
        aria-hidden
        className="border-t-game-boot absolute -top-10 left-1/2 z-[3] h-0 w-0 -translate-x-1/2 border-x-[22px] border-t-[46px] border-x-transparent drop-shadow-[0_3px_0_rgb(255_255_255/0.9)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 rounded-full border-[12px] border-white shadow-[0_0_0_2px_var(--color-border),0_8px_0_var(--color-border)]"
      />
      <div
        aria-hidden
        className="game-wheel-disc absolute inset-3 overflow-hidden rounded-full"
        style={{
          background: wheelGradient(count, played),
          transform: `rotate(${rotation}deg)`,
          transition: spinning
            ? `transform ${WHEEL_SPIN_SECONDS}s cubic-bezier(${WHEEL_SPIN_EASE.join(",")})`
            : undefined,
        }}
      >
        {sectors.map((index) => {
          const done = played.includes(index);
          return (
            <div
              key={index}
              className="absolute inset-0"
              style={{ transform: `rotate(${index * size + size / 2}deg)` }}
            >
              <span
                data-testid="wheel-sector-label"
                data-played={done || undefined}
                className={cn(
                  "absolute top-[11%] left-1/2 -translate-x-1/2 -translate-y-1/2 font-extrabold tabular-nums",
                  labelSize(count),
                  done
                    ? "text-slate-500 line-through decoration-2"
                    : "text-white [text-shadow:0_2px_0_rgb(0_0_0/0.2)]",
                  current === index && "scale-125",
                )}
              >
                {index + 1}
              </span>
            </div>
          );
        })}
        {count > 1 &&
          sectors.map((index) => (
            <div
              key={index}
              className="absolute inset-0"
              style={{ transform: `rotate(${index * size}deg)` }}
            >
              <span className="absolute top-0 left-1/2 h-1/2 w-0.5 -translate-x-1/2 bg-white/70" />
            </div>
          ))}
      </div>
      <button
        type="button"
        onClick={onSpin}
        disabled={!canSpin}
        aria-label={t("spinLabel")}
        data-testid="wheel-spin"
        className={cn(
          "absolute top-1/2 left-1/2 z-[2] -mt-[52px] -ml-[52px] size-[104px] rounded-full border-8 border-white bg-[var(--game)] text-xs font-extrabold text-white uppercase shadow-[0_6px_0_var(--game-deep)] min-[601px]:-mt-[60px] min-[601px]:-ml-[60px] min-[601px]:size-[120px] min-[601px]:text-sm",
          "focus-visible:ring-game-gold focus-visible:ring-4 focus-visible:outline-none",
          canSpin ? "game-anim-pulse-ring" : "cursor-default opacity-75",
        )}
      >
        {t("spin")}
      </button>
    </div>
  );
}
