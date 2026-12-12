"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Map } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { ADMIN_ROOT_KEY, adminKeys, adminQueries } from "@/lib/admin/queries";
import type { AdminPdfBook } from "@/lib/admin/types";
import { useAdminErrorText } from "./useAdminErrorText";

/** Kitob tahririda: xaritani yoqish/o'chirish (darhol saqlanadi, formadan mustaqil). */
export function BookMapSection({ book: initial }: { book: AdminPdfBook }) {
  const t = useTranslations("admin.mapToggle");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const { data: book = initial } = useQuery({
    ...adminQueries.pdfBook(initial.id),
    initialData: initial,
  });
  const toggle = useMutation({
    mutationFn: (enabled: boolean) =>
      getAdminApi().updatePdfBook(book.id, { map_enabled: enabled }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(adminKeys.pdfBook(updated.id), updated);
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({ variant: "success", title: t(updated.map_enabled ? "enabled" : "disabled") });
    },
    onError: (error) => toast({ variant: "error", title: errorText(error) }),
  });
  const hasChapters = (book.chapters?.length ?? 0) > 0;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="pdf-map" data-testid="map-section">
      <h2 id="pdf-map" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <p className="text-muted text-sm">{t(hasChapters ? "description" : "noChapters")}</p>
      <div>
        <Badge variant={book.map_enabled ? "success" : "neutral"}>
          {t(book.map_enabled ? "on" : "off")}
        </Badge>
      </div>
      <div>
        <Button
          variant="secondary"
          data-testid="map-toggle"
          loading={toggle.isPending}
          disabled={!book.map_enabled && !hasChapters}
          onClick={() => toggle.mutate(!book.map_enabled)}
        >
          <Map className="size-4" aria-hidden />
          {t(book.map_enabled ? "disable" : "enable")}
        </Button>
      </div>
    </section>
  );
}
