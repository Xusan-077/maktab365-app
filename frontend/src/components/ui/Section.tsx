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
  /** Sarlavha markazda va katta (bosh sahifa); `action` sarlavha ostida. */
  centered?: boolean;
}

/** Konteyner + vertikal ritm (`py-12 lg:py-20`); sarlavha `aria-labelledby` bilan bog'lanadi. */
export function Section({
  id,
  title,
  description,
  action,
  children,
  className,
  centered = false,
}: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("max-w-site mx-auto w-full px-4 py-12 sm:px-8 lg:py-20", className)}
    >
      <Reveal
        className={cn(
          "mb-8 flex gap-4 sm:mb-10",
          centered
            ? "flex-col items-center px-4 text-center"
            : "flex-wrap items-end justify-between",
        )}
      >
        <div className="max-w-2xl">
          <h2
            id={`${id}-title`}
            className={cn(
              "font-medium tracking-tight text-balance",
              centered
                ? "text-[1.75rem] leading-tight tracking-[-0.03em] sm:text-5xl sm:leading-none"
                : "text-3xl sm:text-4xl",
            )}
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
  "text-muted hover:text-foreground relative rounded-lg text-sm font-medium transition-colors max-sm:after:absolute max-sm:after:-inset-y-3 max-sm:after:-inset-x-2 max-sm:after:content-['']";
