import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { RichText } from "@/components/presentations/RichText";

/*
 * Slayd qismlari. Barcha o'lchamlar sahna pikselida (1920×1080) — ekranga `SlideStage` masshtablaydi,
 * shuning uchun bu yerda rem/vw yo'q (sayt matn hajmi sozlamasi sahnani siljitmasin).
 */

/** Kontent kartasi: oq (dark'da to'q kulrang), ingichka chegara, soyasiz. Ichida matn to'q. */
export const CARD =
  "rounded-(--pd-radius-card) border-2 border-(--pd-line) bg-(--pd-surface) text-(--pd-ink)";
export const CONTROL =
  "inline-flex items-center justify-center gap-[12px] rounded-(--pd-radius-control) font-bold transition-colors focus-visible:outline-[4px] focus-visible:outline-offset-[4px] focus-visible:outline-(--pd-pop)";
export const CONTROL_PRIMARY = cn(
  CONTROL,
  "bg-(--pd-accent) text-(--pd-on-accent) hover:bg-(--pd-ink) hover:text-(--pd-surface)",
);
export const CONTROL_GHOST = cn(
  CONTROL,
  "border-2 border-(--pd-line) bg-(--pd-surface) text-(--pd-ink) hover:border-(--pd-accent) hover:text-(--pd-accent)",
);
export const HEADING_FONT = "font-(family-name:--pd-font-heading)";

/**
 * Slayd maydoni: sahna chetidan bir xil ichki bo'shliq. Fonda (to'yingan rang) faqat yirik oq sarlavha
 * turadi; qolgan matn kartalarda (`CARD`).
 */
export function SlideFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("absolute inset-0 flex flex-col px-[120px] pt-[96px] pb-[88px]", className)}>
      {children}
    </div>
  );
}

export function SlideHeading({ text, className }: { text: string; className?: string }) {
  return (
    <h2
      className={cn(
        HEADING_FONT,
        "text-[64px] leading-[1.1] font-extrabold tracking-[-0.01em] text-(--pd-on-bg)",
        className,
      )}
    >
      <RichText text={text} />
    </h2>
  );
}

export { RichText };
