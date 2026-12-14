"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface LevelTabItem<T extends string = string> {
  id: T;
  label: string;
  icon: LucideIcon;
}

const KEYS: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (i, n) => (i + 1) % n,
  ArrowLeft: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_i, n) => n - 1,
};

/**
 * Tabletka ko'rinishidagi tablar: faol tab ostida siljiydigan fon (faqat transform), klaviatura bilan.
 * Daraja va reyting sahifalarida.
 */
export function LevelTabBar<T extends string>({
  items,
  value,
  onChange,
  label,
  idBase,
  testIdPrefix = "level-tab",
}: {
  items: LevelTabItem<T>[];
  value: T;
  onChange: (tab: T) => void;
  label: string;
  idBase: string;
  testIdPrefix?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const tab = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (tab) setIndicator({ x: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [value]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = KEYS[event.key];
    if (!move) return;
    event.preventDefault();
    const index = items.findIndex((item) => item.id === value);
    const next = items[move(index, items.length)]!;
    onChange(next.id);
    document.getElementById(`${idBase}-tab-${next.id}`)?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="border-border bg-subtle relative flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-2xl border p-1"
    >
      {indicator && (
        <span
          aria-hidden
          className="level-tab-indicator bg-surface border-border absolute top-1 bottom-1 left-0 rounded-xl border shadow-sm"
          style={{ width: indicator.width, transform: `translateX(${indicator.x}px)` }}
        />
      )}
      {items.map(({ id, label: text, icon: Icon }) => {
        const selected = id === value;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${idBase}-tab-${id}`}
            aria-selected={selected}
            aria-controls={`${idBase}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(id)}
            data-testid={`${testIdPrefix}-${id}`}
            className={cn(
              "relative z-10 flex min-h-11 flex-1 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors",
              selected ? "text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4", selected && "text-link")} aria-hidden />
            {text}
          </button>
        );
      })}
    </div>
  );
}
