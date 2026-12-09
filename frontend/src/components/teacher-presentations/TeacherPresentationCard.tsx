"use client";

import { Download, Presentation, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants, Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import type { Locale } from "@/lib/i18n/config";
import { Link } from "@/lib/i18n/navigation";
import type { TeacherPresentation } from "@/lib/teacher-presentations/types";
import { formatDate } from "@/lib/utils/format-date";
import { TeacherDeckCover } from "./TeacherDeckCover";
import { teacherDeckPaths } from "@/lib/utils/routes";

interface Props {
  item: TeacherPresentation;
  pending: boolean;
  onDelete: (item: TeacherPresentation) => void;
}

const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1);

export function TeacherPresentationCard({ item, pending, onDelete }: Props) {
  const t = useTranslations("teacherPresentations.card");
  const locale = useLocale() as Locale;

  return (
    <Card className="flex h-full w-full flex-col gap-4" aria-busy={pending || undefined}>
      <Link href={teacherDeckPaths.view(item.id)} tabIndex={-1} aria-hidden>
        <TeacherDeckCover src={item.pdf_url} label={item.title} />
      </Link>
      <div className="flex items-start gap-3">
        <div className="min-w-0">
          <CardTitle className="text-balance break-words">{item.title}</CardTitle>
          <p className="text-muted mt-1 text-xs">
            {t("meta", { pages: item.page_count, size: megabytes(item.pdf_size) })} ·{" "}
            {formatDate(item.created_at, locale, "date")}
          </p>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <Link
          href={teacherDeckPaths.view(item.id)}
          aria-disabled={pending}
          className={buttonVariants({ size: "sm" })}
        >
          <Presentation className="size-4" aria-hidden />
          {t("open")}
        </Link>
        {item.pdf_url && (
          <a
            href={item.pdf_url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Download className="size-4" aria-hidden />
            {t("download")}
          </a>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => onDelete(item)}
          aria-label={t("deleteLabel", { title: item.title })}
        >
          <Trash2 className="size-4" aria-hidden />
          {t("delete")}
        </Button>
      </div>
    </Card>
  );
}
