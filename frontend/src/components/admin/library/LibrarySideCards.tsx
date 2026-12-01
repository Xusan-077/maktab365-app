"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useAdminErrorText } from "@/components/admin/useAdminErrorText";
import { BookStatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { getAdminLibraryApi, type AdminBook } from "@/lib/library/admin-api";
import { libraryKeys } from "@/lib/library/admin-queries";

const CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";

/** Nashr: tayyor kitobni saytga chiqarish yoki qaytarish. */
export function LibraryPublishCard({ book, dirty = false }: { book: AdminBook; dirty?: boolean }) {
  const t = useTranslations("admin.library.publish");
  const te = useTranslations("admin.edit");
  const errorText = useAdminErrorText();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const canPublish = book.allowed_transitions.includes("published");
  const canUnpublish = book.allowed_transitions.includes("draft");

  const transition = useMutation({
    mutationFn: (to: "draft" | "published") => getAdminLibraryApi().transition(book.id, to),
    onSuccess: (_book, to) => {
      toast({
        variant: "success",
        title: t(to === "published" ? "publishedToast" : "unpublishedToast"),
      });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.root });
    },
  });

  return (
    <section aria-labelledby="library-publish" className={CARD}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="library-publish" className="font-semibold">
          {t("title")}
        </h2>
        <BookStatusBadge published={book.is_published} />
      </div>
      <p className="text-muted text-sm">
        {t(
          !book.is_published && !canPublish
            ? "notReady"
            : book.is_published
              ? "published"
              : "draft",
        )}
      </p>
      {canPublish && (
        <Button
          loading={transition.isPending}
          disabled={dirty}
          onClick={() => transition.mutate("published")}
        >
          {t("publish")}
        </Button>
      )}
      {canUnpublish && (
        <Button
          variant="secondary"
          loading={transition.isPending}
          disabled={dirty}
          onClick={() => transition.mutate("draft")}
        >
          {t("unpublish")}
        </Button>
      )}
      {dirty && (canPublish || canUnpublish) && (
        <p className="text-muted text-sm">{te("saveFirst")}</p>
      )}
      {transition.isError && (
        <p role="alert" className="text-danger text-sm">
          {errorText(transition.error)}
        </p>
      )}
    </section>
  );
}
