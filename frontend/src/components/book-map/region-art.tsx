/** Hudud bezaklari: tekis rangli (gradientsiz) daraxt, tepalik va fan belgilari. */

import {
  Atom,
  BookOpen,
  Brush,
  Compass,
  Feather,
  FlaskConical,
  Globe,
  Landmark,
  Languages,
  Leaf,
  Music,
  Palette,
  Ruler,
  Sigma,
  Triangle,
  type LucideIcon,
} from "lucide-react";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";

export const GROUP_GLYPHS: Record<SubjectGroup, [LucideIcon, LucideIcon, LucideIcon]> = {
  exact: [Sigma, Triangle, Ruler],
  natural: [Atom, Leaf, FlaskConical],
  language: [BookOpen, Feather, Languages],
  social: [Landmark, Globe, Compass],
  arts: [Palette, Music, Brush],
};

function Trees() {
  return (
    <svg viewBox="0 0 96 72" className="h-16 w-20 sm:h-20 sm:w-24" aria-hidden>
      <ellipse cx="48" cy="66" rx="46" ry="6" fill="var(--region)" opacity="0.18" />
      <path d="M26 8 44 44H8Z" fill="var(--region)" opacity="0.55" />
      <path d="M26 24 46 58H6Z" fill="var(--region)" opacity="0.75" />
      <rect x="23" y="58" width="6" height="10" fill="var(--region)" />
      <circle cx="68" cy="40" r="18" fill="var(--region)" opacity="0.4" />
      <rect x="65" y="54" width="6" height="14" fill="var(--region)" opacity="0.8" />
    </svg>
  );
}

function Hill() {
  return (
    <svg viewBox="0 0 120 64" className="h-14 w-24 sm:h-20 sm:w-36" aria-hidden>
      <path d="M0 62C18 20 42 18 62 62Z" fill="var(--region)" opacity="0.3" />
      <path d="M38 62C62 4 94 8 120 62Z" fill="var(--region)" opacity="0.5" />
      <path d="M72 24 80 16 90 26 82 24Z" fill="var(--background)" />
    </svg>
  );
}

/** Qator raqami bo'yicha bezak: daraxtlar → fan belgisi → tepalik → fan belgisi. */
export function Decoration({ group, index }: { group: SubjectGroup; index: number }) {
  if (index % 4 === 0) return <Trees />;
  if (index % 4 === 2) return <Hill />;
  const Glyph = GROUP_GLYPHS[group][Math.floor(index / 2) % 3];
  return (
    <span className="bg-surface flex size-12 -rotate-6 items-center justify-center rounded-2xl border-2 border-[var(--region)] text-[var(--region)] sm:size-14">
      <Glyph className="size-6 sm:size-7" aria-hidden />
    </span>
  );
}

/** Admin rasm yuklamagan mavzuning foni: bob rangida tepaliklar va fan belgisi. */
export function TopicCover({ group, index }: { group: SubjectGroup; index: number }) {
  const Glyph = GROUP_GLYPHS[group][index % 3];
  return (
    <span className="relative flex size-full items-center justify-center bg-[var(--region)]">
      <svg
        viewBox="0 0 160 90"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        aria-hidden
      >
        <circle cx={index % 2 ? 28 : 132} cy="22" r="11" fill="var(--background)" opacity="0.3" />
        <path d="M0 90V66Q40 40 80 66T160 60V90Z" fill="var(--background)" opacity="0.18" />
        <path d="M0 90V78Q50 60 100 78T160 76V90Z" fill="var(--background)" opacity="0.22" />
      </svg>
      <Glyph className="text-background relative size-10" strokeWidth={1.8} aria-hidden />
    </span>
  );
}
