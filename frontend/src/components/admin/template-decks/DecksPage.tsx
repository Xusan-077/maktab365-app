"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { DeckListParams } from "@/lib/admin/deck-list";
import type { DeckAdmin } from "@/lib/template-decks/types";
import { ConfirmDialog } from "../ConfirmDialog";
import { DeckForm, type DeckSourceKind } from "./DeckForm";
import { DeckList } from "./DeckList";
import { DeckPreviewDialog } from "./DeckPreviewDialog";
import { DeckTypePicker } from "./DeckTypePicker";

/** Modal sessiyasi: `source: null` — tur tanlash qadami. `key` formani yangidan boshlaydi. */
interface Session {
  key: number;
  source: DeckSourceKind | null;
  editing: DeckAdmin | null;
}

/** Kiritilganlarni tashlab yuboradigan amal (tasdiqdan keyin bajariladi). */
type Pending = { kind: "discard" } | { kind: "back" } | { kind: "edit"; deck: DeckAdmin };

/**
 * Admin «Taqdimotlar» bo'limi: filtrli ro'yxat, ko'rish oynasi va «Taqdimot qo'shish» tugmasi. Tugma modalni ochadi:
 * 1) tur (shablon | PDF) → 2) forma. Modal yopilsa qoralama saqlanib turadi (tugma uni qayta ochadi);
 * kiritilgan narsa tashlab yuborilishidan oldin so'raladi.
 */
export function DecksPage({
  nav,
  params = {},
  onParamsChange = () => undefined,
}: {
  /** Bo'limlar tablari (`DecksAdminView`). */
  nav?: ReactNode;
  params?: DeckListParams;
  onParamsChange?: (next: DeckListParams) => void;
}) {
  const t = useTranslations("templateDecks.admin.decks");
  const tf = useTranslations("templateDecks.admin.add.form");
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [previewing, setPreviewing] = useState<DeckAdmin | null>(null);

  const start = (source: DeckSourceKind | null, editing: DeckAdmin | null = null) => {
    setDirty(false);
    setSession({ key: Date.now(), source, editing });
    setOpen(true);
  };

  const add = () => {
    // Yopilgan yangi qoralama bo'lsa — davom ettiriladi.
    if (session && !session.editing && session.source && dirty) setOpen(true);
    else start(null);
  };

  const edit = (deck: DeckAdmin) => {
    if (dirty && session?.editing?.id !== deck.id) setPending({ kind: "edit", deck });
    else start(deck.source === "pdf" ? "pdf" : "json", deck);
  };

  const finish = () => {
    setOpen(false);
    setSession(null);
    setDirty(false);
  };

  const confirmPending = () => {
    const action = pending;
    setPending(null);
    if (!action) return;
    if (action.kind === "edit") start(action.deck.source === "pdf" ? "pdf" : "json", action.deck);
    else if (action.kind === "back") start(null);
    else finish();
  };

  const onDirtyChange = useCallback((value: boolean) => setDirty(value), []);

  const source = session?.source ?? null;
  const editing = session?.editing ?? null;
  const typeLabel = source === "pdf" ? tf("sourcePdf") : tf("sourceJson");
  const title = editing
    ? t("editTitle", { topic: editing.topic })
    : source
      ? t("newTitle", { type: typeLabel })
      : t("typeTitle");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("lead")}
        action={
          <Button onClick={add} className="gap-2" data-testid="deck-add">
            <Plus className="size-4" aria-hidden="true" />
            {t("add")}
          </Button>
        }
      />
      {nav}
      <DeckList
        params={params}
        onParamsChange={onParamsChange}
        editingId={open ? (editing?.id ?? null) : null}
        onEdit={edit}
        onPreview={setPreviewing}
      />
      <DeckPreviewDialog
        deck={previewing}
        onClose={() => setPreviewing(null)}
        onEdit={(deck) => {
          setPreviewing(null);
          edit(deck);
        }}
      />

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={source ? undefined : t("typeLead")}
        className={source ? "sm:max-w-3xl" : "sm:max-w-2xl"}
      >
        {session && !source && <DeckTypePicker onPick={(picked) => start(picked)} />}
        {session && source && (
          <div className="flex flex-col gap-4">
            {!editing && (
              <Button
                variant="ghost"
                size="sm"
                className="-ml-2 gap-1.5 self-start"
                onClick={() => (dirty ? setPending({ kind: "back" }) : start(null))}
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                {t("changeType")}
              </Button>
            )}
            <DeckForm
              key={session.key}
              source={source}
              editing={editing}
              onSaved={finish}
              onCancel={() => (dirty ? setPending({ kind: "discard" }) : finish())}
              onDirtyChange={onDirtyChange}
            />
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(value) => !value && setPending(null)}
        title={t("discardTitle")}
        description={t("discardText")}
        confirmLabel={t("discardConfirm")}
        onConfirm={confirmPending}
      />
    </>
  );
}
