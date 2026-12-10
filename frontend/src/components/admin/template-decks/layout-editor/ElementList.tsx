"use client";

import { AlertTriangle, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ElementDef, ElementLayout } from "@/lib/presentations/slide-renderer/layout";
import { cn } from "@/lib/utils/cn";
import { elementLabel } from "./labels";
import { Button } from "@/components/ui/Button";

/** Elementlar (qatlamlar): tanlash, yashirish/ko'rsatish; ustiga olib borilsa sahnada yoritiladi. */
export function ElementList({
  defs,
  layouts,
  selected,
  onSelect,
  onToggleVisible,
  onHover,
  problems,
}: {
  defs: ElementDef[];
  layouts: Record<string, ElementLayout>;
  selected: string | null;
  onSelect: (key: string) => void;
  onToggleVisible: (key: string) => void;
  onHover: (key: string | null) => void;
  /** Matn rangi kontrasti past elementlar. */
  problems?: ReadonlySet<string>;
}) {
  const t = useTranslations("slideRenderer.layout");
  return (
    <ul className="flex flex-col gap-0.5" data-testid="layer-list">
      {defs.map((def) => {
        const layout = layouts[def.key];
        const active = selected === def.key;
        const label = elementLabel(t, def);
        return (
          <li
            key={def.key}
            onMouseEnter={() => onHover(def.key)}
            onMouseLeave={() => onHover(null)}
            className={cn(
              "flex items-center rounded-lg transition-colors",
              active ? "bg-primary-50" : "hover:bg-subtle",
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(def.key)}
              aria-pressed={active}
              data-testid={`layer-${def.key}`}
              className={cn(
                "flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-sm font-semibold",
                active && "text-primary-700",
                !layout.visible && "text-muted line-through",
              )}
            >
              <span className="truncate">{label}</span>
              {problems?.has(def.key) && (
                <AlertTriangle
                  className="text-danger size-4 shrink-0"
                  aria-label={t("contrast.element")}
                  data-testid={`layer-contrast-${def.key}`}
                />
              )}
            </button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleVisible(def.key)}
              aria-label={`${layout.visible ? t("hide") : t("show")}: ${label}`}
              data-testid={`layer-visible-${def.key}`}
              className="text-muted hover:text-foreground shrink-0 hover:bg-transparent motion-safe:active:scale-100"
            >
              {layout.visible ? (
                <Eye className="size-4" aria-hidden="true" />
              ) : (
                <EyeOff className="size-4" aria-hidden="true" />
              )}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
