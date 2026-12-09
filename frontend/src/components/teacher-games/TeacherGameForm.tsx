"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Plus } from "lucide-react";
import { FormProvider, useFieldArray, useForm, type Resolver } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useTeacherGameDraft } from "@/hooks/useTeacherGameDraft";
import { useSaveTeacherGame } from "@/hooks/useTeacherGameMutations";
import { useToast } from "@/hooks/useToast";
import { ApiError } from "@/lib/api/types";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { blankQuestion, formValuesToInput } from "@/lib/teacher-games/form";
import { TEACHER_GAME_LIMITS } from "@/lib/teacher-games/types";
import { teacherGamePaths } from "@/lib/utils/routes";
import { teacherGameFormSchema, type TeacherGameFormValues } from "@/lib/validation/teacher-game";
import { TeacherGameQuestionEditor } from "./TeacherGameQuestionEditor";

interface Props {
  initial: TeacherGameFormValues;
  /** Berilsa — tahrirlash, aks holda yangi o'yin. */
  gameId?: string;
}

/** O'yin yaratish/tahrirlash formasi (RHF + Yup): avval tur, so'ng shu o'yinning savollari. */
export function TeacherGameForm({ initial, gameId }: Props) {
  const t = useTranslations("teacherGames.form");
  const router = useRouter();
  const { toast } = useToast();
  const save = useSaveTeacherGame(gameId);

  const form = useForm<TeacherGameFormValues>({
    resolver: yupResolver(teacherGameFormSchema) as unknown as Resolver<TeacherGameFormValues>,
    defaultValues: initial,
  });
  const { control, register, handleSubmit, formState } = form;
  const draft = useTeacherGameDraft(form, initial, gameId);
  const questions = useFieldArray({ control, name: "questions" });

  const errorText = (key: string | undefined) =>
    key
      ? t(`errors.${key}`, {
          min: TEACHER_GAME_LIMITS.questionsMin,
          max: TEACHER_GAME_LIMITS.questionsMax,
          count: TEACHER_GAME_LIMITS.options,
        })
      : undefined;

  const onSubmit = handleSubmit((values) => {
    save.mutate(formValuesToInput(values), {
      onSuccess: () => {
        draft.clear();
        toast({ variant: "success", title: t(gameId ? "saved" : "created") });
        router.push(teacherGamePaths.list());
      },
      onError: (error) => {
        const details = error instanceof ApiError ? JSON.stringify(error.details ?? "") : "";
        toast({
          variant: "error",
          title: t("saveFailed"),
          description: details.includes("games_limit") ? t("errors.games_limit") : undefined,
        });
      },
    });
  });

  const questionsError =
    formState.errors.questions?.root?.message ?? formState.errors.questions?.message;

  return (
    <FormProvider {...form}>
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-6"
        data-testid="teacher-game-form"
      >
        {draft.restored && (
          <div
            role="status"
            data-testid="draft-restored"
            className="bg-primary-soft text-primary-soft-foreground flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm"
          >
            <span>{t("draft.restored")}</span>
            <Button variant="secondary" size="sm" onClick={draft.discard}>
              {t("draft.discard")}
            </Button>
          </div>
        )}
        <Card className="flex flex-col gap-5">
          <Input
            label={t("basics.name")}
            placeholder={t("basics.namePlaceholder")}
            maxLength={TEACHER_GAME_LIMITS.title}
            error={errorText(formState.errors.title?.message)}
            {...register("title")}
          />
        </Card>

        <section className="flex flex-col gap-4" aria-labelledby="game-questions-heading">
          <div>
            <h2 id="game-questions-heading" className="text-lg font-semibold">
              {t("questions.title", { count: questions.fields.length })}
            </h2>
            <p className="text-muted mt-1 text-sm">
              {t("questions.hint", { min: TEACHER_GAME_LIMITS.questionsMin })}
            </p>
          </div>
          {questions.fields.map((field, index) => (
            <TeacherGameQuestionEditor
              key={field.id}
              index={index}
              total={questions.fields.length}
              onMove={questions.move}
              onRemove={questions.remove}
            />
          ))}
          {typeof questionsError === "string" && (
            <p role="alert" className="text-danger text-sm">
              {errorText(questionsError)}
            </p>
          )}
          <Button
            variant="secondary"
            className="self-start"
            disabled={questions.fields.length >= TEACHER_GAME_LIMITS.questionsMax}
            onClick={() => questions.append(blankQuestion())}
          >
            <Plus className="size-4" aria-hidden />
            {t("questions.add")}
          </Button>
        </section>

        <div className="bg-background/90 border-border sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
          <p className="text-muted text-sm" role="status">
            {formState.isSubmitted && !formState.isValid ? t("fixErrors") : null}
          </p>
          <div className="flex gap-2">
            <Link href={teacherGamePaths.list()} className={buttonVariants({ variant: "ghost" })}>
              {t("cancel")}
            </Link>
            <Button type="submit" loading={save.isPending}>
              {t(gameId ? "saveChanges" : "create")}
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
