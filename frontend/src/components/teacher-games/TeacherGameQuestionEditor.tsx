"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Controller, useFormContext, type FieldErrors } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Textarea } from "@/components/ui/Textarea";
import { DIFFICULTIES, TEACHER_GAME_LIMITS } from "@/lib/teacher-games/types";
import { cn } from "@/lib/utils/cn";
import type { TeacherGameFormValues } from "@/lib/validation/teacher-game";
import { ImageField } from "./ImageField";

interface Props {
  index: number;
  total: number;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}

type QuestionErrors = FieldErrors<TeacherGameFormValues>["questions"];

/** Massiv darajasidagi xato RHF'da `message` yoki `root.message` ostida bo'ladi. */
function arrayErrorKey(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const { message, root } = error as { message?: unknown; root?: { message?: unknown } };
  const found = message ?? root?.message;
  return typeof found === "string" ? found : undefined;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

/** Bitta savol (admin savolidagi kabi): matn, rasm, qiyinlik, aniq 4 variant va 1 ta to'g'ri javob. */
export function TeacherGameQuestionEditor({ index, total, onMove, onRemove }: Props) {
  const t = useTranslations("teacherGames.form");
  const {
    control,
    register,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<TeacherGameFormValues>();

  const questionErrors = (errors.questions as QuestionErrors)?.[index];
  const errorText = (key: string | undefined) =>
    key ? t(`errors.${key}`, { count: TEACHER_GAME_LIMITS.options }) : undefined;
  const optionsError = errorText(arrayErrorKey(questionErrors?.options));

  function markCorrect(correct: number) {
    OPTION_LETTERS.forEach((_, i) =>
      setValue(`questions.${index}.options.${i}.isCorrect`, i === correct, { shouldDirty: true }),
    );
  }

  return (
    <Card className="flex flex-col gap-4" data-testid={`question-${index}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">{t("question.heading", { number: index + 1 })}</h3>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
            aria-label={t("question.moveUp")}
          >
            <ArrowUp className="size-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={index === total - 1}
            onClick={() => onMove(index, index + 1)}
            aria-label={t("question.moveDown")}
          >
            <ArrowDown className="size-4" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={total <= TEACHER_GAME_LIMITS.questionsMin}
            onClick={() => onRemove(index)}
            aria-label={t("question.remove")}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      </div>

      <Textarea
        rows={2}
        label={t("question.text")}
        placeholder={t("question.textPlaceholder")}
        maxLength={TEACHER_GAME_LIMITS.questionText}
        error={errorText(questionErrors?.text?.message)}
        {...register(`questions.${index}.text`)}
      />

      <Controller
        control={control}
        name={`questions.${index}.image`}
        render={({ field }) => (
          <ImageField
            label={t("question.image")}
            value={{
              path: field.value ?? "",
              url: getValues(`questions.${index}.imageUrl`) ?? null,
            }}
            onChange={(image) => {
              field.onChange(image.path);
              setValue(`questions.${index}.imageUrl`, image.url, { shouldDirty: true });
            }}
          />
        )}
      />

      <Controller
        control={control}
        name={`questions.${index}.difficulty`}
        render={({ field }) => (
          <SegmentedControl
            legend={t("question.difficulty")}
            value={field.value}
            onChange={field.onChange}
            options={DIFFICULTIES.map((value) => ({
              value,
              label: t(`question.difficulties.${value}`),
            }))}
          />
        )}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t("options.legend")}</legend>
        {OPTION_LETTERS.map((letter, optionIndex) => (
          <div key={letter} className="flex items-start gap-2">
            <Controller
              control={control}
              name={`questions.${index}.options.${optionIndex}.isCorrect`}
              render={({ field: correct }) => (
                <label
                  className={cn(
                    "mt-0.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border sm:size-10",
                    correct.value
                      ? "border-success bg-success-soft text-success-soft-foreground"
                      : "border-border bg-surface hover:bg-subtle",
                  )}
                >
                  <input
                    type="radio"
                    name={`correct-${index}`}
                    checked={correct.value}
                    onChange={() => markCorrect(optionIndex)}
                    aria-label={t("options.markCorrect", { letter })}
                    className="accent-success size-4"
                  />
                </label>
              )}
            />
            <div className="min-w-0 flex-1">
              <Input
                aria-label={t("options.label", { letter })}
                placeholder={t("options.placeholder", { letter })}
                maxLength={TEACHER_GAME_LIMITS.optionText}
                error={errorText(questionErrors?.options?.[optionIndex]?.text?.message)}
                {...register(`questions.${index}.options.${optionIndex}.text`)}
              />
            </div>
          </div>
        ))}
        {optionsError && (
          <p role="alert" className="text-danger text-sm">
            {optionsError}
          </p>
        )}
        <p className="text-muted text-xs">{t("options.hint")}</p>
      </fieldset>
    </Card>
  );
}
