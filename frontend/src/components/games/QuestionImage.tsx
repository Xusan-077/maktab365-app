"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { useSetImageZoom } from "./ImageZoomContext";

/**
 * Savol rasmi: kichik ko'rinish — tugma; bosilganda rasm butun ekranda (native `<dialog>`,
 * `showModal` — o'yin modali ustida top-layer'da). Esc, fon yoki «Yopish» yopadi; fokus tugmaga
 * qaytadi. Ochiq paytda o'yin klaviaturasi o'chadi va Arqon taymeri to'xtaydi (`ImageZoomContext`).
 */
export function QuestionImage({ src, className }: { src: string; className?: string }) {
  const t = useTranslations("games.play.image");
  const setZoom = useSetImageZoom();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const show = () => {
    dialogRef.current?.showModal();
    setOpen(true);
    setZoom(true);
  };
  const hide = () => dialogRef.current?.close();

  // Savol almashib komponent ochiq holda yo'qolsa ham taymer/klaviatura qaytsin.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });
  useEffect(() => () => void (openRef.current && setZoom(false)), [setZoom]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={show}
        aria-label={t("open")}
        data-testid="question-image"
        className={cn(
          "group focus-visible:ring-game-indigo/50 relative self-center overflow-hidden rounded-[16px] focus-visible:ring-4 focus-visible:outline-none",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- savol rasmi (R2), o'lchami noma'lum */}
        <img
          src={src}
          alt=""
          className="block max-h-[inherit] w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
        />
        <span
          aria-hidden
          className="absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full bg-[rgb(15_23_42/0.7)] text-white transition-transform group-hover:scale-110"
        >
          <Maximize2 className="size-[18px]" strokeWidth={2.4} />
        </span>
      </button>
      <dialog
        ref={dialogRef}
        aria-label={t("label")}
        data-testid="question-image-dialog"
        onClose={() => {
          setOpen(false);
          setZoom(false);
          triggerRef.current?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          hide();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) hide();
        }}
        className="font-game m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-[rgb(0_0_0/0.82)] open:flex open:items-center open:justify-center"
      >
        {open && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- savol rasmi, to'liq o'lcham */}
            <img
              src={src}
              alt={t("alt")}
              className="game-anim-modal max-h-[90vh] max-w-[92vw] rounded-[16px] object-contain shadow-[0_20px_60px_rgb(0_0_0/0.5)]"
            />
            <button
              type="button"
              onClick={hide}
              aria-label={t("close")}
              autoFocus
              className="absolute top-4 right-4 flex size-12 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:ring-4 focus-visible:ring-white/60 focus-visible:outline-none"
            >
              <X className="size-6" strokeWidth={3} aria-hidden />
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
