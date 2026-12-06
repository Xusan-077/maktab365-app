"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { DeckAddView } from "./DeckAddView";

export function DeckAddPage() {
  const t = useTranslations("templateDecks.admin.add");
  return (
    <>
      <PageHeader title={t("title")} description={t("lead")} />
      <DeckAddView />
    </>
  );
}
