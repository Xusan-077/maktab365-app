"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { matchBoxes, type NormalizedRect } from "@/lib/pdf/find";
import {
  FULL_WIDTH,
  PREVIEW_WIDTH,
  type ImageDocument,
  type TextBox,
} from "@/lib/pdf/image-document";

const JUSTIFY = { start: "justify-start", center: "justify-center", end: "justify-end" } as const;

export interface PageImageProps {
  doc: ImageDocument;
  /** 1 dan boshlanadi. */
  pageNumber: number;
  label: string;
  /** Rasm DOM'da bo'lsinmi (`imagePages` chegarasi); yo'q bo'lsa faqat o'rni turadi. */
  load?: boolean;
  /** Yuklashni hozircha boshlamaslik (qo'shni bet: joriysi tayyor bo'lguncha). */
  defer?: boolean;
  onRendered?: () => void;
  onError: (error: unknown) => void;
  /** Ko'rinmas (oldindan yuklanayotgan) bet: xatosi bet ko'ringanda aytiladi. */
  quiet?: boolean;
  fit?: "width" | "contain";
  align?: "start" | "center" | "end";
  highlight?: string;
  overlay?: ReactNode;
  textLayer?: boolean;
  current?: boolean;
  variant?: "sheet" | "book";
}

/** To'liq aniqlikdagi rasm tayyor (dekod qilingan) bo'lguncha kutadi; `decode` yo'q — `onload`. */
function preload(url: string): Promise<void> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  if (typeof image.decode === "function") return image.decode();
  return new Promise((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("image_load"));
  });
}

/** Shaffof matn: belgilash/nusxa olish uchun (`.textLayer`, pdf.js bilan bir xil CSS). */
function drawTextLayer(container: HTMLElement, items: TextBox[], width: number, height: number) {
  container.style.setProperty("--total-scale-factor", "1");
  const spans = items.map((item) => {
    const span = document.createElement("span");
    span.textContent = item.str;
    span.style.left = `${item.x * 100}%`;
    span.style.top = `${item.y * 100}%`;
    span.style.setProperty("--font-height", `${item.h * height}px`);
    return span;
  });
  container.replaceChildren(...spans);
  // Avval hamma eni o'qiladi, keyin yoziladi (bitta layout).
  const scales = spans.map((span, i) => (items[i].w * width) / (span.offsetWidth || 1));
  spans.forEach((span, i) => span.style.setProperty("--scale-x", String(scales[i])));
}

/**
 * Bitta bet rasmi (`PdfPageCanvas` o'rnida): avval 480px, so'ng 1200px. Matn JSON'i rasmdan keyin,
 * fonda yuklanadi va betning ko'rinishini kutdirmaydi.
 */
export function PageImage({
  doc,
  pageNumber,
  label,
  load = true,
  defer = false,
  onRendered,
  onError,
  quiet = false,
  fit = "width",
  align = "center",
  highlight,
  overlay,
  textLayer = false,
  current,
  variant = "sheet",
}: PageImageProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const contain = fit === "contain";
  const aspect = doc.aspect(pageNumber);
  const width = contain ? Math.min(size.width, size.height / aspect) : size.width;
  const height = width * aspect;

  // Bir marta boshlangan rasm `defer` qaytsa ham turadi; DOM chegarasidan chiqsa — boshidan.
  const [started, setStarted] = useState(load && !defer);
  if (load && !defer && !started) setStarted(true);
  if (!load && started) setStarted(false);

  const source = `${pageNumber}|${doc.imageUrl(pageNumber, PREVIEW_WIDTH)}`;
  const [shown, setShown] = useState<{ source: string; preview: boolean; full: boolean }>({
    source,
    preview: false,
    full: false,
  });
  const preview = started && shown.source === source && shown.preview;
  const full = preview && shown.full;
  if (!started && (shown.preview || shown.full)) setShown({ source, preview: false, full: false });

  const notifyRendered = useEffectEvent(() => onRendered?.());
  const notifyError = useEffectEvent(() => onError(new Error(`page_image_${pageNumber}`)));
  const [failed, setFailed] = useState("");
  const broken = started && failed === source;
  useEffect(() => {
    if (broken && !quiet) notifyError();
  }, [broken, quiet]);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: Math.floor(entry.contentRect.width),
        height: Math.floor(entry.contentRect.height),
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!preview) return;
    let cancelled = false;
    preload(doc.imageUrl(pageNumber, FULL_WIDTH)).then(
      () => {
        if (cancelled) return;
        setShown({ source, preview: true, full: true });
        notifyRendered();
      },
      // Katta rasm kelmadi (sekin/uzilgan tarmoq): preview qoladi, o'qish to'xtamaydi.
      () => !cancelled && notifyRendered(),
    );
    return () => {
      cancelled = true;
    };
  }, [doc, pageNumber, preview, source]);

  const [text, setText] = useState<{ page: number; items: TextBox[] } | null>(null);
  const wantsText = full && (textLayer || Boolean(highlight));
  useEffect(() => {
    if (!wantsText) return;
    let cancelled = false;
    doc.textItems(pageNumber).then(
      (items) => !cancelled && setText({ page: pageNumber, items }),
      (error) => console.warn(`[pdf] ${pageNumber}-bet matni yuklanmadi`, error),
    );
    return () => {
      cancelled = true;
    };
  }, [doc, pageNumber, wantsText]);
  const items = text?.page === pageNumber ? text.items : null;

  useEffect(() => {
    const container = textRef.current;
    if (!textLayer || !container || !items || !width) return;
    drawTextLayer(container, items, width, height);
    return () => container.replaceChildren();
  }, [textLayer, items, width, height]);

  const rects: NormalizedRect[] = highlight && items ? matchBoxes(items, highlight) : [];
  const box = width ? { width, height } : { aspectRatio: `1 / ${aspect}`, width: "100%" };

  return (
    <div
      ref={wrapRef}
      className={cn(contain ? "flex size-full items-center" : "w-full", contain && JUSTIFY[align])}
    >
      <div
        className={cn(
          "bg-surface relative max-w-full",
          variant === "sheet" && "rounded-sm shadow-md",
          (!contain || align === "center") && "mx-auto",
        )}
        style={box}
      >
        {started && (
          // eslint-disable-next-line @next/next/no-img-element -- CDN'dagi tayyor WebP, optimizator kerak emas
          <img
            src={doc.imageUrl(pageNumber, full ? FULL_WIDTH : PREVIEW_WIDTH)}
            crossOrigin="anonymous"
            alt={label}
            decoding="async"
            fetchPriority={current ? "high" : "low"}
            draggable={false}
            data-testid="pdf-canvas"
            data-page={pageNumber}
            data-current={current || undefined}
            data-drawn={preview || undefined}
            className="block size-full"
            onLoad={() => !preview && setShown({ source, preview: true, full: false })}
            onError={() => setFailed(source)}
          />
        )}
        {textLayer && <div ref={textRef} className="textLayer" data-testid="pdf-text-layer" />}
        {overlay}
        {rects.length > 0 && (
          <div aria-hidden data-testid="pdf-marks" className="pointer-events-none absolute inset-0">
            {rects.map((rect, index) => (
              <span
                key={index}
                className="pdf-mark absolute rounded-[2px]"
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.w * 100}%`,
                  height: `${rect.h * 100}%`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
