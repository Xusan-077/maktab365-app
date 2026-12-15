"use client";

import { BarChart3, BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { SectionTabs } from "@/components/admin/SectionTabs";
import {
  booksAdminSection,
  booksSectionQuery,
  type BooksAdminSection,
} from "@/lib/admin/books-section";
import { BooksDashboard } from "./BooksDashboard";
import { PdfBooksView } from "./PdfBooksView";

const SECTIONS = [
  { id: "textbooks", icon: BookOpen },
  { id: "analytics", icon: BarChart3 },
] as const satisfies readonly { id: BooksAdminSection; icon: unknown }[];

function SectionNav({ current }: { current: BooksAdminSection }) {
  const t = useTranslations("admin.booksTabs");
  return (
    <SectionTabs
      label={t("label")}
      current={current}
      testIdPrefix="books-tab"
      tabs={SECTIONS.map(({ id, icon }) => ({
        id,
        icon,
        label: t(id),
        query: booksSectionQuery(id),
      }))}
    />
  );
}

/**
 * `/admin/books`: «Maktab darsliklari» (standart) va «Analitika» (`?bolim=analitika`). Har tabning filtrlari URL'da, bo'lim parametri saqlanadi.
 */
export function BooksAdminView() {
  const section = booksAdminSection(useSearchParams());
  const nav = <SectionNav current={section} />;
  if (section === "analytics") return <BooksDashboard nav={nav} />;
  return <PdfBooksView nav={nav} />;
}
