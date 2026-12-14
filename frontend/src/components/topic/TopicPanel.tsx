"use client";

import { NotebookPen, Presentation, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { TopicGamesBlock } from "@/components/games/TopicGamesBlock";
import { TopicDeckCard, useTopicDeck } from "@/components/presentations/TopicDeckCard";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs } from "@/components/ui/Tabs";
import { useCanPlay } from "@/hooks/useCanPlay";
import { useTopicNotesStore } from "@/stores/topic-notes.store";
import { TopicSelfTest } from "./TopicSelfTest";

export const TOPIC_TABS = ["slides", "notes", "test"] as const;
export type TopicTab = (typeof TOPIC_TABS)[number];

export interface TopicRef {
  /** Mundarija bo'limi id'si. */
  id: string;
  title: string;
}

export interface TopicPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: TopicTab;
  onTabChange: (tab: TopicTab) => void;
  topic: TopicRef;
  bookId: string;
  /** Bo'lim prezentatsiyasi (PDF slaydlar); yo'q bo'lsa `null`. */
  slides: { page_count: number } | null;
  /** Prezentatsiyani o'qish oynasining slayd ko'rgichida ochadi. */
  onOpenSlides: () => void;
  /** Desktop — o'ngda 480px panel, aks holda pastki sheet. */
  desktop: boolean;
  /** Kitobda matn qatlami bor (belgilab konspektga qo'shsa bo'ladi); skanerlanganda `false`. */
  selectable?: boolean;
}

function SlidesTab({
  topicId,
  slides,
  onOpen,
}: {
  topicId: string;
  slides: { page_count: number } | null;
  onOpen: () => void;
}) {
  const t = useTranslations("topic.slides");
  // Interaktiv prezentatsiya (bo'lsa) PDF slaydlardan oldin.
  const deck = useTopicDeck(topicId);
  const hasPdf = Boolean(slides && slides.page_count > 0);
  if (!deck && !hasPdf) {
    return <EmptyState icon={Presentation}>{t("empty")}</EmptyState>;
  }
  return (
    <div className="flex flex-col gap-3">
      {deck && <TopicDeckCard deck={deck} />}
      {slides && hasPdf && <PdfSlidesCard slides={slides} onOpen={onOpen} />}
    </div>
  );
}

function PdfSlidesCard({ slides, onOpen }: { slides: { page_count: number }; onOpen: () => void }) {
  const t = useTranslations("topic.slides");
  return (
    <div
      data-testid="topic-slides-card"
      className="border-ds-line bg-ds-surface rounded-ds flex items-center gap-3 border p-4"
    >
      <span className="bg-ds-accent-tint text-ds-accent-ink rounded-ds-sm flex size-11 shrink-0 items-center justify-center">
        <Presentation className="size-5" aria-hidden />
      </span>
      <p className="text-ds-ink min-w-0 flex-1 text-sm font-bold">
        {t("card", { count: slides.page_count })}
      </p>
      <Button
        onClick={onOpen}
        className="bg-ds-accent hover:bg-ds-accent-ink text-ds-on-accent rounded-ds-sm h-11"
      >
        {t("open")}
      </Button>
    </div>
  );
}

function NotesTab({
  topicId,
  bookId,
  selectable,
}: {
  topicId: string;
  bookId: string;
  selectable: boolean;
}) {
  const t = useTranslations("topic.notes");
  const notes = useTopicNotesStore((state) => state.notes);
  const remove = useTopicNotesStore((state) => state.remove);
  const mine = notes.filter((note) => note.bookId === bookId && note.topicId === topicId);
  if (mine.length === 0) {
    return (
      <EmptyState icon={NotebookPen}>{selectable ? t("empty") : t("emptyScanned")}</EmptyState>
    );
  }
  return (
    <ul className="flex flex-col gap-2" data-testid="topic-notes">
      {mine.map((note) => (
        <li
          key={note.id}
          className="border-ds-line bg-ds-surface rounded-ds flex items-start gap-2 border p-3"
        >
          <blockquote className="text-ds-ink min-w-0 flex-1 text-sm leading-relaxed">
            <p>{note.text}</p>
            <footer className="text-ds-muted mt-1 text-xs tabular-nums">
              {t("page", { page: note.page })}
            </footer>
          </blockquote>
          <button
            type="button"
            aria-label={t("remove")}
            onClick={() => remove(note.id)}
            className="text-ds-muted hover:bg-ds-canvas hover:text-ds-ink rounded-ds-sm inline-flex size-11 shrink-0 items-center justify-center"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Mavzu paneli (sarlavhadagi «Mavzu»): joriy bo'lim uchun Taqdimot | Konspekt | Test (faqat ustozga).
 * Desktopda o'ngda 480px, mobilda pastki sheet.
 */
export function TopicPanel({
  open,
  onOpenChange,
  tab,
  onTabChange,
  topic,
  bookId,
  slides,
  onOpenSlides,
  desktop,
  selectable = true,
}: TopicPanelProps) {
  const t = useTranslations("topic");
  const canPlay = useCanPlay();
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      placement={desktop ? "right" : "bottom"}
      className="font-ui sm:max-w-[30rem]"
      title={
        <span className="flex flex-col items-start gap-1.5">
          <span className="text-ds-muted text-xs font-bold tracking-wide uppercase">
            {t("title")}
          </span>
          <span className="text-ds-ink text-pretty">{topic.title}</span>
        </span>
      }
    >
      {open && (
        <div data-testid="topic-panel">
          <Tabs
            label={t("tabsLabel")}
            value={tab === "test" && !canPlay ? "slides" : tab}
            onValueChange={(id) => onTabChange(id as TopicTab)}
            items={[
              {
                id: "slides",
                label: t("tabs.slides"),
                content: <SlidesTab topicId={topic.id} slides={slides} onOpen={onOpenSlides} />,
              },
              {
                id: "notes",
                label: t("tabs.notes"),
                content: <NotesTab topicId={topic.id} bookId={bookId} selectable={selectable} />,
              },
              ...(canPlay
                ? [
                    {
                      id: "test",
                      label: t("tabs.test"),
                      content: (
                        <div className="flex flex-col gap-6">
                          <TopicSelfTest chapterId={topic.id} />
                          <TopicGamesBlock chapterId={topic.id} />
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      )}
    </Dialog>
  );
}
