"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useUploadTeacherPresentation } from "@/hooks/useTeacherPresentationMutations";
import { useToast } from "@/hooks/useToast";
import { TEACHER_PRESENTATION_LIMITS } from "@/lib/teacher-presentations/types";
import { uploadErrorKey } from "./uploadErrors";
import { Spinner } from "@/components/ui/Spinner";

const titleFromFile = (name: string) =>
  name
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .trim()
    .slice(0, TEACHER_PRESENTATION_LIMITS.title);

/** «Taqdimot yuklash»: nom va PDF fayl; yuklash progressi bilan, bekor qilish mumkin. */
export function UploadPresentationDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={<Title />}>
      {open && <Body onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function Title() {
  return useTranslations("teacherPresentations.upload")("title");
}

function Body({ onClose }: { onClose: () => void }) {
  const t = useTranslations("teacherPresentations.upload");
  const { toast } = useToast();
  const upload = useUploadTeacherPresentation();
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const busy = upload.isPending;

  function pick(chosen: File | undefined) {
    if (!chosen) return;
    setError(null);
    if (!/\.pdf$/i.test(chosen.name)) return setError("notPdf");
    if (chosen.size > TEACHER_PRESENTATION_LIMITS.maxBytes) return setError("tooLarge");
    setFile(chosen);
    setTitle((current) => current || titleFromFile(chosen.name));
  }

  function submit() {
    const name = title.trim();
    if (!name) return setError("titleRequired");
    if (!file) return setError("fileRequired");
    setError(null);
    setProgress(0);
    controller.current = new AbortController();
    upload.mutate(
      { title: name, file, onProgress: setProgress, signal: controller.current.signal },
      {
        onSuccess: () => {
          toast({ variant: "success", title: t("done") });
          onClose();
        },
        onError: (failure) => {
          if (failure instanceof DOMException && failure.name === "AbortError") return;
          setError(uploadErrorKey(failure));
        },
      },
    );
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4"
      data-testid="upload-presentation-form"
    >
      <Input
        label={t("name")}
        placeholder={t("namePlaceholder")}
        maxLength={TEACHER_PRESENTATION_LIMITS.title}
        value={title}
        disabled={busy}
        onChange={(event) => setTitle(event.target.value)}
      />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("file")}</span>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          data-testid="presentation-file"
          onChange={(event) => pick(event.target.files?.[0])}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <FileUp className="size-4" aria-hidden />
            {file ? t("replace") : t("choose")}
          </Button>
          {file && <span className="text-muted min-w-0 truncate text-sm">{file.name}</span>}
        </div>
        <p className="text-muted text-xs">{t("hint")}</p>
      </div>

      {busy && <ProgressBar value={Math.round(progress * 100)} label={t("progress")} showValue />}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {t(`errors.${error}`)}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            controller.current?.abort();
            onClose();
          }}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner className="size-4" />}
          {busy ? t("uploading") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
