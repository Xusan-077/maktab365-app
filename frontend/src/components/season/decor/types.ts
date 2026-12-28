import type { Holiday } from "@/lib/season/season";

export type DecorKind =
  "card" | "cover" | "navbar" | "logo" | "footer" | "empty" | "loading" | "notFound";

export interface DecorProps {
  holiday: Holiday | null;
  className?: string;
}
