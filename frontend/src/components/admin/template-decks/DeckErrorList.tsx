"use client";

import { useMemo } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LimitLookup } from "@/lib/template-decks/design";
import { describeDeckErrors, type ErrorTranslate } from "@/lib/template-decks/errors";
import type { DeckErrors } from "@/lib/template-decks/schema";

const MAX_LINES = 8;

/** «5-slayd: points turida items 8 tadan oshmasligi kerak» ko'rinishidagi xatolar ro'yxati. */
export function DeckErrorList({
  errors,
  slides,
  heading,
  limits,
}: {
  errors: DeckErrors;
  slides: unknown;
  heading: string;
  /** Yangi type'lar limitlari (`designLimits`); berilmasa — eski 8 type jadvali. */
  limits?: LimitLookup;
}) {
  const t = useTranslations("templateDecks.errors");
  const lines = useMemo(
    () =>
      describeDeckErrors(
        errors,
        slides,
        (key, values) => (t as unknown as ErrorTranslate)(key, values),
        limits,
      ),
    [errors, slides, t, limits],
  );
  if (lines.length === 0) return null;
  return (
    <div
      role="alert"
      className="border-danger/40 bg-danger-soft text-danger-soft-foreground rounded-lg border p-3 text-sm"
    >
      <p className="flex items-center gap-2 font-semibold">
        <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
        {heading}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        {lines.slice(0, MAX_LINES).map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
      {lines.length > MAX_LINES && <p className="mt-2 pl-6">+{lines.length - MAX_LINES}</p>}
    </div>
  );
}
