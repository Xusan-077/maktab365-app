"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { getIn, moveItem, removeItem, type Path } from "@/lib/presentations/editor";
import { pathKey, type ErrorMap } from "@/lib/presentations/editor-errors";
import type { Slide } from "@/lib/presentations/types";
import { cn } from "@/lib/utils/cn";

interface SlideEditorContextValue {
  slide: Slide;
  /** Shu slayddagi xatolar (yo'l slaydga nisbatan: `questions.1.answer`). */
  errors: ErrorMap;
  update: (path: Path, value: unknown) => void;
}

const SlideEditorContext = createContext<SlideEditorContextValue | null>(null);

export const SlideEditorProvider = SlideEditorContext.Provider;

export function useSlideEditor(): SlideEditorContextValue {
  const value = useContext(SlideEditorContext);
  if (!value) throw new Error("useSlideEditor SlideEditorProvider ichida ishlatilishi kerak");
  return value;
}

/** Xato kodi → matn (`deckEditor.errors.*`; noma'lum kod — umumiy «Noto'g'ri qiymat»). */
export function useDeckErrorText() {
  const t = useTranslations("deckEditor.errors");
  return (code: string) => (t.has(code) ? t(code) : t("invalid"));
}

/** Maydon nomi: yo'lning oxirgi matnli qismi (`questions.1.answer` → «To'g'ri javob»). */
export function useFieldLabel() {
  const t = useTranslations("deckEditor.fields");
  return (path: Path) => {
    const key = [...path].reverse().find((part): part is string => typeof part === "string");
    return key && t.has(key) ? t(key) : (key ?? "");
  };
}

function useFieldError(path: Path): string | undefined {
  const { errors } = useSlideEditor();
  const text = useDeckErrorText();
  const codes = errors[pathKey(path)];
  return codes?.length ? codes.map(text).join(" · ") : undefined;
}

interface TextFieldProps {
  path: Path;
  label?: ReactNode;
  hint?: ReactNode;
  multiline?: boolean;
  /** Bo'sh qiymat kalitni olib tashlaydi (backend bo'sh satrni `required` deb rad etadi). */
  optional?: boolean;
  maxLength?: number;
  className?: string;
}

export function TextField({
  path,
  label,
  hint,
  multiline,
  optional,
  maxLength,
  className,
}: TextFieldProps) {
  const { slide, update } = useSlideEditor();
  const t = useTranslations("deckEditor.form");
  const fieldLabel = useFieldLabel();
  const error = useFieldError(path);
  const raw = getIn(slide, path);
  const value = typeof raw === "string" ? raw : "";
  const shown = label ?? fieldLabel(path);
  const fullLabel = optional ? (
    <>
      {shown} <span className="text-muted font-normal">({t("optional")})</span>
    </>
  ) : (
    shown
  );
  const onChange = (next: string) =>
    update(path, optional && next.trim() === "" ? undefined : next);
  const common = {
    label: fullLabel,
    hint,
    error,
    value,
    maxLength,
    "data-path": pathKey(path),
    className,
  };
  return multiline ? (
    <Textarea {...common} rows={3} onChange={(event) => onChange(event.target.value)} />
  ) : (
    <Input {...common} onChange={(event) => onChange(event.target.value)} />
  );
}

/** Son: yozish paytida matn mahalliy (`-`, `0.`), yaroqli son bo'lganda yuqoriga yoziladi. */
export function NumberField({
  path,
  label,
  integer,
  hint,
}: {
  path: Path;
  label?: ReactNode;
  integer?: boolean;
  hint?: ReactNode;
}) {
  const { slide, update } = useSlideEditor();
  const fieldLabel = useFieldLabel();
  const error = useFieldError(path);
  const raw = getIn(slide, path);
  const value = typeof raw === "number" && Number.isFinite(raw) ? String(raw) : "";
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  // Tashqi o'zgarish (import, bekor qilish) mahalliy matnni yangilaydi; yozilayotgan `1.` saqlanadi.
  if (value !== seen) {
    setSeen(value);
    if (text === "" || Number(text) !== Number(value)) setText(value);
  }

  return (
    <Input
      label={label ?? fieldLabel(path)}
      hint={hint}
      error={error}
      inputMode={integer ? "numeric" : "decimal"}
      value={text}
      data-path={pathKey(path)}
      onChange={(event) => {
        const next = event.target.value.replace(",", ".");
        setText(next);
        const number = Number(next);
        if (next.trim() !== "" && Number.isFinite(number)) {
          update(path, integer ? Math.trunc(number) : number);
        }
      }}
    />
  );
}

export function BoolField({ path, label }: { path: Path; label?: ReactNode }) {
  const { slide, update } = useSlideEditor();
  const fieldLabel = useFieldLabel();
  return (
    <Switch
      checked={getIn(slide, path) === true}
      onCheckedChange={(checked) => update(path, checked)}
      label={label ?? fieldLabel(path)}
    />
  );
}

