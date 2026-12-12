"use client";

import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { BOOK_LANGUAGES, PUBLISHED_YEAR_MIN, type BookLanguage } from "@/lib/admin/book-meta";
import { BOOK_KINDS, type BookKind } from "@/lib/pdf/book-kind";

export interface BookMetaValue {
  language: BookLanguage;
  kind: BookKind;
  /** Matn ko'rinishida: bo'sh — yil kiritilmagan. */
  year: string;
}

/** Darslik tili, turi (kitob | daftar) va nashr yili — yangi kitob va tahrirlash formalarida bir xil. */
export function BookMetaFields({
  value,
  onChange,
  yearError,
  disabled,
}: {
  value: BookMetaValue;
  onChange: (next: BookMetaValue) => void;
  yearError?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("admin.bookMeta");
  const tk = useTranslations("site.bookKind");
  const tl = useTranslations("pdfBooks.page.passport.languages");
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Select
        label={t("language")}
        value={value.language}
        onChange={(language) => onChange({ ...value, language: language as BookLanguage })}
        options={BOOK_LANGUAGES.map((code) => ({ value: code, label: tl(code) }))}
        searchable={false}
        disabled={disabled}
      />
      <Select
        label={t("kind")}
        value={value.kind}
        onChange={(kind) => onChange({ ...value, kind: kind as BookKind })}
        options={BOOK_KINDS.map((kind) => ({ value: kind, label: tk(kind) }))}
        searchable={false}
        disabled={disabled}
      />
      <Input
        label={t("year")}
        hint={t("yearHint", { min: PUBLISHED_YEAR_MIN, max: new Date().getFullYear() + 1 })}
        inputMode="numeric"
        maxLength={4}
        placeholder={String(new Date().getFullYear())}
        value={value.year}
        onChange={(event) => onChange({ ...value, year: event.target.value.replace(/\D/g, "") })}
        error={yearError}
        disabled={disabled}
        data-testid="book-year"
      />
    </div>
  );
}
