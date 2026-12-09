"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/lib/i18n/navigation";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { useToast } from "./useToast";

/**
 * Shablon maketi asosiy shablondan avtomatik to'ldirilgach (`layout_fill`: `pending` → `auto`)
 * bir marta xabar beradi va «Slayd maketi»ga o'tish tugmasini ko'rsatadi. Yuklash serverda fonda
 * tugaydi, shuning uchun ro'yxat so'rovi (`deckQueries.pptxTemplates`) o'zgarishni ushlaydi.
 */
export function useAutofillNotice(templates: readonly PptxTemplate[] | undefined) {
  const t = useTranslations("templateDecks.admin.templates.pptx.autofill");
  const { toast } = useToast();
  const router = useRouter();
  const seen = useRef(new Map<string, string>());

  useEffect(() => {
    if (!templates) return;
    for (const template of templates) {
      const before = seen.current.get(template.id);
      seen.current.set(template.id, template.layout_fill);
      if (before === "pending" && template.layout_fill === "auto") {
        toast({
          variant: "success",
          title: t("done"),
          description: template.name,
          action: {
            label: t("open"),
            onClick: () => router.push(`${ADMIN_ROUTES.templateLayout}?shablon=${template.id}`),
          },
        });
      }
    }
  }, [templates, toast, router, t]);
}
