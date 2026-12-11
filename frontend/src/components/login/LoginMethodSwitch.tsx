"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface MethodOption<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  panelId: string;
}

/**
 * Kirish usuli tanlagichi (ARIA tablist): sirpanuvchi tanlov belgisi, ←/→/Home/End bilan almashish.
 * Faqat ikki variant uchun (belgi `translate-x-full` bilan suriladi).
 */
export function LoginMethodSwitch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly [MethodOption<T>, MethodOption<T>];
  onChange: (id: T) => void;
}) {
  const index = options.findIndex((option) => option.id === value);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next =
      event.key === "ArrowRight" || event.key === "ArrowLeft"
        ? 1 - index
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? 1
            : -1;
    if (next < 0) return;
    event.preventDefault();
    onChange(options[next].id);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="bg-subtle relative grid grid-cols-2 gap-1 rounded-xl p-1"
    >
      <span
        aria-hidden
        className={cn(
          "bg-surface absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-[0.625rem] shadow-sm motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out",
          index === 1 && "translate-x-[calc(100%+0.25rem)]",
        )}
      />
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            id={`${option.panelId}-tab`}
            aria-selected={selected}
            aria-controls={option.panelId}
            tabIndex={selected ? 0 : -1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(option.id)}
            className={cn(
              "relative z-10 inline-flex min-h-11 items-center justify-center gap-2 rounded-[0.625rem] px-3 text-sm font-semibold transition-colors",
              selected ? "text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
