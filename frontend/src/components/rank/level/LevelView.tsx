"use client";

import { useId } from "react";
import { useSearchParams } from "next/navigation";
import { Calculator, Medal, Route, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { AnimatePresence, EASE_OUT, m } from "@/components/ui/motion";
import { Skeleton } from "@/components/ui/Skeleton";
import { useXp } from "@/hooks/useXp";
import { useRouter } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";
import { BadgesTab } from "./BadgesTab";
import { LevelsTab } from "./LevelsTab";
import { LevelTabBar, type LevelTabItem } from "./LevelTabBar";
import { tabFromSlug, tabSlug, type LevelTab } from "./level-tabs";
import { OverviewTab } from "./OverviewTab";
import { RulesTab } from "./RulesTab";

const ICONS = { overview: Sparkles, levels: Route, badges: Medal, rules: Calculator } as const;

/** «Daraja tizimi»: to'rtta interaktiv tab, tanlangan tab URL'da (`?bolim=`). */
export function LevelView() {
  const t = useTranslations("level");
  const router = useRouter();
  const search = useSearchParams();
  const idBase = useId();
  const tab = tabFromSlug(search.get("bolim"));
  const { data: xp, isPending, isError, refetch } = useXp();

  const select = (next: LevelTab) => {
    const query = new URLSearchParams(search.toString());
    if (next === "overview") query.delete("bolim");
    else query.set("bolim", tabSlug(next));
    router.replace(query.size ? `${ROUTES.cabinetLevel}?${query}` : ROUTES.cabinetLevel, {
      scroll: false,
    });
  };

  const items: LevelTabItem<LevelTab>[] = (["overview", "levels", "badges", "rules"] as const).map((id) => ({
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
        onChange={select}
        label={t("tabsLabel")}
        idBase={idBase}
      />
      <div
        role="tabpanel"
        id={`${idBase}-panel`}
        aria-labelledby={`${idBase}-tab-${tab}`}
        tabIndex={0}
        className="focus-visible:outline-none"
        data-testid="level-panel"
      >
        {isPending ? (
          <Skeleton className="h-96 w-full rounded-3xl" />
        ) : isError || xp === undefined ? (
          <EmptyState
            icon={Medal}
            action={<Button onClick={() => void refetch()}>{t("retry")}</Button>}
          >
            {t("loadError")}
          </EmptyState>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={tab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              {tab === "overview" && <OverviewTab xp={xp} onShowLevels={() => select("levels")} />}
              {tab === "levels" && <LevelsTab xp={xp} />}
              {tab === "badges" && <BadgesTab xp={xp} />}
              {tab === "rules" && <RulesTab xp={xp} />}
            </m.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
