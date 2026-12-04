"use client";

import { BookOpen, CircleHelp, Play, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { GameTopic } from "@/lib/games/api";
import { subjectTone } from "@/lib/games/subject-tone";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";

/** Qidirilgan so'zni ajratib ko'rsatadi. */
function Highlight({ text, query }: { text: string; query?: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (!query || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-game-gold-ring text-foreground rounded-[4px]">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  );
}

/**
 * Mavzu kartasi: tepada fan rangidagi «mini slayd» — fan nomi, sinf va mavzu; ostida darslik
 * (erkin mavzuda «Erkin mavzu»), savollar soni va «O'ynash». Butun karta bitta tugma (kartaning
 * ustidagi `inset-0` qoplama): bosilganda modal ochiladi, o'yinni foydalanuvchi o'sha yerda tanlaydi.
 */
export function GameTopicCard({
  topic,
  query,
  index = 0,
  onOpen,
}: {
  topic: GameTopic;
  query?: string;
  index?: number;
  onOpen: () => void;
}) {
  const t = useTranslations("games");
  const locale = useLocale() as Locale;
  const subject = topic.subject ? getLocalized(topic.subject.title, locale) : null;

  return (
    <article
      data-subject-tone={subjectTone(topic.subject?.slug)}
      className="game-anim-up group/card border-border bg-surface relative flex h-full flex-col overflow-hidden rounded-[22px] border-2 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[var(--subject)] hover:shadow-[0_18px_40px_-18px_rgb(15_23_42/0.35)] motion-reduce:hover:translate-y-0"
      style={{ animationDelay: `${Math.min(index, 11) * 40}ms`, animationFillMode: "both" }}
    >
      {/* Butun karta — bitta tugma: ichki bloklar `relative` bo'lgani uchun sarlavhadagi
          `after:inset-0` faqat «mini slayd»ni qoplardi; shu sabab qoplama kartaning o'z bolasi. */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("card.open", { topic: topic.title })}
        data-testid="game-topic-open"
        className="focus-visible:ring-game-indigo/50 absolute inset-0 z-[2] cursor-pointer rounded-[20px] focus-visible:ring-4 focus-visible:outline-none"
      />
      <div className="relative bg-[var(--subject-soft)] px-[18px] pt-[18px]">
        {/* Orqadagi varaq — «mini slayd» ishorasi; hover'da ko'tariladi. */}
        <span
          aria-hidden
          className="absolute inset-x-[30px] top-2.5 bottom-0 rounded-t-[14px] bg-[var(--subject-soft-2)] transition-transform duration-300 group-hover/card:-translate-y-1 motion-reduce:transition-none"
        />
        <div className="bg-surface relative flex min-h-[104px] flex-col gap-2 rounded-t-[14px] py-4 pr-[18px] pl-[22px] shadow-[0_8px_24px_-14px_rgb(15_23_42/0.3)]">
          <span
            aria-hidden
            className="absolute top-4 bottom-4 left-0 w-1 rounded-r-full bg-[var(--subject)]"
          />
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <span className="flex min-w-0 items-center gap-1.5 tracking-[0.6px] text-[var(--subject-ink)] uppercase">
              {subject ? (
                <>
                  <span
                    aria-hidden
                    className="size-2.5 flex-none rounded-[3px] bg-[var(--subject)]"
                  />
                  <span className="truncate">{subject}</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5 flex-none" aria-hidden />
                  <span className="truncate">{t("card.freeTopic")}</span>
                </>
              )}
            </span>
            <span className="ml-auto flex-none rounded-full bg-[var(--subject-soft)] px-2.5 py-1 text-[var(--subject-ink)]">
              {t("page.grade", { grade: topic.grade })}
            </span>
          </div>
          <h3 className="text-foreground text-[19px] leading-[1.25] font-extrabold tracking-[-0.3px]">
            <Highlight text={topic.title} query={query} />
          </h3>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 px-[18px] pt-3.5 pb-4">
        {topic.textbook ? (
          <p className="text-muted flex items-start gap-1.5 text-sm">
            <BookOpen className="mt-0.5 size-4 flex-none" aria-hidden />
            <span>
              <Highlight text={getLocalized(topic.textbook.title, locale)} query={query} />
            </span>
          </p>
        ) : (
          // Fansiz erkin mavzuda «Erkin mavzu» tepada, fan o'rnida yozilgan.
          subject && (
            <p className="text-game-brand-ink flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="size-4" aria-hidden />
              {t("card.freeTopic")}
            </p>
          )
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="flex items-center gap-1.5 text-sm text-[var(--game-text-2)]">
            <CircleHelp className="size-4" strokeWidth={2.2} aria-hidden />
            {t("card.questions", { count: topic.question_count })}
          </span>
          <span
            aria-hidden
            className="bg-game-banner text-game-brand-ink group-hover/card:bg-game-indigo flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] font-extrabold transition-colors duration-200 group-hover/card:text-white"
          >
            <Play className="size-3 fill-current" aria-hidden />
            {t("card.play")}
          </span>
        </div>
      </div>
    </article>
  );
}
