"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  Download,
  FileSliders,
  Move,
  Pencil,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { OverflowMenu, type OverflowMenuItem } from "@/components/ui/OverflowMenu";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/hooks/useToast";
import { canDelete } from "@/lib/admin/permissions";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { customizedTypes, LAYOUT_TYPES } from "@/lib/presentations/slide-renderer/layout";
import { PPTX_LAYOUTS } from "@/lib/template-decks/pptx";
import { deckKeys } from "@/lib/template-decks/queries";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { cn } from "@/lib/utils/cn";
import type { LocalizedText } from "@/types/i18n";
import { useAdminIdentity } from "../AdminRoleProvider";
import { ConfirmDialog } from "../ConfirmDialog";
import { useAdminErrorText } from "../useAdminErrorText";
import { TABLE_HEAD, TableFrame } from "@/components/admin/TableFrame";

const LAYOUT_COUNT = Object.keys(PPTX_LAYOUTS).length;

/** Shablon nomini o'zgartirish dialogi (har qanday turdagi shablon uchun). */
function RenameDialog({
  template,
  open,
  onOpenChange,
}: {
  template: PptxTemplate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("templateDecks.admin.templates.pptx");
  const tc = useTranslations("admin.common");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const [name, setName] = useState(template.name);
  const trimmed = name.trim();

  const rename = useMutation({
    mutationFn: () => getTemplateDecksAdminApi().renameTemplate(template.id, trimmed),
    onSuccess: async () => {
      onOpenChange(false);
      toast({ variant: "success", title: t("renamed") });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t("renameTitle")}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed && trimmed !== template.name) rename.mutate();
        }}
      >
        <Input
          label={t("renameLabel")}
          value={name}
          maxLength={120}
          autoFocus
          onChange={(event) => {
            setName(event.target.value);
            rename.reset();
          }}
          error={!trimmed ? t("renameEmpty") : rename.isError ? errorText(rename.error) : undefined}
          data-testid="pptx-rename-input"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {tc("cancel")}
          </Button>
          <Button
            type="submit"
            loading={rename.isPending}
            disabled={!trimmed || trimmed === template.name}
          >
            {tc("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Yuklangan PPTX shablon kartasi (kod shablonlari bilan bitta to'rda). */
export function PptxTemplateCard({
  template,
  subjectTitle,
}: {
  template: PptxTemplate;
  subjectTitle?: LocalizedText;
}) {
  const t = useTranslations("templateDecks.admin.templates.pptx");
  const tt = useTranslations("templateDecks.admin.templates");
  const locale = useLocale() as Locale;
  const { role } = useAdminIdentity();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const [confirm, setConfirm] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const design = template.kind === "design" ? template.design : null;

  const remove = useMutation({
    mutationFn: () => getTemplateDecksAdminApi().removeTemplate(template.id),
    onSuccess: async () => {
      setConfirm(false);
      toast({ variant: "success", title: t("deleted") });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
  });

  const setBase = useMutation({
    mutationFn: () =>
      getTemplateDecksAdminApi().setBaseLayout(template.id, !template.is_base_layout),
    onSuccess: async (next) => {
      toast({
        variant: "success",
        title: next.is_base_layout ? t("base.set") : t("base.unset"),
        description: template.name,
      });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  const rerender = useMutation({
    mutationFn: () => getTemplateDecksAdminApi().rerenderTemplateDecks(template.id),
    onSuccess: async ({ queued }) => {
      toast({
        variant: "success",
        title: t("rerender.done", { count: queued }),
        description: template.name,
      });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  const autofilled = template.layout_fill === "auto";
  const filling = template.layout_fill === "pending";

  const subject = subjectTitle ? getLocalized(subjectTitle, locale) : template.subject;
  const inUse = template.deck_count > 0;
  const customized = customizedTypes(template.slide_layouts).length;

  const menu: OverflowMenuItem[] = [
    ...(design && (template.is_base_layout || customized > 0)
      ? [
          {
            id: "base",
            label: template.is_base_layout ? t("base.unsetAction") : t("base.setAction"),
            icon: <Star className="size-4" />,
            onSelect: () => setBase.mutate(),
            testId: "pptx-set-base",
          },
        ]
      : []),
    ...(design && inUse
      ? [
          {
            id: "rerender",
            label: t("rerender.action"),
            icon: <RefreshCw className="size-4" />,
            onSelect: () => rerender.mutate(),
            testId: "pptx-rerender",
          },
        ]
      : []),
    ...(template.file_url
      ? [
          {
            id: "download",
            label: t("download"),
            icon: <Download className="size-4" />,
            href: template.file_url,
            testId: "pptx-download",
          },
        ]
      : []),
    {
      id: "rename",
      label: t("rename"),
      icon: <Pencil className="size-4" />,
      onSelect: () => setRenaming(true),
      testId: "pptx-rename",
    },
    ...(canDelete(role)
      ? [
          {
            id: "delete",
            label: t("delete"),
            icon: <Trash2 className="size-4" />,
            onSelect: () => setConfirm(true),
            danger: true,
            testId: "pptx-delete",
          },
        ]
      : []),
  ];

  return (
    <article
      className="border-border bg-surface flex min-w-0 flex-col gap-3 rounded-xl border p-3"
      data-testid="pptx-template-card"
    >
      <div className="border-border bg-primary-soft text-primary-soft-foreground relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border">
        {template.preview_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- R2/S3 ommaviy URL
          <img
            src={template.preview_url}
            alt={t("previewAlt", { name: template.name })}
            loading="lazy"
            className="size-full object-cover"
            data-testid="pptx-preview"
          />
        ) : (
          <FileSliders className="size-10" aria-hidden="true" />
        )}
        <Badge
          variant={design ? "primary" : "neutral"}
          className="absolute top-2 right-2 shadow-sm"
          data-testid="pptx-kind"
        >
          {design ? t("kindDesign") : t("kindLegacy")}
        </Badge>
        {template.is_base_layout && (
          <Badge
            variant="accent"
            className="absolute top-2 left-2 gap-1 shadow-sm"
            data-testid="pptx-base"
          >
            <Star className="size-3" aria-hidden="true" />
            {t("base.badge")}
          </Badge>
        )}
      </div>
      <header className="flex min-w-0 flex-col gap-0.5">
        <h2 className="font-bold [overflow-wrap:anywhere]">{template.name}</h2>
        <p className="text-muted text-sm">{tt("forSubject", { subject })}</p>
      </header>
      <p className="text-muted text-xs">
        {design
          ? design.mode === "slides"
            ? t("fromSlides", {
                title: design.title_slide ?? 1,
                content: design.content_slide ?? 2,
              })
            : t("fromLayouts")
          : t("layouts", { count: Object.keys(template.layouts).length || LAYOUT_COUNT })}{" "}
        · {t("decks", { count: template.deck_count })}
      </p>
      {design && (
        <dl className="text-muted grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          <dt>{t("tone")}</dt>
          <dd>
            {t(`tones.${design.text_tone.title}`)} / {t(`tones.${design.text_tone.content}`)}
          </dd>
          {design.accent && (
            <>
              <dt>{t("accent")}</dt>
              <dd className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="border-border inline-block size-3.5 rounded border"
                  style={{ backgroundColor: `#${design.accent}` }}
                />
                <span className="font-mono">#{design.accent}</span>
              </dd>
            </>
          )}
        </dl>
      )}
      {template.html_theme && (
        <p className="text-muted flex items-center gap-2 text-xs" data-testid="pptx-layout-status">
          <span
            aria-hidden="true"
            className={cn("size-2 rounded-full", customized > 0 ? "bg-primary-600" : "bg-border")}
          />
          {customized > 0
            ? t("layoutStatus", { count: customized, total: LAYOUT_TYPES.length })
            : t("layoutNone")}
        </p>
      )}
      {(autofilled || filling) && (
        <p
          role="status"
          className="bg-primary-50 text-primary-700 flex gap-2 rounded-lg p-2 text-xs"
          data-testid="pptx-autofill"
        >
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {filling ? t("autofill.pending") : t("autofill.done")}
        </p>
      )}
      {template.missing_fonts.length > 0 && (
        <p className="bg-accent-soft text-accent-soft-foreground flex gap-2 rounded-lg p-2 text-xs">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t("fontsWarn", { fonts: template.missing_fonts.join(", ") })}
        </p>
      )}
      <div className="mt-auto flex items-center justify-between gap-2">
        {template.html_theme ? (
          <Link
            href={`${ADMIN_ROUTES.templateLayout}?shablon=${template.id}`}
            className={buttonVariants({
              variant: autofilled ? "primary" : "secondary",
              size: "sm",
              className: "gap-1.5",
            })}
            data-testid="pptx-layout"
          >
            <Move className="size-4" aria-hidden="true" />
            {t("templateLayout")}
          </Link>
        ) : (
          <span />
        )}
        <OverflowMenu
          items={menu}
          label={t("more", { name: template.name })}
          busy={setBase.isPending || rerender.isPending}
          placement="top"
          testId="pptx-more"
        />
      </div>
      {renaming && <RenameDialog template={template} open={renaming} onOpenChange={setRenaming} />}
      <ConfirmDialog
        open={confirm}
        onOpenChange={(open) => {
          setConfirm(open);
          if (!open) remove.reset();
        }}
        title={inUse ? t("cannotDeleteTitle") : t("deleteTitle")}
        description={inUse ? t("inUse") : t("deleteText", { name: template.name })}
        confirmLabel={inUse ? t("understood") : t("delete")}
        acknowledge={inUse}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
        onConfirm={() => (inUse ? setConfirm(false) : remove.mutate())}
      />
    </article>
  );
}

/**
 * «PPTX shablonni qanday tayyorlash»: oddiy tilda qadamlar, maketlar jadvali va maslahatlar.
 * Yig'ilgan; hali shablon yo'q bo'lsa (`defaultOpen`) ochiq turadi.
 */
export function PptxGuide({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const t = useTranslations("templateDecks.admin.templates.pptx.how");
  const steps = ["step1", "step2", "step3", "step4", "step5"] as const;
  const tips = ["tip1", "tip2", "tip3", "tip4"] as const;
  return (
    <details open={defaultOpen} className="group border-border bg-surface rounded-xl border">
      <summary className="hover:bg-subtle flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg font-bold">{t("title")}</h2>
        <ChevronDown
          className="text-muted size-5 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="text-muted text-sm">{t("lead")}</p>
        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => (
            <li
              key={step}
              className="border-border bg-surface flex min-w-0 gap-3 rounded-xl border p-4"
            >
              <span className="bg-primary-600 grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white">
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="font-semibold">{t(step)}</h3>
                <p className="text-muted text-sm [overflow-wrap:anywhere]">{t(`${step}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>

        <details className="flex flex-col gap-2">
          <summary className="cursor-pointer font-semibold">{t("tableTitle")}</summary>
          <p className="text-muted mt-2 text-sm">{t("legacyLead")}</p>
          <TableFrame className="mt-2" tabIndex={0}>
            <table className="w-full text-left text-sm" data-testid="pptx-rules">
              <thead className={TABLE_HEAD}>
                <tr>
                  <th className="px-3 py-2 font-semibold">{t("colLayout")}</th>
                  <th className="px-3 py-2 font-semibold">{t("colRequired")}</th>
                  <th className="px-3 py-2 font-semibold">{t("colOptional")}</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(PPTX_LAYOUTS).map(([layout, rule]) => (
                  <tr key={layout} className="border-border border-t align-top">
                    <td className="px-3 py-2 font-mono font-semibold">{layout}</td>
                    <td className="px-3 py-2 font-mono text-xs leading-relaxed">
                      {rule.required.join(", ")}
                    </td>
                    <td className="text-muted px-3 py-2 font-mono text-xs">
                      {rule.optional.join(", ") || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableFrame>
        </details>

        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">{t("tipsTitle")}</h3>
          <ul className="text-muted flex list-disc flex-col gap-1 pl-5 text-sm">
            {tips.map((tip) => (
              <li key={tip}>{t(tip)}</li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}
