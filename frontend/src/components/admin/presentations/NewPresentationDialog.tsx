"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  ChapterPicker,
  type ChapterMarksQuery,
  type PickedChapter,
} from "@/components/admin/games/ChapterPicker";
import { Dialog } from "@/components/ui/Dialog";
import { adminPresentationPath } from "@/lib/admin/routes";
import { ApiError } from "@/lib/api/types";
import { useRouter } from "@/lib/i18n/navigation";
import {
  adminPresentationKeys,
  getPresentationsAdminApi,
  type PresentationPage,
} from "@/lib/presentations/admin-api";
import { getPresentationsApi } from "@/lib/presentations/api";

/** Muharrir havolasi; «Orqaga» `returnTo` (ro'yxatning joriy filtrlari) ga qaytaradi. */
const editorHref = (id: string, returnTo: string) =>
  `${adminPresentationPath(id)}?qaytish=${encodeURIComponent(returnTo)}`;

type DeckStatus = PresentationPage["results"][number]["status"];

/** Darslikdagi taqdimotlar: bo'lim id → holat (bitta darslikda ≤ 100). */
const presentationMarks: ChapterMarksQuery<DeckStatus> = (bookId) => ({
  queryKey: [...adminPresentationKeys.all(), "book", bookId],
  queryFn: async () => {
    const page = await getPresentationsAdminApi().list({ book: bookId }, 100);
    return new Map(page.results.map((item) => [item.chapter_id, item.status]));
  },
});

/**
 * Yangi taqdimot: sinf → darslik → mavzu (mundarija bo'limi). Taqdimoti bor bo'limlar belgilanadi;
 * tanlansa — o'sha taqdimot muharriri ochiladi (backend 409 `presentation_exists`).
 */
export function NewPresentationDialog({
  open,
  onOpenChange,
  returnTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnTo: string;
}) {
  const t = useTranslations("deckEditor");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const pick = async (chapter: PickedChapter) => {
    setPending(true);
    setFailed(false);
    try {
      const created = await getPresentationsAdminApi().create({
        chapter_id: chapter.id,
        title: chapter.title,
        // Yangi taqdimot faqat PDF: shablon va HTML turlari endi yaratilmaydi (borlari tahrirlanadi).
        source: "pdf",
      });
      void queryClient.invalidateQueries({ queryKey: adminPresentationKeys.all() });
      router.push(editorHref(created.id, returnTo));
    } catch (error) {
      const existing =
        error instanceof ApiError && error.code === "presentation_exists"
          ? await getPresentationsApi()
              .topicPresentation(chapter.id)
              .catch(() => null)
          : null;
      if (existing) {
        router.push(editorHref(existing.id, returnTo));
        return;
      }
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("create.title")}
      description={t("create.description")}
      className="max-w-xl"
    >
      <div className="flex flex-col gap-5" data-testid="new-presentation">
        <ChapterPicker
          pending={pending}
          marks={presentationMarks}
          markLabel={(status) =>
            t(status === "published" ? "create.existsPublished" : "create.existsDraft")
          }
          onPick={(chapter) => void pick(chapter)}
        />
        {failed && (
          <p role="alert" className="text-danger text-sm">
            {t("create.failed")}
          </p>
        )}
      </div>
    </Dialog>
  );
}