export function ChoiceField({
  path,
  label,
  options,
  numeric,
}: {
  path: Path;
  label?: ReactNode;
  options: { value: string; label: string }[];
  numeric?: boolean;
}) {
  const { slide, update } = useSlideEditor();
  const fieldLabel = useFieldLabel();
  const error = useFieldError(path);
  return (
    <Select
      label={label ?? fieldLabel(path)}
      error={error}
      value={String(getIn(slide, path) ?? "")}
      options={options}
      onChange={(next) => update(path, numeric ? Number(next) : next)}
    />
  );
}

/** Butun slayd yoki ro'yxat darajasidagi xato (`too_few`, `too_many_words`…). */
export function PathError({ path }: { path: Path }) {
  const error = useFieldError(path);
  if (!error) return null;
  return (
    <p role="alert" className="text-danger text-sm" data-path={pathKey(path)}>
      {error}
    </p>
  );
}

interface ListFieldProps<T> {
  path: Path;
  label?: ReactNode;
  min: number;
  max: number;
  create: () => T;
  /** Element yo'li bilan chizadi. */
  children: (itemPath: Path, index: number) => ReactNode;
  /** Element sarlavhasi (berilmasa — tartib raqami). */
  itemTitle?: (index: number) => ReactNode;
  /** Ixcham: bitta maydonli elementlar (satrlar ro'yxati). */
  compact?: boolean;
}

/** Ro'yxat: qo'shish (≤ max), olib tashlash (≥ min), tartibni almashtirish. */
export function ListField<T>({
  path,
  label,
  min,
  max,
  create,
  children,
  itemTitle,
  compact,
}: ListFieldProps<T>) {
  const { slide, update } = useSlideEditor();
  const t = useTranslations("deckEditor.form");
  const fieldLabel = useFieldLabel();
  const items = (getIn(slide, path) as T[] | undefined) ?? [];
  const title = label ?? fieldLabel(path);

  return (
    <fieldset className="flex flex-col gap-3" data-path={pathKey(path)}>
      <legend className="mb-2 flex w-full items-baseline justify-between gap-2 text-sm font-semibold">
        <span>{title}</span>
        <span className="text-muted text-xs font-normal tabular-nums">
          {items.length} / {max}
        </span>
      </legend>
      <PathError path={path} />
      <ol className="flex flex-col gap-3">
        {items.map((_, index) => {
          const tools = (
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("moveUp")}
                title={t("moveUp")}
                disabled={index === 0}
                onClick={() => update(path, moveItem(items, index, index - 1))}
              >
                <ArrowUp className="size-4" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("moveDown")}
                title={t("moveDown")}
                disabled={index === items.length - 1}
                onClick={() => update(path, moveItem(items, index, index + 1))}
              >
                <ArrowDown className="size-4" aria-hidden />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("remove")}
                title={t("remove")}
                disabled={items.length <= min}
                onClick={() => update(path, removeItem(items, index))}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          );
          return (
            <li
              key={index}
              className={cn(
                compact
                  ? "flex items-start gap-2"
                  : "border-border bg-subtle/40 flex flex-col gap-3 rounded-xl border p-3",
              )}
            >
              {compact ? (
                <>
                  <div className="min-w-0 flex-1">{children([...path, index], index)}</div>
                  <div className="pt-6">{tools}</div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted text-sm font-semibold tabular-nums">
                      {itemTitle ? itemTitle(index) : t("item", { n: index + 1 })}
                    </span>
                    {tools}
                  </div>
                  {children([...path, index], index)}
                </>
              )}
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={items.length >= max}
        onClick={() => update(path, [...items, create()])}
      >
        <Plus className="size-4" aria-hidden />
        {t("add")}
      </Button>
    </fieldset>
  );
}

/** Satrlar ro'yxati (maqsadlar, bandlar, xulosa). */
export function StringListField({
  path,
  min,
  max,
  label,
  itemLabel,
}: {
  path: Path;
  min: number;
  max: number;
  label?: ReactNode;
  itemLabel?: (index: number) => string;
}) {
  const fieldLabel = useFieldLabel();
  const base = fieldLabel(path);
  return (
    <ListField<string> path={path} label={label} min={min} max={max} create={() => ""} compact>
      {(itemPath, index) => (
        <TextField path={itemPath} label={itemLabel ? itemLabel(index) : `${base} ${index + 1}`} />
      )}
    </ListField>
  );
}

/** Ikki ustunli to'r (kichik ekranda bitta). */
export function FieldRow({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  return (
    <div
      className={cn(
        "grid gap-3",
        cols === 2 && "sm:grid-cols-2",
        cols === 3 && "sm:grid-cols-3",
        cols === 4 && "sm:grid-cols-2 lg:grid-cols-4",
      )}
    >
      {children}
    </div>
  );
}
