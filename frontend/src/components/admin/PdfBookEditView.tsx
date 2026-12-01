"use client";

import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminQueries } from "@/lib/admin/queries";
import { QueryError } from "./QueryError";
import { TextbookEditor } from "./textbook/TextbookEditor";

/** Darslik tahriri sahifasi: yuklaydi va `TextbookEditor` ni ko'rsatadi (forma kitob id'si bilan kalitlangan). */
export function PdfBookEditView({ id }: { id: string }) {
  const { data: book, error, isPending, refetch } = useQuery(adminQueries.pdfBook(id));
  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;
  if (isPending) return <Skeleton className="h-96" />;
  return <TextbookEditor key={book.id} book={book} />;
}
