"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MapRegion } from "@/lib/book-map/map";
import { cn } from "@/lib/utils/cn";

export const regionAnchor = (id: string) => `region-${id}`;

/** Ekran o'rtasidagi bob (kuzatuvchi bilan). */
function useActiveRegion(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of ids) {
      const node = document.getElementById(regionAnchor(id));
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

/** Keng ekranda (≥1280px) boblar ro'yxati: har bobning progressi, bosilsa o'sha bobga o'tadi. */
export function ChapterRail({
  regions,
  done,
}: {
  regions: readonly MapRegion[];
  done: ReadonlySet<string>;
}) {
  const t = useTranslations("bookMap");
  const chapters = regions.filter((region) => region.title);
  const ids = useMemo(() => regions.filter((r) => r.title).map((r) => r.id), [regions]);
  const active = useActiveRegion(ids);
  if (chapters.length < 2) return null;

  return (
    <div className="pointer-events-none absolute inset-y-0 left-[max(1rem,calc(50%-41rem))] z-20 hidden w-60 pt-72 pb-24 xl:block">
      <nav
        aria-label={t("chapters")}
        className="map-glass pointer-events-auto sticky top-44 max-h-[calc(100dvh-13rem)] overflow-y-auto rounded-3xl p-2"
      >
        <ol className="flex flex-col gap-1">
          {chapters.map((region) => {
            const total = region.topics.length;
            const count = region.topics.filter((topic) => done.has(topic.id)).length;
            const current = active === regionAnchor(region.id);
            return (
              <li key={region.id}>
                <a
                  href={`#${regionAnchor(region.id)}`}
                  aria-current={current ? "location" : undefined}
                  className={cn(
                    "focus-visible:ring-primary-500/60 flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm leading-snug font-bold transition-colors focus-visible:ring-4 focus-visible:outline-none",
                    current ? "bg-[var(--region)] text-[var(--surface)]" : "hover:bg-subtle",
                  )}
                >
                  <span className="line-clamp-2 min-w-0 flex-1 break-words">{region.title}</span>
                  {count === total ? (
                    <Check className="size-4 flex-none" strokeWidth={3} aria-label={t("done")} />
                  ) : (
                    <span className="flex-none text-xs tabular-nums opacity-80">
                      {t("count", { done: count, total })}
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
