"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { boolean } from "yup";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { adminKeys, adminQueries } from "@/lib/admin/queries";
import type { AdminGameTopic } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { freeTopicSchema, type FreeTopicValues } from "@/lib/validation/game-topic";
import { LeaveDialog } from "../edit/LeaveDialog";
import { SaveBar } from "../edit/SaveBar";
import { GradeChips } from "./GradeChips";

const NO_SUBJECT = "none";
const schema = freeTopicSchema.shape({ is_active: boolean().default(true) });
type Values = FreeTopicValues & { is_active: boolean };
const resolver = yupResolver(schema) as unknown as Resolver<Values>;

const toValues = (topic: AdminGameTopic): Values => ({
  title: topic.title,
  grade: topic.grade,
  subject: topic.subject?.slug ?? "",
  is_active: topic.is_active,
});

/**
 * Erkin mavzu sozlamalari: nom, sinf, fan, o'yinlarda ko'rinishi. Saqlanmagan o'zgarish bilan
 * sahifadan chiqishda ogohlantiradi; `SaveBar` — o'zgargan maydonlar soni va Ctrl/⌘+S.
 */
export function FreeTopicSettings({ topic }: { topic: AdminGameTopic }) {
  const t = useTranslations("admin.games");
  const locale = useLocale() as Locale;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const subjects = useQuery(adminQueries.subjects());
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, dirtyFields, isDirty },
  } = useForm<Values>({ resolver, defaultValues: toValues(topic) });
  const grade = useWatch({ control, name: "grade" });
  const guard = useUnsavedChangesGuard(isDirty);

  const save = useMutation({
    mutationFn: (values: Values) =>
      getAdminApi().updateGameTopic(topic.id, {
        title: values.title,
        grade: values.grade,
        subject: values.subject || null,
        is_active: values.is_active,
      }),
    onSuccess: (saved) => {
      reset(toValues(saved));
      queryClient.setQueryData(adminKeys.gameTopic(topic.id), saved);
      void queryClient.invalidateQueries({ queryKey: adminKeys.gameTopicsAll() });
      toast({ variant: "success", title: t("topic.settings.saved") });
    },
  });

  const subjectOptions = [
    { value: NO_SUBJECT, label: t("create.free.noSubject") },
    ...(subjects.data ?? [])
      .filter((subject) => !grade || (subject.grades ?? []).includes(grade))
      .map((subject) => ({ value: subject.slug, label: getLocalized(subject.title, locale) })),
  ];

  return (
    <section
      aria-labelledby="game-topic-settings"
      className="border-border bg-surface flex flex-col gap-4 rounded-xl border p-4"
    >
      <h2 id="game-topic-settings" className="font-semibold">
        {t("topic.settings.title")}
      </h2>
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={handleSubmit((values) => save.mutate(values))}
      >
        <Input
          label={t("create.free.name")}
          error={errors.title ? t(`create.errors.${errors.title.message}`) : undefined}
          {...register("title")}
        />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t("create.free.grade")}</span>
          <Controller
            control={control}
            name="grade"
            render={({ field }) => (
              <GradeChips
                label={t("create.free.grade")}
                value={field.value ?? null}
                onChange={(value) => field.onChange(value ?? undefined)}
                invalid={Boolean(errors.grade)}
              />
            )}
          />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t("create.free.subject")}</span>
          <Controller
            control={control}
            name="subject"
            render={({ field }) => (
              <Select
                aria-label={t("create.free.subject")}
                value={field.value || NO_SUBJECT}
                options={subjectOptions}
                onChange={(value) => field.onChange(value === NO_SUBJECT ? "" : value)}
              />
            )}
          />
        </div>
        <Controller
          control={control}
          name="is_active"
          render={({ field }) => (
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              label={t("topic.settings.visible")}
              description={t("topic.settings.visibleHint")}
            />
          )}
        />
      </form>
      <SaveBar
        count={Object.keys(dirtyFields).length}
        saving={save.isPending}
        onSave={() => void handleSubmit((values) => save.mutate(values))()}
        onReset={() => reset(toValues(topic))}
        error={save.isError ? t("topic.settings.failed") : undefined}
      />
      <LeaveDialog open={guard.pendingHref !== null} onStay={guard.stay} onLeave={guard.leave} />
    </section>
  );
}
