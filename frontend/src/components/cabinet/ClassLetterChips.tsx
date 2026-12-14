"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/Chip";
import { CLASS_LETTERS } from "@/lib/validation/profile";

interface ClassLetterChipsProps {
  value: string | undefined;
  onChange: (letter: string) => void;
  error?: string;
}

export function ClassLetterChips({ value, onChange, error }: ClassLetterChipsProps) {
  const t = useTranslations("onboarding");
  const errorId = useId();
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="mb-1 text-sm font-medium">{t("classLetterLabel")}</legend>
      <div className="flex flex-wrap gap-2">
        {CLASS_LETTERS.map((letter) => (
          <Chip
            key={letter}
            selected={value === letter}
            onClick={() => onChange(letter)}
            className="min-w-11 justify-center"
          >
            {letter === "other" ? t("classLetterOther") : letter}
          </Chip>
        ))}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
    </fieldset>
  );
}
