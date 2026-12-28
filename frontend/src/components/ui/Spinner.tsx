"use client";

import { Loader2 } from "lucide-react";
import { SeasonDecor, useHasSeasonDecor } from "@/components/season/SeasonDecor";
import { cn } from "@/lib/utils/cn";

/** Yuklanish belgisi: mavsumga mos (qishda qor parchasi), bezak yo'q joyda oddiy aylana. */
export function Spinner({ className }: { className?: string }) {
  const seasonal = useHasSeasonDecor("loading");
  if (seasonal) return <SeasonDecor kind="loading" className={className} />;
  return <Loader2 className={cn("animate-spin", className)} aria-hidden />;
}
