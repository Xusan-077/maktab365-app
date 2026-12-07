"use client";

import { useState } from "react";
import { BookOpen, Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChapterPicker,
  type ChapterMarksQuery,
  type PickedChapter,
} from "@/components/admin/games/ChapterPicker";
import { Button } from "@/components/ui/Button";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys } from "@/lib/template-decks/queries";
import type { DeckAdmin } from "@/lib/template-decks/types";

/** Darslikdagi taqdimotlar: bo'lim id → taqdimot id (bitta darslikda ≤ 100). */
const deckMarks: ChapterMarksQuery<string> = (bookId) => ({
  queryKey: [...deckKeys.admin, "book", bookId],
  queryFn: async () => {
    const page = await getTemplateDecksAdminApi().list({ book: bookId, pageSize: 100 });
    return new Map(page.results.map((deck) => [deck.chapter?.id ?? null, deck.id]));
  },
});

/** Tahrirlanayotgan taqdimotning bog'langan mavzusi (tanlovchi uchun). */
export const pickedFromDeck = (deck: DeckAdmin | null): PickedChapter | null =>
  deck?.chapter
    ? {
        id: deck.chapter.id,
        title: deck.chapter.title,
        bookId: deck.chapter.book_id,
        bookTitle: deck.chapter.book_title as PickedChapter["bookTitle"],
        grade: deck.chapter.grade,
      }
    : null;

/**
 * Taqdimot qaysi darslik mavzusiga qo'shiladi: sinf → darslik → mundarija bo'limi (o'yin qo'shish
 * modalidagi tanlovchi). Tanlangach ixcham karta bo'lib turadi, «O'zgartirish» qayta ochadi.
 * Taqdimoti bor bo'limlar belgilanadi (tahrirlanayotgan taqdimotniki — belgisiz).
 */
export function DeckChapterField({
  value,
  onChange,
  editingId,
  error,
  disabled,
}: {
  value: PickedChapter | null;
  onChange: (chapter: PickedChapter) => void;
  editingId: string | null;
  error?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("templateDecks.admin.add.chapter");
  const locale = useLocale() as Locale;
  const [picking, setPicking] = useState(value === null);

  return (
    <section className="flex flex-col gap-3" data-testid="deck-chapter">
      <h3 className="text-sm font-semibold">{t("label")}</h3>
      {value && !picking ? (
        <div className="border-primary-600/40 bg-primary-soft/50 flex items-center gap-3 rounded-xl border p-3">
          <span
            aria-hidden
            className="bg-primary-soft text-primary-soft-foreground flex size-11 shrink-0 items-center justify-center rounded-xl"
          >
            <BookOpen className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-muted truncate text-xs font-medium">
              {t("book", { grade: value.grade, book: getLocalized(value.bookTitle, locale) })}
            </span>
            <span
              className="font-semibold [overflow-wrap:anywhere]"
              data-testid="deck-chapter-title"
            >
              {value.title}
            </span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0 gap-1.5"
            disabled={disabled}
            onClick={() => setPicking(true)}
          >
            <Pencil className="size-4" aria-hidden />
            {t("change")}
          </Button>
        </div>
      ) : (
        <>
          <p className="text-muted text-sm">{t("hint")}</p>
          <ChapterPicker
            pending={Boolean(disabled)}
            marks={deckMarks}
            markLabel={(deckId) => (deckId === editingId ? t("current") : t("exists"))}
            initial={value}
            onPick={(chapter) => {
              onChange(chapter);
              setPicking(false);
            }}
          />
        </>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
    </section>
  );
}
