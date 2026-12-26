"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import { BookCover } from "@/components/pdf/BookCover";
import { Select } from "@/components/ui/Select";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { publishedYearProblem } from "@/lib/admin/book-meta";
import { chapterProblems, slidesById } from "@/lib/admin/chapters";
import { coverImageProblem } from "@/lib/admin/cover";
import { countDirtyGroups } from "@/lib/admin/dirty";
import { subjectHasGrade } from "@/lib/admin/grades";
import { canDelete } from "@/lib/admin/permissions";
import { ADMIN_ROOT_KEY, adminQueries } from "@/lib/admin/queries";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import {
  saveTextbook,
  TEXTBOOK_GROUPS,
  textbookValues,
  type TextbookFormValues,
} from "@/lib/admin/textbook-form";
import type { AdminPdfBook } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { resolveFileUrl } from "@/lib/pdf/file-url";
import { getPdfBooksApi } from "@/lib/pdf-books/api";
import { GRADES } from "@/types/catalog";
import { useAdminIdentity } from "../AdminRoleProvider";
import { BookDetailsFields } from "../BookDetailsFields";
import { BookMetaFields } from "../BookMetaFields";
import type { SlidesContext } from "../ChapterSlides";
import { CoverPicker } from "../CoverPicker";
import { EditLayout } from "../edit/EditLayout";
import { LeaveDialog } from "../edit/LeaveDialog";
import { SaveBar } from "../edit/SaveBar";
import { LocalizedFields } from "../LocalizedFields";
import { BookStatusBadge } from "../StatusBadge";
import { useAdminErrorText, useAdminFieldErrorText } from "../useAdminErrorText";
import { TextbookAside } from "./TextbookAside";

const SECTION = "border-border bg-surface flex flex-col gap-4 rounded-xl border p-4 sm:p-5";

/** Boshlang'ich holat bilan solishtirish: rasm fayli — havola bo'yicha, qolgani — qiymat bo'yicha. */
function dirtyTree(values: TextbookFormValues, base: TextbookFormValues) {
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  return {
    title: differs(values.title, base.title),
    grade: values.grade !== base.grade,
    subject: values.subject !== base.subject,
    meta: differs(values.meta, base.meta),
    cover: values.cover.mode !== base.cover.mode || values.cover.image !== base.cover.image,
    details: {
      description: values.details.description !== base.details.description,
      chapters: differs(values.details.chapters, base.details.chapters),
    },
  };
}

/**
 * Darslik tahriri: bitta forma (asosiy ma'lumot, muqova, tavsif va mundarija) va bitta «Saqlash».
 * Forma server ma'lumoti yangilanganda (nashr, fayl almashtirish, polling) qayta o'rnatilmaydi —
 * boshlang'ich holat faqat saqlashdan keyin yangilanadi.
 */
