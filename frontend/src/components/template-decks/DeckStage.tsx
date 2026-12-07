"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { DeckTheme } from "@/presentation-templates/types";
import { DeckThemeProvider } from "./deck-theme";
import "./template-deck.css";

export type StageVariant = "cover" | "content";

interface DeckStageProps {
  theme: DeckTheme;
  variant?: StageVariant;
  children: ReactNode;
  className?: string;
}

/** Tema ranglari/shriftini CSS o'zgaruvchilariga aylantiradi (`template-deck.css` ishlatadi). */
export const themeVars = (theme: DeckTheme): CSSProperties =>
  ({
    "--td-primary": theme.colors.primary,
    "--td-secondary": theme.colors.secondary,
    "--td-surface": theme.colors.surface,
    "--td-ink": theme.colors.ink,
    "--td-muted": theme.colors.muted,
    "--td-tint": theme.colors.tint,
    "--td-correct": theme.colors.correct,
    "--td-wrong": theme.colors.wrong,
    "--td-heading": theme.fonts.heading,
    "--td-body": theme.fonts.body,
  }) as CSSProperties;

/** 16:9 (telefonda 2:3) slayd maydoni; o'lcham konteyner kengligiga ergashadi (container query). */
export function DeckStage({ theme, variant = "content", children, className }: DeckStageProps) {
  return (
    <DeckThemeProvider value={theme}>
      <div className="td-root">
        <div className={cn("td-stage", className)} style={themeVars(theme)}>
          <theme.Background variant={variant} />
          {children}
        </div>
      </div>
    </DeckThemeProvider>
  );
}
