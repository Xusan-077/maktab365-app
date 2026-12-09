"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useSound } from "@/hooks/useSound";
import { cn } from "@/lib/utils/cn";
import { TEAM_NAME_MAX } from "@/lib/validation/game-setup";
import { WORD_TEAM_COLORS, WORD_TEAM_COUNTS } from "@/lib/word-game/logic";

/** O'yin oynalarining umumiy boshqaruvlari. */
export const iconButton =
  "bg-subtle hover:bg-border focus-visible:ring-game-indigo/50 inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] focus-visible:ring-4 focus-visible:outline-none";

const tile =
  "focus-visible:ring-game-indigo/50 flex min-h-12 flex-col items-center justify-center rounded-[14px] border-2 px-1 py-1.5 text-center text-base font-extrabold transition-colors focus-visible:ring-4 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35";
const tileOn = "border-[var(--game)] bg-[var(--game)] text-white";
const tileOff = "border-border bg-surface enabled:hover:border-[var(--game)]";

export function Panel({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className="float-left mb-2 text-base font-extrabold">{legend}</legend>
      <div className="clear-left flex flex-col gap-2">{children}</div>
    </fieldset>
  );
}

export function Choice({
  selected,
  onClick,
  children,
  disabled,
  testId,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  testId?: string;
}) {
  const { play } = useSound();
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      data-testid={testId}
      onClick={() => {
        play("tap");
        onClick();
      }}
      className={cn(tile, selected ? tileOn : tileOff)}
    >
      {children}
    </button>
  );
}

/** Jamoalar soni (1 — yakka) va jamoa nomlari. */
export function TeamsPanel({
  count,
  onCount,
  defaults,
  nameField,
}: {
  count: number;
  onCount: (count: number) => void;
  defaults: readonly string[];
  nameField: (index: number) => UseFormRegisterReturn;
}) {
  const t = useTranslations("wordGame.setup");
  return (
    <Panel legend={t("teams")}>
      <div className="grid grid-cols-4 gap-2">
        {WORD_TEAM_COUNTS.map((item) => (
          <Choice
            key={item}
            testId={`word-teams-${item}`}
            selected={count === item}
            onClick={() => onCount(item)}
          >
            {item === 1 ? t("solo") : item}
          </Choice>
        ))}
      </div>
      {count > 1 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {WORD_TEAM_COLORS.slice(0, count).map((color, index) => (
            <div key={color} data-team={color} className="flex items-center gap-2">
              <span
                aria-hidden
                className="flex size-9 flex-none items-center justify-center rounded-[12px] bg-[var(--team)] font-extrabold text-white"
              >
                {index + 1}
              </span>
              <input
                {...nameField(index)}
                aria-label={t("teamName", { n: index + 1 })}
                placeholder={defaults[index]}
                maxLength={TEAM_NAME_MAX}
                autoComplete="off"
                className="border-border bg-surface text-foreground h-11 min-w-0 flex-1 rounded-[12px] border-[1.5px] px-3.5 text-[15px] font-semibold outline-none focus:border-[var(--game)]"
              />
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
