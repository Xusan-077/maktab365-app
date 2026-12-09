"use client";

import { useState } from "react";
import { Bookmark, History, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { KIND_ICON, MySupportList } from "@/components/support/MySupportList";
import { SupportForm } from "@/components/support/SupportForm";
import { SUPPORT_KINDS, type SupportKind } from "@/types/support";
import {
  SettingsDialog,
  SettingsGroup,
  SettingsInfoRow,
  SettingsRow,
} from "./settings/SettingsList";

/**
 * Panel ichidagi «Yordam»: nima haqida yozish (har tur — modalda forma), tezkor maslahatlar va
 * «Mening xabarlarim». Sozlamalar sahifasi bilan bir xil ro'yxat uslubi.
 */
export function HelpView() {
  const t = useTranslations("panel.helpPage");
  const ts = useTranslations("support");
  const [kind, setKind] = useState<SupportKind | null>(null);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("title")} description={t("lead")} />

      <SettingsGroup label={t("formTitle")}>
        {SUPPORT_KINDS.map((value) => (
          <SettingsRow
            key={value}
            icon={KIND_ICON[value]}
            tone={value === "bug" || value === "content_error" ? "amber" : "blue"}
            label={ts(`kinds.${value}`)}
            hint={t(`kindHints.${value}`)}
            onClick={() => setKind(value)}
            testId={`help-kind-${value}`}
          />
        ))}
      </SettingsGroup>

      <SettingsGroup label={t("tipsTitle")}>
        <SettingsInfoRow
          icon={Search}
          tone="purple"
          title={t("tipTitles.search")}
          text={t("tips.search")}
        />
        <SettingsInfoRow
          icon={Bookmark}
          tone="green"
          title={t("tipTitles.bookmarks")}
          text={t("tips.bookmarks")}
        />
        <SettingsInfoRow
          icon={History}
          tone="teal"
          title={t("tipTitles.progress")}
          text={t("tips.progress")}
        />
      </SettingsGroup>

      <section aria-labelledby="help-mine" className="flex flex-col gap-2">
        <h2
          id="help-mine"
          className="text-muted px-4 text-xs font-semibold tracking-wide uppercase"
        >
          {ts("mine.title")}
        </h2>
        <MySupportList />
      </section>

      <SettingsDialog
        open={kind !== null}
        onOpenChange={(open) => !open && setKind(null)}
        title={kind ? ts(`kinds.${kind}`) : ""}
        description={kind ? t(`kindHints.${kind}`) : undefined}
      >
        {kind && (
          <SupportForm
            idPrefix="panel-support"
            defaultKind={kind}
            hideKindPicker
            onDone={() => setKind(null)}
            doneLabel={t("done")}
          />
        )}
      </SettingsDialog>
    </div>
  );
}
