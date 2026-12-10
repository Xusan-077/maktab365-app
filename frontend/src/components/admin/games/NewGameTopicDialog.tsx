"use client";

import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Loader2, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getAdminApi } from "@/lib/admin/api";
import { adminKeys, adminQueries } from "@/lib/admin/queries";
import { adminGameTopicPath } from "@/lib/admin/routes";
import type { GameTopicCreateInput } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import { freeTopicSchema, type FreeTopicValues } from "@/lib/validation/game-topic";
import { ChapterPicker, gameTopicMarks } from "./ChapterPicker";
import { GradeChips } from "./GradeChips";

type Step = "choose" | "textbook" | "free";
const NO_SUBJECT = "none";
const resolver = yupResolver(freeTopicSchema) as unknown as Resolver<FreeTopicValues>;

function KindCard({
  icon: Icon,
  title,
  hint,
  tone,
  onClick,
}: {
  icon: typeof BookOpen;
  title: string;
  hint: string;
  tone: "primary" | "accent";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group border-border hover:border-primary-600/50 hover:bg-subtle focus-visible:ring-ring flex items-start gap-4 rounded-xl border p-4 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <span
        aria-hidden
        className={
          tone === "primary"
            ? "bg-primary-soft text-primary-soft-foreground flex size-11 shrink-0 items-center justify-center rounded-xl"
            : "bg-accent-soft text-accent-soft-foreground flex size-11 shrink-0 items-center justify-center rounded-xl"
        }
      >
        <Icon className="size-5" />
      </span>
      <span className="flex flex-col gap-1">
        <span className="font-semibold">{title}</span>
        <span className="text-muted text-sm leading-relaxed">{hint}</span>
      </span>
    </button>
  );
}

function FreeTopicForm({
  pending,
  onSubmit,
}: {
  pending: boolean;
  onSubmit: (values: FreeTopicValues) => void;
}) {
  const t = useTranslations("admin.games.create");
  const locale = useLocale() as Locale;
  const subjects = useQuery(adminQueries.subjects());
  const {
    register,
    control,
    handleSubmit,

    formState: { errors },
  } = useForm<FreeTopicValues>({
    resolver,
    defaultValues: { title: "", grade: undefined, subject: "" },
  });
  const grade = useWatch({ control, name: "grade" });
  const subjectOptions = [
    { value: NO_SUBJECT, label: t("free.noSubject") },
    ...(subjects.data ?? [])
      .filter((subject) => !grade || (subject.grades ?? []).includes(grade))
      .map((subject) => ({ value: subject.slug, label: getLocalized(subject.title, locale) })),
  ];

  return (
    <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit(onSubmit)}>
      <Input
        label={t("free.name")}
        placeholder={t("free.namePlaceholder")}
        autoFocus
        error={errors.title ? t(`errors.${errors.title.message}`) : undefined}
        {...register("title")}
      />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("free.grade")}</span>
        <Controller
          control={control}
          name="grade"
          render={({ field }) => (
            <GradeChips
              label={t("free.grade")}
              value={field.value ?? null}
              onChange={(value) => field.onChange(value ?? undefined)}
              invalid={Boolean(errors.grade)}
            />
          )}
        />
        {errors.grade && (
          <p className="text-danger text-sm" role="alert">
            {t(`errors.${errors.grade.message}`)}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("free.subject")}</span>
        <Controller
          control={control}
          name="subject"
          render={({ field }) => (
            <Select
              aria-label={t("free.subject")}
              value={field.value || NO_SUBJECT}
              options={subjectOptions}
              onChange={(value) => field.onChange(value === NO_SUBJECT ? "" : value)}
            />
          )}
        />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {pending ? t("creating") : t("submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Yangi o'yin mavzusi: avval tur (darslik mavzusi yoki erkin), keyin tanlov/forma.
 * Yaratilgach mavzu sahifasiga o'tadi; «Orqaga» u yerdan `returnTo` ga qaytaradi.
 */
export function NewGameTopicDialog({
  open,
  onOpenChange,
  returnTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnTo: string;
}) {
  const t = useTranslations("admin.games.create");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>("choose");
  const create = useMutation({
    mutationFn: (input: GameTopicCreateInput) => getAdminApi().createGameTopic(input),
    onSuccess: (topic) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.gameTopicsAll() });
      router.push(adminGameTopicPath(topic.id, returnTo));
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={step === "choose" ? t("title") : t(`${step}.title`)}
      description={step === "choose" ? t("description") : t(`${step}.hint`)}
      className="max-w-xl"
    >
      <div className="flex flex-col gap-5">
        {step === "choose" ? (
          <div className="grid gap-3">
            <KindCard
              icon={BookOpen}
              tone="primary"
              title={t("textbook.title")}
              hint={t("textbook.hint")}
              onClick={() => setStep("textbook")}
            />
            <KindCard
              icon={Sparkles}
              tone="accent"
              title={t("free.title")}
              hint={t("free.hint")}
              onClick={() => setStep("free")}
            />
          </div>
        ) : (
          <>
            <div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  create.reset();
                  setStep("choose");
                }}
              >
                <ArrowLeft className="size-4" aria-hidden />
                {t("back")}
              </Button>
            </div>
            {step === "free" ? (
              <FreeTopicForm
                pending={create.isPending}
                onSubmit={(values) =>
                  create.mutate({
                    title: values.title,
                    grade: values.grade,
                    ...(values.subject ? { subject: values.subject } : {}),
                  })
                }
              />
            ) : (
              <ChapterPicker
                pending={create.isPending}
                marks={gameTopicMarks}
                markLabel={(count) => t("textbook.exists", { count })}
                onPick={(chapter) => create.mutate({ chapter_id: chapter.id })}
              />
            )}
          </>
        )}
        {create.isError && (
          <p role="alert" className="text-danger text-sm">
            {t("errors.failed")}
          </p>
        )}
      </div>
    </Dialog>
  );
}
