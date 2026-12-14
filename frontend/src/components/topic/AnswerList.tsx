"use client";

import { Check, X } from "lucide-react";
import { useLocale } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import type { LocalizedText } from "@/types/i18n";

type OptionState = "idle" | "pending" | "correct" | "wrong" | "dim";

const OPTION_STYLES: Record<OptionState, string> = {
  idle: "border-ds-line bg-ds-surface text-ds-ink hover:border-ds-accent-line hover:bg-ds-accent-wash",
  pending: "border-ds-accent-line bg-ds-accent-wash text-ds-ink",
  correct: "border-ds-ok bg-ds-ok-bg text-ds-ok-ink",
  wrong: "border-danger bg-danger-soft text-danger-soft-foreground",
  dim: "border-ds-line bg-ds-surface text-ds-muted",
};

/** Javob natijasi: tanlangan va to'g'ri variant id'lari. */
export interface Picked {
  chosenId: string;
  correctId: string;
}

function optionState(id: string, answer: Picked | null, pendingId: string | null): OptionState {
  if (!answer) return id === pendingId ? "pending" : "idle";
  if (id === answer.correctId) return "correct";
  if (id === answer.chosenId) return "wrong";
  return "dim";
}

/** Savol variantlari: javobdan oldin tanlash, keyin to'g'ri/xato belgisi. */
export function AnswerList({
  options,
  answer,
  pendingId,
  onChoose,
  large = false,
}: {
  options: readonly { id: string; text: LocalizedText }[];
  answer: Picked | null;
  pendingId: string | null;
  onChoose: (optionId: string) => void;
  /** Katta variantlar (alohida mashq sahifasi). */
  large?: boolean;
}) {
  const locale = useLocale() as Locale;
  return (
    <ul className="flex flex-col gap-2">
      {options.map((option, index) => {
        const state = optionState(option.id, answer, pendingId);
        return (
          <li key={option.id}>
            <button
              type="button"
              onClick={() => onChoose(option.id)}
              disabled={answer !== null || pendingId !== null}
              data-state={state}
              className={cn(
                "rounded-ds-sm flex min-h-12 w-full items-center gap-3 border px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-default",
                large && "min-h-16 px-4 text-base enabled:hover:-translate-y-0.5",
                large && "transition-[transform,colors,background-color,border-color]",
                OPTION_STYLES[state],
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-current/30 text-xs font-bold">
                {state === "correct" ? (
                  <Check className="size-4" aria-hidden />
                ) : state === "wrong" ? (
                  <X className="size-4" aria-hidden />
                ) : (
                  String.fromCharCode(65 + index)
                )}
              </span>
              <span className="min-w-0 flex-1">{getLocalized(option.text, locale)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
