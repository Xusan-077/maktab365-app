"use client";

import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api/types";
import { pdfQueries } from "@/lib/pdf-books/queries";

// pdf.js faqat brauzerda ishlaydi: SSR'siz va faqat shu sahifada yuklanadi.
const PdfReader = dynamic(() => import("./PdfReader").then((module) => module.PdfReader), {
  ssr: false,
  loading: () => <Skeleton className="h-96" />,
});

/**
 * Kitob serverda topilmaganda (qoralama: faqat staff ko'radi) slug mijozda, BFF orqali (sessiya
 * bilan) aniqlanadi; topilmasa o'qish oynasi o'zi "topilmadi" xabarini ko'rsatadi.
 */
function PdfReaderBySlug({ slug, backHref }: { slug: string; backHref?: string }) {
  const t = useTranslations("pdfBooks.reader");
  const book = useQuery(pdfQueries.bookBySlug(slug));
  if (book.isPending) return <Skeleton className="h-96" />;
  // Tarmoq/server xatosida slug'ni id deb yubormaymiz: u "topilmadi" deb chiqib, refresh'dan
  // keyin ochilardi. Faqat haqiqiy 404 da o'qish oynasi "topilmadi" ni o'zi ko'rsatadi.
  if (book.error && !(book.error instanceof ApiError && book.error.status === 404)) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 py-8">
        <p className="text-danger">{t("loadError")}</p>
        <Button variant="secondary" onClick={() => void book.refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  return <PdfReader bookId={book.data?.id ?? slug} backHref={backHref} />;
}

/**
 * Server sahifa uchun client chegarasi: `useSearchParams` Suspense talab qiladi.
 */
export function PdfReaderLoader(
  props: ({ bookId: string; expectImages?: boolean } | { slug: string }) & {
    backHref?: string;
    preview?: boolean;
  },
) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      {"bookId" in props ? (
        <PdfReader
          bookId={props.bookId}
          backHref={props.backHref}
          preview={props.preview}
          expectImages={props.expectImages}
        />
      ) : (
        <PdfReaderBySlug slug={props.slug} backHref={props.backHref} />
      )}
    </Suspense>
  );
}
