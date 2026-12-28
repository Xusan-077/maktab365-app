"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SunSnow } from "lucide-react";
import { useTranslations } from "next-intl";
import { SeasonArt } from "@/components/season/SeasonArt";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/hooks/useToast";
import { SiteSettingsApi, siteSettingsQuery } from "@/lib/season/api";
import {
  SEASON_CHOICES,
  seasonAt,
  type SeasonChoice,
  type SiteSettings,
  type SiteSettingsPatch,
} from "@/lib/season/season";
import { cn } from "@/lib/utils/cn";
import { QueryError } from "../QueryError";
import { useAdminErrorText } from "../useAdminErrorText";
import { SeasonPreview } from "./SeasonPreview";

function SeasonOption({
  value,
  checked,
  onSelect,
}: {
  value: SeasonChoice;
  checked: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("admin.season");
  return (
    <label
      className={cn(
        "bg-surface has-focus-visible:ring-ring/40 flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 transition-colors has-focus-visible:ring-4",
        checked ? "border-primary-600" : "border-border hover:border-input-border",
      )}
    >
      {value === "auto" ? (
        <span className="bg-subtle text-muted flex h-24 items-center justify-center">
          <SunSnow className="size-9" aria-hidden />
        </span>
      ) : (
        <span data-season-preview={value} className="bg-hero-bg block h-24">
          <SeasonArt season={value} className="size-full" />
        </span>
      )}
      <span className="flex items-start gap-3 p-4">
        <input
          type="radio"
          name="season"
          value={value}
          checked={checked}
          onChange={onSelect}
          className="accent-primary-600 mt-0.5 size-4 shrink-0"
        />
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">{t(`choices.${value}`)}</span>
          <span className="text-muted text-xs">
            {value === "auto"
              ? t("autoNow", { season: t(`choices.${seasonAt(new Date())}`) })
              : t(`months.${value}`)}
          </span>
        </span>
      </span>
    </label>
  );
}

function SeasonForm({ saved }: { saved: SiteSettings }) {
  const t = useTranslations("admin.season");
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<SiteSettingsPatch>({});
  const season = draft.season ?? saved.season;
  const effects = draft.effects_enabled ?? saved.effects_enabled;
  const dirty = season !== saved.season || effects !== saved.effects_enabled;
  const shown = season === "auto" ? seasonAt(new Date()) : season;

  const save = useMutation({
    mutationFn: () => new SiteSettingsApi().update({ season, effects_enabled: effects }),
    onSuccess: (next) => {
      queryClient.setQueryData(siteSettingsQuery().queryKey, next);
      setDraft({});
      toast({ variant: "success", title: t("saved") });
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <fieldset disabled={save.isPending}>
        <legend className="mb-3 text-base font-semibold">{t("choose")}</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {SEASON_CHOICES.map((value) => (
            <SeasonOption
              key={value}
              value={value}
              checked={season === value}
              onSelect={() => setDraft((current) => ({ ...current, season: value }))}
            />
          ))}
        </div>
      </fieldset>
      <Card>
        <Switch
          checked={effects}
          onCheckedChange={(value) =>
            setDraft((current) => ({ ...current, effects_enabled: value }))
          }
          disabled={save.isPending}
          label={t("effects")}
          description={t("effectsHint")}
          testId="season-effects-toggle"
        />
      </Card>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={save.isPending} disabled={!dirty}>
          {t("save")}
        </Button>
        <p className="text-muted text-sm">{dirty ? t("unsaved") : t("delay")}</p>
      </div>
      <section aria-labelledby="season-preview-title" className="flex flex-col gap-3">
        <h2 id="season-preview-title" className="text-base font-semibold">
          {t("previewTitle", { season: t(`choices.${shown}`) })}
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <SeasonPreview season={shown} theme="light" effects={effects} />
          <SeasonPreview season={shown} theme="dark" effects={effects} />
        </div>
      </section>
    </form>
  );
}

/** «Dizayn mavsumi»: ochiq sayt mavsumi va effektlari (faqat asosiy admin; backend ham tekshiradi). */
export function SeasonView() {
  const t = useTranslations("admin.season");
  const settings = useQuery(siteSettingsQuery());
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("title")} description={t("description")} />
      {settings.data ? (
        <SeasonForm saved={settings.data} />
      ) : settings.isError ? (
        <QueryError error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <Skeleton className="h-96" />
      )}
    </div>
  );
}
