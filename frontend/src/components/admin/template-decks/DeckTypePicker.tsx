"use client";

import { ChevronRight, FileJson, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DeckSourceKind } from "./DeckForm";

const TYPES: { id: DeckSourceKind; icon: typeof FileJson }[] = [
  { id: "json", icon: FileJson },
  { id: "pdf", icon: FileText },
];

/** Modalning 1-qadami: taqdimot turi — ikki katta tugma (shablon yoki PDF fayl). */
export function DeckTypePicker({ onPick }: { onPick: (source: DeckSourceKind) => void }) {
  const t = useTranslations("templateDecks.admin.decks.type");
  return (
    <ul className="grid gap-3 sm:grid-cols-2" data-testid="deck-type-picker">
      {TYPES.map(({ id, icon: Icon }) => (
        <li key={id} className="flex">
          <button
            type="button"
            onClick={() => onPick(id)}
            data-testid={`deck-type-${id}`}
            className="group border-border bg-surface hover:border-primary-600 hover:bg-subtle focus-visible:border-primary-600 flex w-full flex-col items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors"
          >
            <span className="flex w-full items-center justify-between gap-3">
              <span className="bg-primary-soft text-primary-soft-foreground flex size-12 items-center justify-center rounded-xl">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <ChevronRight
                className="text-muted group-hover:text-link size-5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-base font-bold">{t(`${id}.title`)}</span>
              <span className="text-muted text-sm text-pretty">{t(`${id}.text`)}</span>
            </span>
            <span className="text-muted mt-auto text-xs font-medium">{t(`${id}.meta`)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
