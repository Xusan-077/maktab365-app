"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { ImageUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Controller, useFieldArray, useForm, type Resolver } from "react-hook-form";
import { ChaptersBulkInput } from "@/components/admin/ChaptersEditor";
import { SaveBar } from "@/components/admin/edit/SaveBar";
import { useAdminErrorText, useAdminFieldErrorText } from "@/components/admin/useAdminErrorText";
import { BookCover } from "@/components/books/BookCover";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { coverImageProblem } from "@/lib/admin/cover";
import { countDirtyGroups } from "@/lib/admin/dirty";
import { BOOK_LANGUAGES, bookGroup } from "@/lib/books/filters";
import { getLocalized } from "@/lib/i18n/localized";
import type { Locale } from "@/lib/i18n/config";
import type { AdminBook } from "@/lib/library/admin-api";
import { libraryQueries } from "@/lib/library/admin-queries";
import {
  LIBRARY_GROUPS,
  type LibraryCoverChoice,
  type LibrarySaveResult,
} from "@/lib/library/book-form";
import {
  appendBulkChapters,
  libraryBookSchema,
  READING_MODES,
  toPayload,
  type LibraryBookValues,
} from "@/lib/validation/library-book";
import { GRADES } from "@/types/catalog";

const CARD = "border-border bg-surface flex flex-col gap-4 rounded-xl border p-4 sm:p-5";

type Payload = ReturnType<typeof toPayload>;

/** Tahrir rejimi: muqova formaga kiradi, pastda «N ta o'zgarish» paneli (`SaveBar`). */
export interface LibraryEditOptions {
  book: AdminBook;
  /** `payload` — ma'lumot o'zgarmagan bo'lsa `null`; xato bo'lsa otadi (muqova xatosi — natijada). */
  onSave: (payload: Payload | null, cover: LibraryCoverChoice) => Promise<LibrarySaveResult>;
  onDirtyChange: (dirty: boolean) => void;
}

export interface LibraryDetailsFormProps {
  initial: LibraryBookValues;
  submitLabel?: string;
  /** Yaratish: saqlash; xato bo'lsa otadi (forma uni maydonlarga va umumiy xabarga ajratadi). */
  onSubmit?: (payload: Payload) => Promise<void>;
  edit?: LibraryEditOptions;
}

/** Backend maydon xatolari → forma maydonlari. */
const SERVER_FIELDS = { title: "title", author: "author", description: "description" } as const;

