"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Select } from "@/components/ui/Select";
import { getPresentationsAdminApi } from "@/lib/presentations/admin-api";
import { SAMPLE_SUBJECTS, type DeckExport, type SampleSubject } from "@/lib/presentations/editor";
import type { PresentationTheme } from "@/lib/presentations/types";

const isSample = (value: string): value is SampleSubject =>
  (SAMPLE_SUBJECTS as readonly string[]).includes(value);

export interface SampleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Joriy fan — namuna tanlovida birinchi. */
  subject: PresentationTheme;
  onLoad: (deck: DeckExport) => void;
}

/** Fan namunasini (13 slayd, nashrga tayyor) qoralamaga yuklash. */
export function SampleDialog({ open, onOpenChange, subject, onLoad }: SampleDialogProps) {
  const t = useTranslations("deckEditor");
  const [choice, setChoice] = useState<SampleSubject>(isSample(subject) ? subject : "math");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      onLoad(await getPresentationsAdminApi().sample(choice));
      onOpenChange(false);
    } catch {
      setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("sample.title")}
      description={t("sample.description")}
    >
      <div className="flex flex-col gap-4">
        <Select
          label={t("sample.subject")}
          value={choice}
          options={SAMPLE_SUBJECTS.map((value) => ({ value, label: t(`themes.${value}`) }))}
          onChange={(value) => {
            if (isSample(value)) setChoice(value);
          }}
        />
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={() => void load()} loading={loading}>
            {t("sample.load")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
