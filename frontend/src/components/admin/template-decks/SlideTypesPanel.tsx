"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, FileInput } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { limitSummary } from "@/lib/template-decks/design";
import { deckQueries } from "@/lib/template-decks/queries";
import type { SlideTypeInfo } from "@/lib/template-decks/types";
import { QueryError } from "../QueryError";
import { SlideSample } from "./SlideSample";

const pretty = (value: unknown) => JSON.stringify(value, null, 2);

function useCopy() {
  const { toast } = useToast();
  const t = useTranslations("templateDecks.admin.slideTypes");
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((current) => (current === key ? null : current)), 2000);
    } catch {
      toast({ variant: "error", title: t("copyFailed") });
    }
  };
  return { copied, copy };
}

function CopyButton({
  id,
  text,
  copied,
  onCopy,
}: {
  id: string;
  text: string;
  copied: string | null;
  onCopy: (id: string, text: string) => void;
}) {
  const t = useTranslations("templateDecks.admin.slideTypes");
  const done = copied === id;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="gap-1.5"
      onClick={() => onCopy(id, text)}
      data-testid={`copy-${id}`}
    >
      {done ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      {done ? t("copied") : t("copy")}
    </Button>
  );
}

function TypeCard({
  item,
  copied,
  onCopy,
}: {
  item: SlideTypeInfo;
  copied: string | null;
  onCopy: (id: string, text: string) => void;
}) {
  const t = useTranslations("templateDecks.admin.slideTypes");
  return (
    <li
      className="border-border bg-surface flex min-w-0 flex-col gap-2 rounded-xl border p-3"
      data-testid="slide-type"
    >
      <SlideSample sample={item.sample} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-mono font-semibold">{item.type}</h4>
        <CopyButton id={item.type} text={pretty(item.sample)} copied={copied} onCopy={onCopy} />
      </div>
      {t.has(`about.${item.type}` as never) && (
        <p className="text-muted text-xs">{t(`about.${item.type}` as never)}</p>
      )}
      <ul className="flex flex-wrap gap-1.5 text-xs">
        {item.fields.map((field) => {
          const limit = limitSummary(field);
          return (
            <li key={field.path} className="bg-subtle rounded-md px-2 py-0.5">
              <span className="font-mono">{field.path}</span>{" "}
              <span className="text-muted">
                {t(`limit.${limit.kind}`, { min: limit.min, max: limit.max })}
                {field.required ? "" : ` · ${t("optional")}`}
              </span>
            </li>
          );
        })}
      </ul>
      <details className="text-xs">
        <summary className="text-muted cursor-pointer font-semibold">{t("json")}</summary>
        <pre className="bg-subtle mt-1 max-h-48 overflow-auto rounded-lg p-2 leading-relaxed">
          {pretty(item.sample)}
        </pre>
      </details>
    </li>
  );
}

/**
 * «Namuna JSON»: yangi tizim type'lari (server registry'si) — har biri namunaning slayd ko'rinishi
 * (`SlideSample`, oddiy React/CSS), maydon chegaralari va ochiladigan JSON bilan; JSON nusxalanadi,
 * to'liq namuna taqdimotni formaga qo'yish mumkin.
 */
export function SlideTypesPanel({ onInsert }: { onInsert?: (text: string) => void }) {
  const t = useTranslations("templateDecks.admin.slideTypes");
  const types = useQuery(deckQueries.slideTypes());
  const { copied, copy } = useCopy();

  return (
    <details className="border-border rounded-xl border" data-testid="slide-types">
      <summary className="cursor-pointer px-4 py-3 font-semibold">{t("title")}</summary>
      <div className="flex flex-col gap-3 border-t px-4 py-3">
        {types.isPending && <Skeleton className="h-40 rounded-xl" />}
        {types.isError && <QueryError error={types.error} onRetry={() => void types.refetch()} />}
        {types.data && (
          <>
            <p className="text-muted text-sm">
              {t("rules", {
                min: types.data.min_slides,
                max: types.data.max_slides,
                first: types.data.first,
                last: types.data.last,
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyButton
                id="sample-deck"
                text={pretty(types.data.sample_deck)}
                copied={copied}
                onCopy={(id, text) => void copy(id, text)}
              />
              {onInsert && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => onInsert(pretty(types.data.sample_deck))}
                  data-testid="insert-sample-deck"
                >
                  <FileInput className="size-4" aria-hidden="true" />
                  {t("insert")}
                </Button>
              )}
            </div>
            <ul className="grid gap-3 lg:grid-cols-2">
              {types.data.types.map((item) => (
                <TypeCard
                  key={item.type}
                  item={item}
                  copied={copied}
                  onCopy={(id, text) => void copy(id, text)}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </details>
  );
}
