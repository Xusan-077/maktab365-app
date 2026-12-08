"use client";

import { useContext, useLayoutEffect, useRef, useState } from "react";
import { ImageIcon } from "lucide-react";
import type {
  FullImageSlide,
  ImageGallerySlide,
  ImageRef,
  ImageTextSlide,
  LabeledDiagramSlide,
  PersonProfileSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { Badge, ImageUrlContext, SIZE, SlideHeading, useFonts, useKind } from "../parts";
import { useAreaWidth } from "./area";
import { NumberedRows } from "./NumberedRows";

/** Rasm manzili: JSON'dagi `url`, bo'lmasa `asset_id` → `SlideRenderer imageUrl`. */
function useImageSrc(image: ImageRef | null | undefined): string | null {
  const resolve = useContext(ImageUrlContext);
  if (!image) return null;
  return image.url ?? (image.assetId && resolve ? resolve(image.assetId) : null);
}

/** Rasm (kesiladi yoki to'liq ko'rinadi — cho'zilmaydi). */
function Picture({
  src,
  alt,
  fit = "cover",
  className,
}: {
  src: string;
  alt: string;
  fit?: "cover" | "contain";
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- ommaviy bucket rasmi, sahna `scale` ichida
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`size-full min-h-0 rounded-[18px] ${fit === "cover" ? "object-cover" : "object-contain"} ${className ?? ""}`}
    />
  );
}

/** Rasm hali yuklanmagan: uzuq chiziqli ramka, belgi va tavsif (backend `placeholder` kabi). */
function Placeholder({ image }: { image: ImageRef }) {
  const { colors } = useKind();
  const fonts = useFonts();
  return (
    <div
      className="flex size-full min-h-0 flex-col items-center justify-center gap-[16px] rounded-[18px] p-[28px]"
      style={{ border: `4px dashed ${colors.muted}` }}
      data-testid="slide-image-placeholder"
    >
      <ImageIcon
        aria-hidden="true"
        className="size-[72px] shrink-0"
        style={{ color: colors.muted }}
      />
      <FitText
        text={image.description}
        max={SIZE.body * 0.8}
        anchor="top"
        align="center"
        className="w-full flex-1"
        font={fonts.body}
        style={{ color: colors.muted }}
      />
    </div>
  );
}

function ImageOrPlaceholder({ image, fit }: { image: ImageRef; fit?: "cover" | "contain" }) {
  const src = useImageSrc(image);
  return src ? (
    <Picture src={src} alt={image.description} fit={fit} />
  ) : (
    <Placeholder image={image} />
  );
}

// --- image_text: rasm bir tomonda, matn ikkinchisida (rasm yo'q — matn butun enda) ---

export function ImageTextView({ slide }: { slide: ImageTextSlide }) {
  const fonts = useFonts();
  const src = useImageSrc(slide.image);
  const text = (
    <FitText
      text={slide.text}
      max={SIZE.body}
      anchor="middle"
      lineHeight={1.4}
      className="min-w-0 flex-1"
      font={fonts.body}
    />
  );
  return (
    <SlideHeading title={slide.title}>
      <div
        className={`flex min-h-0 flex-1 gap-[48px] ${slide.imageSide === "left" ? "flex-row-reverse" : ""}`}
      >
        {text}
        {src && (
          <div className="flex min-h-0 basis-[45%]">
            <Picture src={src} alt={slide.image.description} />
          </div>
        )}
      </div>
    </SlideHeading>
  );
}

// --- full_image: rasm hududni egallaydi, ostida sarlavha va izoh ---

export function FullImageView({ slide }: { slide: FullImageSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const title = slide.title?.trim();
  const caption = slide.caption?.trim();
  return (
    <div className="flex size-full flex-col gap-[20px]">
      <div className="flex min-h-0 flex-1">
        <ImageOrPlaceholder image={slide.image} />
      </div>
      {title && (
        <FitText
          text={title}
          max={SIZE.cardTitle}
          lineHeight={1.15}
          className="h-[64px] shrink-0"
          font={fonts.heading}
          style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.heading }}
        />
      )}
      {caption && (
        <FitText
          text={caption}
          max={SIZE.body}
          className="h-[100px] shrink-0"
          font={fonts.body}
          style={{ color: colors.muted }}
        />
      )}
    </div>
  );
}

// --- image_gallery: 2–4 rasm bir xil o'lchamda, ostida izoh ---

