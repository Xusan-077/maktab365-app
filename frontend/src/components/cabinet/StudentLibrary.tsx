"use client";

import { useLocale, useTranslations } from "next-intl";
import { PdfBookCard } from "@/components/pdf/PdfBookCard";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import type { Dashboard } from "@/lib/pdf-books/api";
import { catalogPath, type PanelBase } from "@/lib/utils/routes";
import { GoalsPanel } from "./GoalsPanel";
import { SavedBooks } from "./SavedBooks";

const LIST_LIMIT = 4;

function TabLabel({ id, label, count }: { id: string; label: string; count?: number }) {
  return (
    <span className="flex items-center gap-2">
      {label}
      {count ? (
        <span
          className="bg-subtle text-foreground rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
          data-testid={`tab-count-${id}`}
        >
          {count}
        </span>
      ) : null}
    </span>
  );
}

export function SubjectsList({ data, base }: { data: Dashboard; base: PanelBase }) {
  const t = useTranslations("library.subjects");
  const locale = useLocale() as Locale;
  return (
    <ul className="flex flex-col gap-4" data-testid="subjects-list">
      {data.subjects.slice(0, LIST_LIMIT).map((subject) => (
        <li key={subject.slug} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <Link
              href={`${catalogPath(base)}?fan=${subject.slug}`}
              className="font-medium hover:underline"
            >
              {getLocalized(subject.title, locale)}
            </Link>
            <span className="text-muted text-sm tabular-nums">
              {t("progress", { read: subject.books_read, total: subject.books_total })}
            </span>
          </div>
          <ProgressBar
            value={subject.books_read}
            max={Math.max(subject.books_total, 1)}
            label={getLocalized(subject.title, locale)}
          />
        </li>
      ))}
    </ul>
  );
}

function ReviewList({ data }: { data: Dashboard }) {
  const t = useTranslations("library.review");
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted text-sm">{t("note")}</p>
      <ul className="grid gap-3 sm:grid-cols-2" data-testid="review-list">
        {data.review.slice(0, LIST_LIMIT).map((item) => (
          <li key={item.book.id}>
            <PdfBookCard layout="row" book={item.book} resumePage={item.last_page} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * O'quvchi kutubxonasi bitta blokda: fanlar, takrorlash, rejalar va saqlanganlar tablarda
 * (avval to'rtta alohida panel edi). Bo'sh bo'limlar ko'rsatilmaydi, rejalar doim bor.
 */
export function StudentLibrary({ data }: { data: Dashboard }) {
  const t = useTranslations("cabinet.home");
  const tl = useTranslations("library");
  const candidates: (TabItem | false)[] = [
    data.subjects.length > 0 && {
      id: "subjects",
      label: <TabLabel id="subjects" label={tl("subjects.title")} count={data.subjects.length} />,
      content: <SubjectsList data={data} base="kabinet" />,
    },
    data.review.length > 0 && {
      id: "review",
      label: <TabLabel id="review" label={tl("review.title")} count={data.review.length} />,
      content: <ReviewList data={data} />,
    },
    {
      id: "goals",
      label: <TabLabel id="goals" label={tl("goals.title")} count={data.open_goals} />,
      content: <GoalsPanel bare />,
    },
    data.saved_count > 0 && {
      id: "saved",
      label: <TabLabel id="saved" label={tl("saved.title")} count={data.saved_count} />,
      content: <SavedBooks limit={LIST_LIMIT} />,
    },
  ];
  const items = candidates.filter((item): item is TabItem => item !== false);

  return (
    <section
      className="border-border bg-surface rounded-2xl border p-4 sm:p-5"
      data-testid="student-library"
    >
      <Tabs items={items} label={t("libraryLabel")} keepMounted />
    </section>
  );
}
