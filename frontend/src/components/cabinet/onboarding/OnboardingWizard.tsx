"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useWatch, type FieldErrors } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useProfileForm, useSubjectOptions } from "@/hooks/useProfileForm";
import { trackEvent } from "@/lib/analytics/ga";
import { readSignUpRole } from "@/lib/auth/signup-role";
import { cn } from "@/lib/utils/cn";
import type { ProfileFormValues } from "@/lib/validation/profile";
import type { ProfileDraft } from "@/types/user";
import { ClassLetterChips } from "../ClassLetterChips";
import { GradeChips } from "../GradeChips";
import { SchoolFields } from "../SchoolFields";
import { OnboardingCard } from "./OnboardingCard";
import { RoleStep } from "./RoleStep";
import { TeachingStep } from "./TeachingStep";

const STEPS = ["role", "name", "school", "last"] as const;
const LAST = STEPS.length - 1;
const SCHOOL = STEPS.indexOf("school");

/** Har qadamda tekshiriladigan maydonlar (yagona `profileSchema` dan). */
const STEP_FIELDS: (keyof ProfileFormValues)[][] = [
  ["role"],
  ["name"],
  ["district", "schoolId", "schoolNumber"],
  ["grade", "classLetter", "subjects", "grades"],
];

interface OnboardingWizardProps {
  initial?: ProfileDraft | null;
  defaultName?: string;
}

/** Birinchi kirish: bitta ekranda bitta savol, yonida jonli karta. */
export function OnboardingWizard({ initial, defaultName }: OnboardingWizardProps) {
  const t = useTranslations("onboarding");
  const subjectOptions = useSubjectOptions();
  const [signUpRole] = useState(readSignUpRole);
  const { form, save, lockedUntil, fieldError } = useProfileForm({
    initial,
    defaultName,
    role: initial?.onboarded ? undefined : signUpRole,
    // Oldin o'tganlar faqat maktabini to'ldiradi — bu ro'yxatdan o'tish emas.
    onSaved: () => {
      if (!initial?.onboarded) trackEvent("sign_up");
    },
  });
  const { errors } = form.formState;
  const role = useWatch({ control: form.control, name: "role" });
  // Oldin o'tganlardan faqat maktab so'raladi: shu qadamdan boshlanadi.
  const [step, setStep] = useState(initial?.onboarded ? SCHOOL : 0);
  const [back, setBack] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  const student = role === "student";

  // Tuzatilgan maydonning xatosi darrov yo'qoladi (yuborishgacha RHF o'zi qayta tekshirmaydi).
  useEffect(() => {
    const subscription = form.watch((_, { name }) => name && form.clearErrors(name));
    return () => subscription.unsubscribe();
  }, [form]);

  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    if (STEPS[step] === "name") form.setFocus("name");
    else headingRef.current?.focus();
  }, [step, form]);

  const go = (next: number) => {
    setBack(next < step);
    setStep(next);
  };

  const onInvalid = (invalid: FieldErrors<ProfileFormValues>) => {
    const index = STEP_FIELDS.findIndex((fields) => fields.some((field) => invalid[field]));
    if (index >= 0) go(index);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === LAST) return form.handleSubmit((values) => save.mutate(values), onInvalid)();
    if (await form.trigger(STEP_FIELDS[step])) go(step + 1);
  };

  const names = [
    t("wizard.stepRole"),
    t("wizard.stepName"),
    t("wizard.stepSchool"),
    t(student ? "wizard.stepClass" : "wizard.stepTeaching"),
  ];
  const titles = [
    t("roleLegend"),
    t("wizard.nameTitle"),
    t("wizard.schoolTitle"),
    t(student ? "wizard.classTitle" : "wizard.teachingTitle"),
  ];

  return (
    <div data-wide className="flex w-full flex-col gap-6">
      <ol aria-label={t("wizard.progressLabel")} className="grid grid-cols-4 gap-2">
        {names.map((name, index) => (
          <li key={STEPS[index]}>
            <button
              type="button"
              disabled={index >= step}
              aria-current={index === step ? "step" : undefined}
              onClick={() => go(index)}
              className="flex min-h-11 w-full flex-col gap-2 text-left text-sm font-medium enabled:cursor-pointer"
            >
              <span className="bg-subtle h-1.5 w-full overflow-hidden rounded-full">
                <span
                  className={cn(
                    "bg-primary-600 block h-full origin-left rounded-full transition-transform duration-300",
                    index <= step ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </span>
              <span className={cn("flex items-center gap-1", index > step && "text-muted")}>
                {index < step && <Check className="text-primary-600 size-4" aria-hidden />}
                {name}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_18rem]">
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
          <div
            key={step}
            className={cn(
              "flex flex-col gap-5",
              back
                ? "motion-safe:animate-[wizard-back_0.28s_ease-out]"
                : "motion-safe:animate-[wizard-next_0.28s_ease-out]",
            )}
          >
            <header className="flex flex-col gap-2">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="text-title font-semibold text-balance focus:outline-none"
              >
                {titles[step]}
              </h1>
              {step === 0 && <p className="text-muted">{t("text")}</p>}
              {step === SCHOOL && initial?.onboarded && (
                <p className="text-muted">{t("schoolText")}</p>
              )}
            </header>

            {STEPS[step] === "role" && <RoleStep form={form} />}
            {STEPS[step] === "name" && (
              <Input
                label={t("nameLabel")}
                hint={t("nameHint")}
                autoComplete="name"
                error={fieldError(errors.name?.message)}
                {...form.register("name")}
              />
            )}
            {STEPS[step] === "school" && (
              <>
                {lockedUntil && (
                  <p className="text-muted text-sm">{t("locked", { date: lockedUntil })}</p>
                )}
                <SchoolFields form={form} />
              </>
            )}
            {STEPS[step] === "last" && student && (
              <>
                <Controller
                  control={form.control}
                  name="grade"
                  render={({ field }) => (
                    <GradeChips
                      label={t("gradeLabel")}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldError(errors.grade?.message)}
                    />
                  )}
                />
                <Controller
                  control={form.control}
                  name="classLetter"
                  render={({ field }) => (
                    <ClassLetterChips
                      value={field.value}
                      onChange={field.onChange}
                      error={fieldError(errors.classLetter?.message)}
                    />
                  )}
                />
              </>
            )}
            {STEPS[step] === "last" && !student && (
              <TeachingStep form={form} subjectOptions={subjectOptions} fieldError={fieldError} />
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            {step > 0 ? (
              <Button variant="ghost" size="lg" onClick={() => go(step - 1)}>
                <ArrowLeft className="size-4" aria-hidden />
                {t("wizard.back")}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" size="lg" loading={save.isPending} className="min-w-40">
              {t(step === LAST ? "wizard.finish" : "wizard.next")}
            </Button>
          </div>
        </form>

        <div className="order-first md:order-last md:self-stretch">
          <OnboardingCard form={form} subjectOptions={subjectOptions} />
        </div>
      </div>
    </div>
  );
}
