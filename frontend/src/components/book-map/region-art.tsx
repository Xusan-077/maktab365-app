/** Mavzu kartasining rasmsiz muqovasi: fan belgilari va tepaliklar. */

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