function useObjectUrl(file: File | null) {
  const url = useMemo(
    () => (file && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return url;
}

/** Muqova (tahrirda): tanlov saqlash bilan birga qo'llanadi. */
function CoverField({
  book,
  value,
  onChange,
  problem,
  disabled,
}: {
  book: AdminBook;
  value: LibraryCoverChoice;
  onChange: (next: LibraryCoverChoice) => void;
  problem: string | null;
  disabled: boolean;
}) {
  const t = useTranslations("admin.library.cover");
  const locale = useLocale() as Locale;
  const inputRef = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const preview = useObjectUrl(value instanceof File ? value : null);

  function onPick(file: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    if (coverImageProblem(file)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(file);
  }

  return (
    <section aria-labelledby="library-cover" className={CARD} data-testid="library-cover">
      <h2 id="library-cover" className="font-semibold">
        {t("title")}
      </h2>
      <div className="flex flex-wrap items-start gap-5">
        <div className="w-28">
          <BookCover
            title={book.title}
            typeLabel={getLocalized(book.book_type_info.name, locale)}
            group={bookGroup(book.book_type_info.slug, book.reading_mode ?? "standard")}
            src={value === "auto" ? null : (preview ?? book.cover_url)}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="library-cover-input"
            onChange={(event) => onPick(event.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              <ImageUp className="size-4" aria-hidden />
              {t("upload")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={disabled || !book.has_file || value === "auto"}
              onClick={() => onChange("auto")}
            >
              <RotateCcw className="size-4" aria-hidden />
              {t("useAuto")}
            </Button>
          </div>
          {value !== "keep" && (
            <p className="text-sm font-medium" role="status">
              {t(value === "auto" ? "pendingAuto" : "pendingImage")}
            </p>
          )}
          <p className="text-muted text-sm">{t("hint")}</p>
          {invalid && (
            <p role="alert" className="text-danger text-sm">
              {t("invalid")}
            </p>
          )}
          {problem && (
            <p role="alert" className="text-danger text-sm" data-testid="cover-failed">
              {problem}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Kitob ma'lumotlari va mundarija formasi (RHF + Yup); tahrirda muqova va `SaveBar` bilan. */
export function LibraryDetailsForm({
  initial,
  submitLabel,
  onSubmit,
  edit,
}: LibraryDetailsFormProps) {
  const t = useTranslations("admin.library");
  const tf = useTranslations("admin.library.form");
  const te = useTranslations("admin.edit");
  const tc = useTranslations("books");
  const errorText = useAdminErrorText();
  const fieldErrorText = useAdminFieldErrorText();

  const form = useForm<LibraryBookValues>({
    resolver: yupResolver(libraryBookSchema) as unknown as Resolver<LibraryBookValues>,
    defaultValues: initial,
  });
  const { register, control, handleSubmit, setError, getValues, reset, clearErrors, formState } =
    form;
  const chapters = useFieldArray({ control, name: "chapters" });
  const { errors, isSubmitting, isDirty, dirtyFields } = formState;
  const rootError = errors.root?.message;
  const [cover, setCover] = useState<LibraryCoverChoice>("keep");
  const [coverProblem, setCoverProblem] = useState<string | null>(null);

  const dirtyCount = countDirtyGroups(dirtyFields, LIBRARY_GROUPS) + (cover === "keep" ? 0 : 1);
  const onDirtyChange = edit?.onDirtyChange;
  useEffect(() => {
    onDirtyChange?.(dirtyCount > 0);
  }, [dirtyCount, onDirtyChange]);

  const message = (error: { type?: string; message?: string } | undefined) =>
    error?.type === "server"
      ? error.message
      : error?.message && tf.has(error.message)
        ? tf(error.message)
        : undefined;

  const locale = useLocale() as Locale;
  const types = useQuery(libraryQueries.types());
  const typeOptions: SelectOption[] = (types.data ?? [])
    .filter((type) => type.is_active || type.id === initial.bookType)
    .map((type) => ({ value: type.id, label: getLocalized(type.name, locale) }));
  const modeOptions: SelectOption[] = READING_MODES.map((value) => ({
    value,
    label: tf(`readingModes.${value}`),
  }));
  const gradeOptions: SelectOption[] = [
    { value: "", label: tf("noGrade") },
    ...GRADES.map((grade) => ({ value: String(grade), label: tc("gradeLabel", { grade }) })),
  ];
  const languageOptions: SelectOption[] = BOOK_LANGUAGES.map((value) => ({
    value,
    label: tc(`languages.${value}`),
  }));

  const submit = handleSubmit(async (values) => {
    try {
      if (!edit) {
        await onSubmit?.(toPayload(values));
        return;
      }
      const result = await edit.onSave(isDirty ? toPayload(values) : null, cover);
      reset(values);
      if (result.status === "cover_failed") {
        // Ma'lumot saqlandi; muqova tanlovi o'zgarish bo'lib qoladi — qayta «Saqlash» faqat uni yuboradi.
        setCoverProblem(te("coverFailed", { error: errorText(result.error) }));
      } else {
        setCover("keep");
        setCoverProblem(null);
      }
    } catch (error) {
      const fields = Object.entries(SERVER_FIELDS)
        .map(([name, key]) => [name, fieldErrorText(error, key)] as const)
        .filter((entry): entry is readonly [keyof typeof SERVER_FIELDS, string] => !!entry[1]);
      for (const [name, text] of fields) setError(name, { type: "server", message: text });
      if (fields.length === 0) setError("root", { message: errorText(error) });
    }
  });

  const discard = () => {
    reset();
    clearErrors();
    setCover("keep");
    setCoverProblem(null);
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-6"
      data-testid={edit ? "library-form" : undefined}
    >
      <section aria-labelledby="library-details" className={CARD}>
        <h2 id="library-details" className="font-semibold">
          {tf("details")}
        </h2>
        <Input
          label={tf("titleLabel")}
          maxLength={255}
          autoComplete="off"
          aria-required
          hint={tf("requiredHint")}
          error={message(errors.title)}
          {...register("title")}
        />
        <Input
          label={tf("authorLabel")}
          maxLength={255}
          autoComplete="off"
          error={message(errors.author)}
          {...register("author")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="bookType"
            render={({ field }) => (
              <Select
                label={tf("typeLabel")}
                hint={tf("typeHint")}
                searchable={false}
                options={typeOptions}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
          <Controller
            control={control}
            name="readingMode"
            render={({ field }) => (
              <Select
                label={tf("readingModeLabel")}
                searchable={false}
                options={modeOptions}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="grade"
            render={({ field }) => (
              <Select
                label={tf("gradeLabel")}
                searchable={false}
                options={gradeOptions}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
          <Controller
            control={control}
            name="language"
            render={({ field }) => (
              <Select
                label={tf("languageLabel")}
                searchable={false}
                options={languageOptions}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
        </div>
        <Textarea
          label={tf("descriptionLabel")}
          rows={5}
          maxLength={4000}
          error={message(errors.description)}
          {...register("description")}
        />
      </section>

      {edit && (
        <CoverField
          book={edit.book}
          value={cover}
          onChange={(next) => {
            setCover(next);
            setCoverProblem(null);
          }}
          problem={coverProblem}
          disabled={isSubmitting}
        />
      )}

      <section aria-labelledby="library-chapters" className={CARD}>
        <h2 id="library-chapters" className="font-semibold">
          {t("chapters.title")}
        </h2>
        {chapters.fields.length === 0 && (
          <p className="text-muted text-sm">{t("chapters.empty")}</p>
        )}
        <ul className="flex flex-col gap-3">
          {chapters.fields.map((field, index) => (
            <li
              key={field.id}
              className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-start gap-2"
            >
              <Input
                aria-label={t("chapters.titleLabel")}
                placeholder={t("chapters.titleLabel")}
                maxLength={200}
                error={message(errors.chapters?.[index]?.title)}
                {...register(`chapters.${index}.title`)}
              />
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label={t("chapters.pageLabel")}
                placeholder={t("chapters.pageLabel")}
                error={message(errors.chapters?.[index]?.page)}
                {...register(`chapters.${index}.page`)}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("chapters.remove")}
                onClick={() => chapters.remove(index)}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => chapters.append({ title: "", page: 1 })}
        >
          <Plus className="size-4" aria-hidden />
          {t("chapters.add")}
        </Button>
        <ChaptersBulkInput
          disabled={isSubmitting}
          hint={t("chapters.bulkHint")}
          placeholder={t("chapters.bulkPlaceholder")}
          onApply={(rows) => chapters.replace(appendBulkChapters(getValues("chapters"), rows))}
        />
      </section>

      {edit ? (
        <SaveBar
          count={dirtyCount}
          saving={isSubmitting}
          onSave={() => void submit()}
          onReset={discard}
          error={rootError}
        />
      ) : (
        <>
          {rootError && (
            <p role="alert" className="text-danger text-sm">
              {rootError}
            </p>
          )}
          <div>
            <Button type="submit" loading={isSubmitting}>
              {submitLabel}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