export function ImageGalleryView({ slide }: { slide: ImageGallerySlide }) {
  const fonts = useFonts();
  const width = useAreaWidth();
  const count = slide.images.length;
  const columns = width / Math.max(count, 1) >= 300 || count <= 2 ? count : 2;
  const captions = slide.images.some((item) => item.caption?.trim());
  return (
    <SlideHeading title={slide.title}>
      <ul
        className="grid min-h-0 flex-1"
        style={{
          gridTemplateColumns: `repeat(${Math.max(columns, 1)}, minmax(0, 1fr))`,
          gridAutoRows: "minmax(0, 1fr)",
          gap: SIZE.gap * 1.2,
        }}
      >
        {slide.images.map((item, index) => (
          <li key={index} className="flex min-h-0 min-w-0 flex-col gap-[12px]">
            <div className="flex min-h-0 flex-1">
              <ImageOrPlaceholder image={item.image} />
            </div>
            {captions && (
              <FitText
                text={item.caption?.trim() ?? ""}
                max={SIZE.body}
                anchor="middle"
                align="center"
                className="h-[72px] shrink-0"
                font={fonts.body}
                group="gallery-caption"
              />
            )}
          </li>
        ))}
      </ul>
    </SlideHeading>
  );
}

// --- person_profile: portret (ixtiyoriy), ism, yillar va kimligi, faktlar ---

export function PersonProfileView({ slide }: { slide: PersonProfileSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const src = useImageSrc(slide.image);
  const meta = [slide.years?.trim(), slide.role?.trim()].filter(Boolean).join("\n");
  return (
    <div className="flex size-full gap-[56px]">
      {src && slide.image && (
        <div className="flex min-h-0 shrink-0 basis-[32%] py-[3%]">
          <Picture src={src} alt={slide.image.description} />
        </div>
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <FitText
          text={slide.name}
          max={SIZE.slideTitle}
          anchor="bottom"
          lineHeight={1.15}
          className="shrink-0 basis-[17%]"
          font={fonts.heading}
          style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.heading }}
          data-testid="slide-heading"
        />
        {meta && (
          <FitText
            text={meta}
            max={SIZE.body}
            lineHeight={1.3}
            className="mt-[20px] shrink-0 basis-[16%]"
            font={fonts.body}
            style={{ color: colors.accentText, fontWeight: 600 }}
          />
        )}
        <div
          className="mt-[16px] w-[min(173px,25%)] shrink-0 rounded-full"
          style={{ height: SIZE.edge, background: colors.accent }}
        />
        <div className="mt-[28px] flex min-h-0 flex-1">
          <NumberedRows items={slide.facts} maxRow={130} marker="dot" />
        </div>
      </div>
    </div>
  );
}

// --- labeled_diagram: rasm ustida raqamli belgilar (x, y — rasmga nisbatan foizda), yonida izohlar ---

/** Quti ichiga tomonlar nisbatini saqlab sig'adigan o'lcham (px). */
function useContainBox(ratio: number | null) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || !ratio) return;
    const update = () => {
      const { clientWidth: width, clientHeight: height } = box;
      setSize(
        width / height > ratio
          ? { width: height * ratio, height }
          : { width, height: width / ratio },
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, [ratio]);
  return { ref, size };
}

export function LabeledDiagramView({ slide }: { slide: LabeledDiagramSlide }) {
  const src = useImageSrc(slide.image);
  const [ratio, setRatio] = useState<number | null>(null);
  const { ref, size } = useContainBox(src ? ratio : null);
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 gap-[48px]">
        <div ref={ref} className="flex min-h-0 min-w-0 basis-[55%] items-center justify-center">
          {src ? (
            <div
              className="relative"
              style={
                size
                  ? { width: size.width, height: size.height }
                  : { width: "100%", height: "100%" }
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- ommaviy bucket rasmi; belgilar rasmning o'z o'lchamiga bog'langan */}
              <img
                src={src}
                alt={slide.image.description}
                draggable={false}
                onLoad={(event) => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
                }}
                className="size-full rounded-[18px] object-contain"
              />
              {size &&
                slide.labels.map((label, index) => (
                  <div
                    key={index}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${label.x}%`, top: `${label.y}%` }}
                  >
                    <Badge label={String(index + 1)} size={56} fontSize={28} />
                  </div>
                ))}
            </div>
          ) : (
            <Placeholder image={slide.image} />
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-1">
          <NumberedRows items={slide.labels.map((label) => label.text)} maxRow={120} />
        </div>
      </div>
    </SlideHeading>
  );
}
