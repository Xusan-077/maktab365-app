"use client";

import { useId } from "react";
import { useSearchParams } from "next/navigation";
import { Globe2, School, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { LevelTabBar, type LevelTabItem } from "@/components/rank/level/LevelTabBar";
import { AnimatePresence, EASE_OUT, m } from "@/components/ui/motion";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useRouter } from "@/lib/i18n/navigation";
import type { LeadersScope, RatingPeriod } from "@/lib/rating/api";
import {
  ratingQuery,
  ratingState,
  TAB_SCOPES,
  type RatingState,
  type RatingTab,
} from "@/lib/rating/tabs";
import { LeadersBoard } from "./LeadersBoard";
import { RatingContest } from "./RatingContest";

const ICONS = { global: Globe2, school: School, contest: Swords } as const;

/** Reyting: «Global» (O'zbekiston, viloyat, tuman), «Maktabim» (maktab, sinf), «Bellashuv». Holat URL'da. */
export function RatingView({ base }: { base: string }) {
  const t = useTranslations("rating");
  const router = useRouter();
  const search = useSearchParams();
  const idBase = useId();
  const current = new URLSearchParams(search.toString());
  const { tab, scope } = ratingState(current);
  const period: RatingPeriod = current.get("davr") === "all" ? "all" : "month";

  const go = (query: URLSearchParams) =>
    router.replace(query.size ? `${base}?${query}` : base, { scroll: false });
  const select = (next: RatingState) => go(ratingQuery(current, next));
  const changePeriod = (next: RatingPeriod) => {
    const query = new URLSearchParams(current);
    if (next === "all") query.set("davr", "all");
    else query.delete("davr");
    query.delete("sahifa");
    go(query);
  };

  const items: LevelTabItem<RatingTab>[] = (["global", "school", "contest"] as const).map((id) => ({
    id,
    label: t(`tabs.${id}`),
    icon: ICONS[id],
  }));

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={t("lead")} />
      <LevelTabBar
        items={items}
        value={tab}
        onChange={(next) =>
          select({ tab: next, scope: next === "contest" ? null : TAB_SCOPES[next][0] })
        }
        label={t("tabsLabel")}
        idBase={idBase}
        testIdPrefix="rating-tab"
      />
      <SegmentedControl
        legend={t("period")}
        hideLegend
        value={period}
        onChange={changePeriod}
        options={[
          { value: "month", label: t("month") },
          { value: "all", label: t("all") },
        ]}
        className="max-w-xs"
      />
      <div
        role="tabpanel"
        id={`${idBase}-panel`}
        aria-labelledby={`${idBase}-tab-${tab}`}
        className="focus-visible:outline-none"
        data-testid="rating-panel"
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={tab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            {tab === "contest" || !scope ? (
              <RatingContest base={base} />
            ) : (
              <LeadersBoard
                scopes={TAB_SCOPES[tab]}
                scope={scope}
                period={period}
                onScope={(next: LeadersScope) => select({ tab, scope: next })}
              />
            )}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
