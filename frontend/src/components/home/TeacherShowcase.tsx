"use client";

import { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Gamepad2, Link2, MonitorUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** Saytning o'z ekranlaridan olingan suratlar (`public/home/`). */
const SCREENS = [
  { key: "games", icon: Gamepad2, src: "/home/teacher-games.webp" },
  { key: "upload", icon: MonitorUp, src: "/home/teacher-slides.webp" },
  { key: "catalog", icon: Link2, src: "/home/teacher-book.webp" },
] as const;

/**
 * Ustoz imkoniyatlari ko'rinishda: tablar o'zi almashadi (chiziq to'lganda; kursor yoki fokus ustida
 * to'xtaydi, tab bosilsa — butunlay), ekran scroll bilan tekislanadi (`.scroll-tilt`).
 * `prefers-reduced-motion` da hech narsa o'zi qimirlamaydi.
 */
export function TeacherShowcase() {
  const t = useTranslations("home.teacher");
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  return (
    <div className="group/show flex w-full flex-col gap-8">
      <div role="group" aria-label={t("tabsLabel")} className="grid grid-cols-3 gap-2 sm:gap-3">
        {SCREENS.map(({ key, icon: Icon }, index) => {
          const current = index === active;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={current}
              onClick={() => {
                setActive(index);
                setAuto(false);
              }}
              className={cn(
                "focus-visible:ring-ring/40 relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border p-3 text-center transition-colors focus-visible:ring-4 focus-visible:outline-none sm:items-start sm:p-5 sm:text-left",
                current
                  ? "border-border bg-surface shadow-cover"
                  : "hover:bg-subtle border-transparent",
              )}
            >
              <span className="flex flex-col items-center gap-2 text-sm font-semibold sm:flex-row sm:gap-3 sm:text-base">
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    current ? "bg-primary-600 text-white" : "bg-subtle text-muted",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                {t(`tabs.${key}`)}
              </span>
              <span className="text-muted hidden text-sm leading-relaxed sm:block">
                {t(`points.${key}`)}
              </span>
              {current && auto && (
                <span
                  aria-hidden
                  onAnimationEnd={() => setActive((index + 1) % SCREENS.length)}
                  className="tab-timer bg-primary-600 absolute inset-x-0 bottom-0 h-1 origin-left group-focus-within/show:[animation-play-state:paused] group-hover/show:[animation-play-state:paused]"
                />
              )}
            </button>
          );
        })}
      </div>
      <p className="text-muted -mt-4 min-h-12 text-center text-sm sm:hidden">
        {t(`points.${SCREENS[active]!.key}`)}
      </p>
      <div className="[perspective:1400px]">
        <div className="scroll-tilt bg-ds-stage shadow-cover rounded-[1.25rem] p-2 sm:rounded-[2rem] sm:p-3">
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl sm:rounded-3xl">
            {SCREENS.map(({ key, src }, index) => (
              <Image
                key={key}
                src={src}
                alt={index === active ? t(`screens.${key}`) : ""}
                aria-hidden={index !== active}
                fill
                sizes="(min-width: 1024px) 960px, 100vw"
                className={cn(
                  "object-contain transition-opacity duration-500",
                  index === active ? "opacity-100" : "opacity-0",
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
