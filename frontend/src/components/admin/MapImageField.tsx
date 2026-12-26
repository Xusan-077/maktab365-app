"use client";

import { useId, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { getAdminApi } from "@/lib/admin/api";
import type { ChapterRow } from "@/lib/admin/chapters";

export interface MapImageFieldProps {
  row: ChapterRow;
  position: string;
  disabled?: boolean;
  onChange: (patch: Pick<ChapterRow, "mapImage" | "mapImageUrl">) => void;
}

/** Kitob xaritasidagi karta foni: rasm darhol yuklanadi, mundarija bilan birga saqlanadi. */
export function MapImageField({ row, position, disabled, onChange }: MapImageFieldProps) {
  const t = useTranslations("admin.toc.mapImage");
  const inputId = useId();
  const [phase, setPhase] = useState<"idle" | "uploading" | "error">("idle");
  const busy = disabled || phase === "uploading";

  async function upload(file: File) {
    setPhase("uploading");
    try {
      const { path, url } = await getAdminApi().upload(file, "image");
      onChange({ mapImage: path, mapImageUrl: url });
      setPhase("idle");
    } catch {
      setPhase("error");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {row.mapImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- kichik admin eskizi
        <img src={row.mapImageUrl} alt={t("label")} className="h-9 w-14 rounded-md object-cover" />
      )}
      <label
        htmlFor={inputId}
        className="text-link inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-medium has-[:disabled]:opacity-50 sm:min-h-8"
      >
        <ImagePlus className="size-4" aria-hidden />
        {row.mapImageUrl ? t("replace") : t("label")}
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          aria-label={t("add", { n: position })}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {row.mapImageUrl && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onChange({ mapImage: "", mapImageUrl: null })}
          className="text-muted hover:text-danger inline-flex min-h-11 items-center gap-1.5 sm:min-h-8"
        >
          <Trash2 className="size-4" aria-hidden />
          {t("remove")}
        </button>
      )}
      {phase === "error" && (
        <p role="alert" className="text-danger">
          {t("error")}
        </p>
      )}
    </div>
  );
}
