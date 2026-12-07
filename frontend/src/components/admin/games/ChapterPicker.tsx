"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { BookOpen, Check, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getAdminApi } from "@/lib/admin/api";
import { adminKeys, adminQueries } from "@/lib/admin/queries";
import type { AdminChapter } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import type { LocalizedText } from "@/types/i18n";
import { GradeChips } from "./GradeChips";

const STEP_TITLE = "text-foreground text-sm font-semibold";

/** Muqova eskizi; rasm yo'q yoki yuklanmasa — kitob belgisi (buzilgan rasm ko'rinmaydi). */
function CoverThumb({ src }: { src: string | null | undefined }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) {
    return (
      <span className="bg-primary-soft text-primary-soft-foreground flex h-12 w-9 shrink-0 items-center justify-center rounded">
        <BookOpen className="size-4" aria-hidden />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin muqova eskizi
    <img
      src={src}
      alt=""
      onError={() => setFailed(src)}
      className="h-12 w-9 shrink-0 rounded object-cover"
    />
  );
}

/** Tanlovchidagi belgilar so'rovi: darslik id → (bo'lim id → qiymat). */
export type ChapterMarksQuery<V> = (bookId: string) => {
  queryKey: QueryKey;
  queryFn: () => Promise<Map<string | null, V>>;
};

/** Darslikdagi mavjud o'yin mavzulari: bo'lim id → savollar soni. */
export const gameTopicMarks: ChapterMarksQuery<number> = (bookId) => ({
  queryKey: [...adminKeys.gameTopicsAll(), "book", bookId],
  queryFn: async () => {
    const page = await getAdminApi().gameTopics({ book: bookId, pageSize: 100 });
    return new Map(page.results.map((topic) => [topic.chapter_id, topic.question_count]));
  },
});

/** Tanlangan bo'lim: id va nomi (yaratishda sarlavha sifatida), kitobi va sinfi. */
export interface PickedChapter {
  id: string;
  title: string;
  bookId: string;
  bookTitle: LocalizedText;
  grade: number;
}

function ChapterButton({
  chapter,
  position,
  nested,
  mark,
  pending,
  selected,
  onPick,
}: {
  chapter: AdminChapter;
  position: string;
  nested: boolean;
  mark: string | undefined;
  pending: boolean;
  selected: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={pending}
      aria-current={selected || undefined}
      className={cn(
        "hover:bg-subtle focus-visible:ring-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60",
        nested && "pl-9",
        selected && "bg-primary-soft hover:bg-primary-soft",
      )}
    >
      <span className="text-faint w-8 shrink-0 text-sm tabular-nums">{position}</span>
      <span className={cn("min-w-0 flex-1", nested ? "text-sm" : "font-medium")}>
        {chapter.title}
      </span>
      {mark !== undefined && (
        <span className="bg-success-soft text-success-soft-foreground flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold">
          <Check className="size-3" aria-hidden />
          {mark}
        </span>
      )}
      <span className="text-faint shrink-0 text-xs tabular-nums">{chapter.page}</span>
    </button>
  );
}

/**
 * Darslik mavzusini tanlash: sinf → darslik → mundarija bo'limi. `marks` — darslikdagi mavjud
 * yozuvlar (o'yin mavzusi, taqdimot…), `markLabel` ularning belgisi. `initial` — oldin tanlangan
 * bo'lim (sinf va darslik ochiq turadi, bo'lim belgilanadi).
 */
export function ChapterPicker<V>({
  pending,
  onPick,
  marks,
  markLabel,
  initial,
}: {
  pending: boolean;
  onPick: (chapter: PickedChapter) => void;
  marks: ChapterMarksQuery<V>;
  markLabel: (value: V) => string;
  initial?: PickedChapter | null;
}) {
  const t = useTranslations("admin.games.create.textbook");
  const locale = useLocale() as Locale;
  const [grade, setGrade] = useState<number | null>(initial?.grade ?? null);
  const [bookId, setBookId] = useState<string | null>(initial?.bookId ?? null);
  const books = useQuery({
    ...adminQueries.pdfBooks({ grade: grade ?? 0 }),
    enabled: grade !== null,
  });
  const book = useQuery({ ...adminQueries.pdfBook(bookId ?? ""), enabled: bookId !== null });
  const existing = useQuery({ ...marks(bookId ?? ""), enabled: bookId !== null });
  const pickChapter = (chapter: AdminChapter) => {
    if (!chapter.id || !book.data || grade === null) return;
    onPick({
      id: chapter.id,
      title: chapter.title,
      bookId: book.data.id,
      bookTitle: book.data.title,
      grade,
    });
  };
  const markOf = (id: string | undefined) => {
    const value = existing.data?.get(id ?? null);
    return value === undefined ? undefined : markLabel(value);
  };
  // Darslik tanlangach bo'limlar ro'yxati ko'rinadigan joyga keladi.
  const chaptersRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (bookId) chaptersRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  }, [bookId]);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <h3 className={STEP_TITLE}>{t("grade")}</h3>
        <GradeChips
          label={t("grade")}
          value={grade}
          onChange={(value) => {
            setGrade(value);
            setBookId(null);
          }}
        />
      </section>

      {grade !== null && (
        <section className="flex flex-col gap-2">
          <h3 className={STEP_TITLE}>{t("books")}</h3>
          {!books.data ? (
            <p className="text-muted flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t("loading")}
            </p>
          ) : books.data.results.length === 0 ? (
            <p className="text-muted text-sm">{t("noBooks")}</p>
          ) : (
            <ul className="-mx-1 flex max-h-64 flex-col gap-1.5 overflow-y-auto px-1 py-0.5">
              {books.data.results.map((item) => {
                const selected = item.id === bookId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setBookId(item.id)}
                      className={cn(
                        "focus-visible:ring-ring flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
                        selected
                          ? "border-primary-600 bg-primary-soft"
                          : "border-border hover:bg-subtle",
                      )}
                    >
                      <CoverThumb src={item.cover_url} />
                      <span className="font-medium">{getLocalized(item.title, locale)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {bookId !== null && (
        <section ref={chaptersRef} className="flex scroll-mt-4 flex-col gap-2">
          <h3 className={STEP_TITLE}>{t("chapters")}</h3>
          {!book.data || existing.isPending ? (
            <p className="text-muted flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {t("loading")}
            </p>
          ) : (book.data.chapters ?? []).length === 0 ? (
            <p className="text-muted text-sm">{t("noChapters")}</p>
          ) : (
            <ul className="border-border flex max-h-80 flex-col overflow-y-auto rounded-xl border p-1">
              {(book.data.chapters ?? []).map((chapter, index) => (
                <li key={chapter.id}>
                  <ChapterButton
                    chapter={chapter}
                    position={String(index + 1)}
                    nested={false}
                    mark={markOf(chapter.id)}
                    pending={pending}
                    selected={chapter.id === initial?.id}
                    onPick={() => pickChapter(chapter)}
                  />
                  {(chapter.children ?? []).length > 0 && (
                    <ul>
                      {(chapter.children ?? []).map((child, childIndex) => (
                        <li key={child.id}>
                          <ChapterButton
                            chapter={child}
                            position={`${index + 1}.${childIndex + 1}`}
                            nested
                            mark={markOf(child.id)}
                            pending={pending}
                            selected={child.id === initial?.id}
                            onPick={() => pickChapter(child)}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
