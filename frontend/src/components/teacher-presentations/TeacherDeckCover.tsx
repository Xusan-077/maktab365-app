"use client";

import { useEffect, useRef, useState } from "react";
import { Presentation } from "lucide-react";
import { PdfPageCanvas } from "@/components/pdf/PdfPageCanvas";
import { usePresentationPdf } from "@/components/pdf/usePdfDocument";

function Loaded({ src, label }: { src: string; label: string }) {
  const { doc } = usePresentationPdf(src);
  const [failed, setFailed] = useState(false);
  if (!doc || failed) return null;
  return (
    <PdfPageCanvas
      doc={doc}
      pageNumber={1}
      fit="contain"
      label={label}
      onError={() => setFailed(true)}
    />
  );
}

/** Karta muqovasi: PDF'ning 1-sahifasi (ko'ringach pdf.js bilan chiziladi); yuklanmaguncha belgi. */
export function TeacherDeckCover({
  src,
  label,
}: {
  src: string | null | undefined;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || visible || !src) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible, src]);

  return (
    <div
      ref={ref}
      className="bg-subtle border-border relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border"
      data-testid="teacher-deck-cover"
    >
      <Presentation className="text-muted size-8" aria-hidden />
      {visible && src && (
        <div className="absolute inset-0 bg-white">
          <Loaded src={src} label={label} />
        </div>
      )}
    </div>
  );
}
