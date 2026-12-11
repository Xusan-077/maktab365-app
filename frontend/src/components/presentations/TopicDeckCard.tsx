"use client";

import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { isPlayable } from "@/lib/presentations/playable";
import { presentationQueries } from "@/lib/presentations/queries";
import type { Presentation } from "@/lib/presentations/types";
import { deckPath, presentationPath } from "@/lib/utils/routes";

/** Mavzuning interaktiv prezentatsiyasi (yo'q, yuklanmoqda yoki xato — `null`). */
export function useTopicDeck(chapterId: string): Presentation | null {
  const query = useQuery(presentationQueries.topic(chapterId));
  const deck = query.data;
  return deck && isPlayable(deck) ? deck : null;
}

/** Mavzu panelidagi «Interaktiv taqdimot» kartasi: alohida sahifani ochadi. */
export function TopicDeckCard({ deck }: { deck: Presentation }) {
  const t = useTranslations("deck.card");
  return (
    <div
      data-testid="topic-deck-card"
      className="border-ds-line bg-ds-surface rounded-ds flex items-center gap-3 border p-4"
    >
      <span className="bg-ds-accent-tint text-ds-accent-ink rounded-ds-sm flex size-11 shrink-0 items-center justify-center">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-ds-ink text-sm font-bold">{t("title")}</p>
        <p className="text-ds-muted text-xs">{t("count", { count: deck.slide_count })}</p>
      </div>
      <Link
        href={
          deck.book && deck.chapter_id
            ? presentationPath(deck.book, deck.chapter_id)
            : deckPath(deck.id)
        }
        className="bg-ds-accent hover:bg-ds-accent-ink text-ds-on-accent rounded-ds-sm inline-flex h-11 items-center px-4 text-sm font-bold"
      >
        {t("open")}
      </Link>
    </div>
  );
}
