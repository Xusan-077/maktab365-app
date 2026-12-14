"use client";

import { BarChart3, LayoutTemplate, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  deckAdminSection,
  deckSectionQuery,
  parseDeckListParams,
  serializeDeckListParams,
  type DeckAdminSection,
} from "@/lib/admin/deck-list";
import { SectionTabs } from "@/components/admin/SectionTabs";
import { usePathname, useRouter } from "@/lib/i18n/navigation";
import { DecksDashboard } from "./DecksDashboard";
import { DecksPage } from "./DecksPage";
import { TemplatesView } from "./TemplatesView";

const SECTIONS = [
  { id: "list", icon: Presentation },
  { id: "templates", icon: LayoutTemplate },
  { id: "analytics", icon: BarChart3 },
] as const satisfies readonly { id: DeckAdminSection; icon: unknown }[];

/** Bo'limlar tablari (O'yinlar sahifasidagi bilan bir xil ko'rinish). */
function SectionNav({ current }: { current: DeckAdminSection }) {
  const t = useTranslations("templateDecks.admin.tabs");
  return (
    <SectionTabs
      label={t("label")}
      current={current}
      testIdPrefix="decks-tab"
      tabs={SECTIONS.map(({ id, icon }) => ({
        id,
        icon,
        label: t(id),
        query: deckSectionQuery(id),
      }))}
    />
  );
}

/**
 * `/admin/presentations`: «Taqdimotlar» (standart; filtrlar URL'da), «Shablonlar»
 * (`?bolim=shablonlar` — PPTX shablonlar va AI prompt) va «Analitika» (`?bolim=analitika`).
 */
export function DecksAdminView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const section = deckAdminSection(searchParams);
  const nav = <SectionNav current={section} />;
  if (section === "templates") return <TemplatesView nav={nav} />;
  if (section === "analytics") return <DecksDashboard nav={nav} />;
  return (
    <DecksPage
      nav={nav}
      params={parseDeckListParams(searchParams)}
      onParamsChange={(next) =>
        router.replace(`${pathname}${serializeDeckListParams(next)}`, { scroll: false })
      }
    />
  );
}
