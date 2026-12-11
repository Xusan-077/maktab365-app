import type { ReactNode } from "react";
import { Reveal } from "@/components/ui/reveal";
import { cn } from "@/lib/utils/cn";

export interface SectionProps {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  /** Sarlavha o'ngida (masalan, «Barchasi →» havolasi). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Konteyner + vertikal ritm (`py-12 lg:py-20`); sarlavha `aria-labelledby` bilan bog'lanadi. */
export function Section({ id, title, description, action, children, className }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("max-w-site mx-auto w-full px-4 py-12 sm:px-8 lg:py-20", className)}
    >
      <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
        <div className="max-w-2xl">
          <h2
            id={`${id}-title`}
            className="text-3xl font-medium tracking-tight text-balance sm:text-4xl"
          >
            {title}
          </h2>
          {description && <p className="text-muted mt-3 text-sm sm:text-base">{description}</p>}
        </div>
        {action}
      </Reveal>
      {children}
    </section>
  );
}

/** Bo'lim sarlavhasidagi «Barchasi →» havolasi uchun yagona stil. */
export const sectionLinkClass =
  "text-muted hover:text-foreground rounded-lg text-sm font-medium transition-colors";
