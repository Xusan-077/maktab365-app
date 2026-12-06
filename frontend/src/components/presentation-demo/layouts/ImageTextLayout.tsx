"use client";

import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ImageTextSlide } from "@/lib/presentation-demo/types";
import { cn } from "@/lib/utils/cn";
import { renderDiagram } from "../diagrams/registry";
import { CARD, RichText, SlideFrame, SlideHeading } from "../parts";

export function ImageTextLayout({ slide }: { slide: ImageTextSlide }) {
  const t = useTranslations("presentationDemo");
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(slide.image.src) && !failed;
  const diagram = showImage
    ? null
    : renderDiagram(slide.image.diagram, slide.image.labels, slide.image.alt);

  const picture = (
    <figure className="relative h-[780px] w-[760px] shrink-0 overflow-hidden rounded-(--pd-radius-card) border-2 border-(--pd-line) bg-(--pd-surface)">
      {showImage ? (
        // Kontent rasmi: sahna ichida qat'iy o'lcham, next/image optimizatsiyasi keyin (backend bilan).
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={slide.image.src}
          alt={slide.image.alt}
          className={cn(
            "size-full",
            slide.image.fit === "contain" ? "object-contain" : "object-cover",
          )}
          onError={() => setFailed(true)}
        />
      ) : diagram ? (
        <div className="size-full p-[24px]">{diagram}</div>
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-[28px] border-[3px] border-dashed border-(--pd-line) p-[56px] text-center">
          <ImageIcon className="size-[96px] text-(--pd-muted)" strokeWidth={1.5} aria-hidden />
          <p className="text-[32px] leading-[1.35] text-(--pd-muted)">{slide.image.alt}</p>
          <p className="text-[24px] font-bold text-(--pd-muted)">{t("imagePending")}</p>
        </div>
      )}
    </figure>
  );

  return (
    <SlideFrame>
      <div
        className={cn(
          "flex h-full items-center gap-[96px]",
          slide.imageSide === "left" && "flex-row-reverse",
        )}
      >
        <div className="flex flex-1 flex-col gap-[40px]">
          <SlideHeading text={slide.heading} />
          <div className={cn(CARD, "flex flex-col gap-[28px] px-[56px] py-[48px]")}>
            <p className="text-[40px] leading-[1.4]">
              <RichText text={slide.text} />
            </p>
            {slide.bullets?.length ? (
              <ul className="flex flex-col gap-[24px]">
                {slide.bullets.map((bullet, index) => (
                  <li key={index} className="flex gap-[24px] text-[36px] leading-[1.4]">
                    <span
                      aria-hidden
                      className="mt-[20px] size-[16px] shrink-0 rounded-full bg-(--pd-accent)"
                    />
                    <span>
                      <RichText text={bullet} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        {picture}
      </div>
    </SlideFrame>
  );
}