export function TextbookEditor({ book }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.pdfEdit");
  const tw = useTranslations("admin.pdfWizard");
  const tv = useTranslations("admin.validation");
  const tcov = useTranslations("admin.cover");
  const te = useTranslations("admin.edit");
  const locale = useLocale() as Locale;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { role } = useAdminIdentity();
  const errorText = useAdminErrorText();
  const fieldErrorText = useAdminFieldErrorText();
  const { data: subjects } = useQuery(adminQueries.subjects());

  const [base, setBase] = useState(() => textbookValues(book));
  const { control, handleSubmit, reset, setValue } = useForm<TextbookFormValues>({
    defaultValues: base,
  });
  const values = useWatch({ control }) as TextbookFormValues;
  const tree = dirtyTree(values, base);
  const dirtyCount = countDirtyGroups(tree, TEXTBOOK_GROUPS);
  const dirty = dirtyCount > 0;
  const guard = useUnsavedChangesGuard(dirty);

  const [showProblems, setShowProblems] = useState(false);
  const [titleMissing, setTitleMissing] = useState(false);
  const [subjectMissing, setSubjectMissing] = useState(false);
  const [yearProblem, setYearProblem] = useState<string | null>(null);
  const [coverProblem, setCoverProblem] = useState<string | null>(null);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const pageCount = book.has_file ? book.page_count : undefined;

  const slides = useMemo<SlidesContext>(
    () => ({ bookId: book.id, byId: slidesById(book.chapters ?? []), canDelete: canDelete(role) }),
    [book.id, book.chapters, role],
  );

  const save = useMutation({
    mutationFn: (current: TextbookFormValues) =>
      saveTextbook(
        {
          api: getAdminApi(),
          pdfUrl: async () => {
            const { url } = await getPdfBooksApi().fileUrl(book.id);
            return { url: resolveFileUrl(url, window.location.origin) };
          },
        },
        book,
        current,
        {
          data:
            tree.title ||
            tree.grade ||
            tree.subject ||
            tree.meta ||
            !!tree.details.description ||
            tree.details.chapters,
          cover: tree.cover,
        },
      ),
    onSuccess: async (result, current) => {
      const next = textbookValues(result.book);
      setBase(next);
      setShowProblems(false);
      if (result.status === "cover_failed") {
        // Ma'lumot saqlandi; muqova tanlovi o'zgarish bo'lib qoladi — keyingi «Saqlash» faqat uni yuboradi.
        reset({ ...next, cover: current.cover });
        setCoverProblem(te("coverFailed", { error: errorText(result.error) }));
      } else {
        reset(next);
        setCoverProblem(null);
        toast({ variant: "success", title: te("saved") });
      }
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
    },
  });

  const chaptersError = save.isError ? fieldErrorText(save.error, "chapters") : undefined;
  const titleError = save.isError ? fieldErrorText(save.error, "title") : undefined;
  const barError =
    save.isError && !chaptersError && !titleError ? errorText(save.error) : undefined;

  const submit = handleSubmit((current) => {
    const noTitle = !current.title.uz.trim();
    const noSubject = !current.subject;
    const image = current.cover.image;
    const badCover =
      current.cover.mode === "custom" &&
      (!image ? tcov("needImage") : coverImageProblem(image) ? tcov("problems.type") : null);
    const badChapters = chapterProblems(current.details.chapters, pageCount).size > 0;
    const badYear = publishedYearProblem(current.meta.year);
    setYearProblem(badYear);
    setTitleMissing(noTitle);
    setSubjectMissing(noSubject);
    setShowProblems(badChapters);
    if (tree.cover) setCoverProblem(badCover || null);
    if (noTitle || noSubject || badYear || badChapters || (tree.cover && badCover)) return;
    save.mutate(current);
  });

  const discard = () => {
    reset(base);
    save.reset();
    setShowProblems(false);
    setTitleMissing(false);
    setSubjectMissing(false);
    setYearProblem(null);
    setCoverProblem(null);
    setResetFor(null);
  };

  const subjectTitle =
    (subjects ?? [])
      .filter((s) => s.slug === values.subject)
      .map((s) => getLocalized(s.title, locale))[0] ?? values.subject;
  const subjectOptions = (subjects ?? [])
    // Eski kitobning hozirgi fani (sinflar keyin o'zgargan bo'lsa ham) o'z sinfida qoladi.
    .filter(
      (s) =>
        subjectHasGrade(s, Number(values.grade)) ||
        (s.slug === book.subject && values.grade === String(book.grade)),
    )
    .map((s) => ({ value: s.slug, label: getLocalized(s.title, locale) }));
  const gradeOptions = GRADES.map((g) => ({
    value: String(g),
    label: tw("gradeOption", { grade: g }),
  }));

  const main = (
    <form
      noValidate
      className="flex flex-col gap-6"
      aria-label={t("formLabel")}
      data-testid="textbook-form"
      onSubmit={(event) => void submit(event)}
    >
      <section className={SECTION} aria-labelledby="textbook-main">
        <h2 id="textbook-main" className="text-lg font-semibold">
          {te("sections.main")}
        </h2>
        <Controller
          control={control}
          name="title"
          render={({ field }) => (
            <LocalizedFields
              label={tw("titleLabel")}
              name="pdf-title"
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                if (next.uz.trim()) setTitleMissing(false);
              }}
              error={titleMissing ? tv("required") : titleError}
              disabled={save.isPending}
            />
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="grade"
            render={({ field }) => (
              <Select
                label={tw("gradeLabel")}
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  // Fan yangi sinfda o'tilmasa, tanlov tozalanadi va ogohlantiriladi.
                  const current = (subjects ?? []).find((s) => s.slug === values.subject);
                  if (current && !subjectHasGrade(current, Number(value))) {
                    setValue("subject", "");
                    setResetFor(value);
                  } else {
                    setResetFor(null);
                  }
                }}
                options={gradeOptions}
                searchable={false}
              />
            )}
          />
          <Controller
            control={control}
            name="subject"
            render={({ field }) => (
              <Select
                label={tw("subjectLabel")}
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  setSubjectMissing(false);
                }}
                options={subjectOptions}
                error={subjectMissing ? tv("required") : undefined}
              />
            )}
          />
        </div>
        <Controller
          control={control}
          name="meta"
          render={({ field }) => (
            <BookMetaFields
              value={field.value}
              onChange={(next) => {
                field.onChange(next);
                setYearProblem(null);
              }}
              yearError={yearProblem ? tv(yearProblem) : undefined}
              disabled={save.isPending}
            />
          )}
        />
        {resetFor && !values.subject && (
          <p role="status" className="text-danger text-sm" data-testid="subject-reset-warning">
            {tw("subjectReset", { grade: resetFor })}
          </p>
        )}
      </section>

      <section className={SECTION} aria-labelledby="textbook-cover" data-testid="cover-section">
        <h2 id="textbook-cover" className="text-lg font-semibold">
          {te("sections.cover")}
        </h2>
        <div className="flex flex-wrap items-start gap-5">
          <BookCover
            grade={Number(values.grade)}
            subject={values.subject}
            subjectTitle={subjectTitle}
            src={book.cover_url}
            className="w-24"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Controller
              control={control}
              name="cover"
              render={({ field }) => (
                <CoverPicker
                  hideLabel
                  value={field.value}
                  onChange={(next) => {
                    field.onChange(next);
                    setCoverProblem(null);
                  }}
                  disabled={save.isPending}
                  firstPageUnavailable={!book.has_file}
                />
              )}
            />
            {!book.has_file && <p className="text-muted text-sm">{tcov("needFile")}</p>}
            {coverProblem && (
              <p role="alert" className="text-danger text-sm" data-testid="cover-failed">
                {coverProblem}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className={SECTION} aria-labelledby="textbook-details">
        <h2 id="textbook-details" className="text-lg font-semibold">
          {te("sections.details")}
        </h2>
        <Controller
          control={control}
          name="details"
          render={({ field }) => (
            <BookDetailsFields
              value={field.value}
              onChange={field.onChange}
              pageCount={pageCount}
              disabled={save.isPending}
              showProblems={showProblems}
              chaptersError={chaptersError}
              slides={slides}
            />
          )}
        />
      </section>

      <SaveBar
        count={dirtyCount}
        saving={save.isPending}
        onSave={() => void submit()}
        onReset={discard}
        error={barError}
      />
    </form>
  );

  return (
    <>
      <EditLayout
        backHref={ADMIN_ROUTES.pdfBooks}
        backLabel={t("backToList")}
        title={getLocalized(book.title, locale)}
        badge={<BookStatusBadge published={book.status === "published"} />}
        main={main}
        aside={<TextbookAside book={book} dirty={dirty} />}
        asideLabel={te("actions")}
      />
      <LeaveDialog open={guard.pendingHref !== null} onStay={guard.stay} onLeave={guard.leave} />
    </>
  );
}
