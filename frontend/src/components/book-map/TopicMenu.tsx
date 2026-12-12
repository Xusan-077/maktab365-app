"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Gamepad2, Presentation, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MapTopic } from "@/lib/book-map/map";
import { gameQueries } from "@/lib/games/queries";
import type { GameTopic } from "@/lib/games/api";
import { Link } from "@/lib/i18n/navigation";
import type { BookMapItem } from "@/lib/pdf-books/api";
import { groupColor } from "@/lib/subject-colors";
import { cn } from "@/lib/utils/cn";
import { gameTopicSlug, presentationPath, readerPagePath, type BookRef } from "@/lib/utils/routes";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";

const WIDTH = 288;
const GAP = 12;
const action =
  "flex min-h-13 w-full items-center gap-3 rounded-2xl px-4 text-left text-base font-bold transition-colors focus-visible:ring-4 focus-visible:ring-primary-500/60 focus-visible:outline-none";
const secondary = cn(action, "bg-subtle text-foreground hover:bg-border");

export interface TopicMenuState {
  topic: MapTopic;
  group: SubjectGroup;
  anchor: HTMLElement;
}

export interface TopicMenuProps {
  state: TopicMenuState;
  book: BookRef;
  extra: BookMapItem | undefined;
  onClose: () => void;
  onPlay: (topic: GameTopic) => void;
}

function placeBeside(dialog: HTMLDialogElement, anchor: HTMLElement): void {
  const card = anchor.getBoundingClientRect();
  const right = card.right + GAP;
  const fits = right + WIDTH <= window.innerWidth - GAP;
  const top = Math.min(card.top, window.innerHeight - dialog.offsetHeight - GAP);
  dialog.style.margin = "0";
  dialog.style.left = `${Math.max(GAP, fits ? right : card.left - WIDTH - GAP)}px`;
  dialog.style.top = `${Math.max(GAP, top)}px`;
}

/** Karta yonidagi oyna (≥640px); telefonda pastdan chiqadi. Native `<dialog>`: Esc va fokus. */
export function TopicMenu({ state, book, extra, onClose, onPlay }: TopicMenuProps) {
  const t = useTranslations("bookMap");
  const ref = useRef<HTMLDialogElement>(null);
  const { topic, group, anchor } = state;
  const game = useQuery({
    ...gameQueries.topic(gameTopicSlug(topic.id)),
    enabled: Boolean(extra?.has_game),
  });

  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    if (window.innerWidth < 640) return;
    const place = () => placeBeside(dialog, anchor);
    place();
    // Taqdimot va "O'yin" tugmalari keyinroq yuklanadi — bo'y o'sganda qayta joylanadi.
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    return () => observer.disconnect();
  }, [anchor]);

  // Next `<Activity>` yashirilgan sahifadagi ochiq modalni qoldirmasin.
  useEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      data-testid="topic-menu"
      aria-labelledby="topic-menu-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{ "--region": groupColor(group).vars.color } as React.CSSProperties}
      className="font-game bg-surface text-foreground fixed mx-auto mt-auto mb-0 w-full max-w-none rounded-t-3xl border-2 border-[var(--region)] p-0 backdrop:bg-black/40 sm:w-72 sm:rounded-3xl sm:backdrop:bg-black/15"
    >
      <div className="flex flex-col gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-2">
          <h3 id="topic-menu-title" className="text-lg leading-snug font-extrabold break-words">
            {topic.number}. {topic.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="bg-subtle hover:bg-border flex size-11 flex-none items-center justify-center rounded-xl"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <Link
          href={readerPagePath(book, topic.startPage)}
          className={cn(action, "bg-primary-600 hover:bg-primary-700 text-white")}
        >
          <BookOpen className="size-5 flex-none" aria-hidden />
          {t("read")}
        </Link>
        {(extra?.has_presentation || topic.hasSlides) && (
          <Link
            href={
              extra?.has_presentation
                ? presentationPath(book, topic.id)
                : `${readerPagePath(book, topic.startPage)}&slides=${topic.id}`
            }
            className={secondary}
          >
            <Presentation className="size-5 flex-none" aria-hidden />
            {t("presentation")}
          </Link>
        )}
        {game.data && (
          <button type="button" onClick={() => onPlay(game.data!)} className={secondary}>
            <Gamepad2 className="size-5 flex-none" aria-hidden />
            {t("game")}
          </button>
        )}
      </div>
    </dialog>
  );
}
