import Image from "next/image";
import type { ImageSlideData } from "@/lib/presentations/types";
import { plainText } from "@/lib/presentations/rich-text";
import { RichText } from "../RichText";
import { DECK_CARD, SlideHeading } from "../slide-parts";

export function ImageSlide({ slide }: { slide: ImageSlideData }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <SlideHeading text={slide.heading} />
      <figure className="flex min-h-0 flex-1 flex-col gap-2">
        <div className={`${DECK_CARD} relative min-h-64 flex-1 overflow-hidden`}>
          <Image
            src={slide.image_url}
            alt={plainText(slide.alt)}
            fill
            unoptimized
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="object-contain p-2"
          />
        </div>
        {slide.caption && (
          <figcaption className="text-center text-sm text-(--deck-muted)">
            <RichText text={slide.caption} />
          </figcaption>
        )}
      </figure>
    </div>
  );
}
