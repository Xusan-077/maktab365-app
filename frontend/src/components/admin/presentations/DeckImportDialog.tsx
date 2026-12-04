"use client";

import { useState } from "react";
import { FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Textarea } from "@/components/ui/Textarea";
import { getPresentationsAdminApi } from "@/lib/presentations/admin-api";
import { parseJson, type DeckImportPreview } from "@/lib/presentations/editor";
import { groupErrors } from "@/lib/presentations/editor-errors";
import type { SlideType } from "@/lib/presentations/types";
import { CheckResults } from "./CheckResults";

/** Xom JSON'dagi slayd turi (xatolar sarlavhasi uchun; tekshirilmagan ma'lumot). */
function rawSlideType(deck: unknown, index: number): SlideType | undefined {
  const slides = Array.isArray(deck) ? deck : (deck as { slides?: unknown } | null)?.slides;
  const slide = Array.isArray(slides)
    ? (slides[index] as { type?: unknown } | undefined)
    : undefined;
  return typeof slide?.type === "string" ? (slide.type as SlideType) : undefined;
}

export interface DeckImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Faqat xatosiz natija qo'llanadi (qoralamaga; saqlash alohida). */
  onApply: (preview: DeckImportPreview) => void;
}

/** JSON import: matn yoki fayl → sintaksis → backend tekshiruvi (nashr qoidalari) → qo'llash. */
export function DeckImportDialog({ open, onOpenChange, onApply }: DeckImportDialogProps) {
  const t = useTranslations("deckEditor");
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<unknown>(null);
  const [preview, setPreview] = useState<DeckImportPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const reset = (next = "") => {
    setText(next);
    setPreview(null);
    setError(null);
  };

  const close = (value: boolean) => {
    if (!value) reset();
    onOpenChange(value);
  };

  const check = async () => {
    setPreview(null);
    setError(null);
    if (!text.trim()) {
      setError(t("import.empty"));
      return;
    }
    const json = parseJson(text);
    if (!json.ok) {
      setError(t("errors.invalid_json"));
      return;
    }
    setParsed(json.value);
    setChecking(true);
    try {
      setPreview(await getPresentationsAdminApi().importPreview(json.value));
    } catch {
      setError(t("errors.generic"));
    } finally {
      setChecking(false);
    }
  };

  const grouped = groupErrors(preview?.errors);

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t("import.title")}
      description={t("import.description")}
      className="sm:max-w-2xl"
    >
      <div className="flex flex-col gap-4">
        <label className="text-link inline-flex cursor-pointer items-center gap-2 self-start text-sm font-medium">
          <FileUp className="size-4" aria-hidden />
          {t("import.file")}
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            data-testid="import-file"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) reset(await file.text());
            }}
          />
        </label>
        <Textarea
          label={t("import.text")}
          value={text}
          rows={10}
          spellCheck={false}
          className="font-mono text-xs"
          onChange={(event) => reset(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        {preview &&
          (preview.valid ? (
            <p role="status" className="text-success text-sm font-medium">
              {t("import.valid", { count: preview.slide_count })} · {t("import.replaceWarning")}
            </p>
          ) : (
            <>
              <CheckResults errors={grouped} slideType={(index) => rawSlideType(parsed, index)} />
              <p className="text-muted text-sm">{t("import.invalid")}</p>
            </>
          ))}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => void check()} loading={checking}>
            {t("import.check")}
          </Button>
          <Button
            disabled={!preview?.valid}
            onClick={() => {
              if (!preview?.valid) return;
              onApply(preview);
              close(false);
            }}
          >
            {t("import.apply")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
