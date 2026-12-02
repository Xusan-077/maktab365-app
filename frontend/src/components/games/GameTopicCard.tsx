"use client";

import { CircleHelp, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { GameTopic } from "@/lib/games/api";
import { GAME_IDS, GAME_KEYS, type GameId } from "@/lib/games/config";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { cn } from "@/lib/utils/cn";
import { GameGlyph } from "./GameIcon";

/** Qidirilgan so'zni ajratib ko'rsatadi. */
function Highlight({ text, query }: { text: string; query?: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (!query || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-game-gold-ring text-foreground rounded-[4px] px-0.5">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  );
}

/**
 * Mavzu kartasi: sinf raqami, fan, nom, darslik (erkin mavzuda — «Erkin mavzu»), savollar soni va
 * 3 o'yin tugmasi. Kartaning istalgan joyini bosish modalni ochadi (`onOpen`; tepada tanlangan
 * o'yin bo'lsa — shu o'yin bilan). Tanlangan o'yin (`mode`) tugmasi nomi bilan ochiq turadi,
 * qolganlari — hover/fokusda.
 */
export function GameTopicCard({
  topic,
  query,
  index = 0,
  mode = null,
  onPlay,
  onOpen,
}: {
  topic: GameTopic;
  query?: string;
  index?: number;
  mode?: GameId | null;
  onPlay: (game: GameId) => void;
  onOpen?: () => void;
}) {
  const t = useTranslations("games");
  const locale = useLocale() as Locale;
  const open = onOpen ?? (() => onPlay(mode ?? GAME_IDS[0]));

  return (
    <article
      data-game={mode ? GAME_KEYS[mode] : undefined}
      className={cn(
        "game-anim-up group/card bg-surface relative flex h-full flex-col rounded-[24px] border-2 p-5 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 motion-reduce:hover:translate-y-0",
        mode
          ? "border-[var(--game-ring)] shadow-[0_4px_0_var(--game-ring)] hover:border-[var(--game)] hover:shadow-[0_8px_0_var(--game)]"
          : "border-border hover:border-game-brand-ring shadow-[0_4px_0_var(--color-border)] hover:shadow-[0_8px_0_var(--color-game-indigo)]",
      )}
      style={{ animationDelay: `${Math.min(index, 11) * 40}ms`, animationFillMode: "both" }}
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className={cn(
            "flex size-14 flex-none flex-col items-center justify-center rounded-[16px] leading-none transition-colors duration-200",
            mode
              ? "bg-[var(--game-soft)] text-[var(--game-ink)]"
              : "bg-game-banner text-game-brand-ink",
          )}
        >
          <span className="text-[24px] font-extrabold tracking-[-1px]">{topic.grade}</span>
          <span className="mt-0.5 text-[11px] font-bold">{t("card.gradeUnit")}</span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            {topic.subject && (
              <span className="text-foreground font-bold">
                {getLocalized(topic.subject.title, locale)}
              </span>
            )}
            <span className="sr-only">{t("page.grade", { grade: topic.grade })}</span>
            <span className="flex items-center gap-1 text-[var(--game-text-2)]">
              <CircleHelp className="size-3.5" aria-hidden />
              {t("card.questions", { count: topic.question_count })}
            </span>
          </div>
          <h3 className="text-foreground mt-1 text-[19px] leading-[1.3] font-extrabold tracking-[-0.3px]">
            <button
              type="button"
              onClick={open}
              className="text-left after:absolute after:inset-0 after:rounded-[22px] focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-[var(--color-game-indigo)]/50"
            >
              <Highlight text={topic.title} query={query} />
            </button>
          </h3>
        </div>
      </div>

      {topic.textbook ? (
        <p className="text-muted mt-2.5 text-sm">
          <Highlight text={getLocalized(topic.textbook.title, locale)} query={query} />
        </p>
      ) : (
        <p className="text-game-brand-ink mt-2.5 flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="size-4" aria-hidden />
          {t("card.freeTopic")}
        </p>
      )}

      <div className="relative z-[1] mt-auto flex flex-wrap items-center gap-2 pt-4">
        {GAME_IDS.map((game) => {
          const key = GAME_KEYS[game];
          const name = t(`list.${key}.name`);
          const expanded = mode === game;
          return (
            <button
              key={game}
              type="button"
              data-game={key}
              onClick={() => onPlay(game)}
              aria-label={t("card.playGame", { topic: topic.title, game: name })}
              title={name}
              className={cn(
                "group/pill focus-visible:ring-game-indigo/50 flex h-11 items-center rounded-[14px] text-white transition-[transform,box-shadow,background-color,opacity] duration-200 focus-visible:ring-4 focus-visible:outline-none active:translate-y-[2px] active:shadow-none",
                "bg-[var(--game)] shadow-[0_3px_0_var(--game-deep)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
                mode && !expanded && "opacity-55 hover:opacity-100 focus-visible:opacity-100",
              )}
            >
              <span className="flex size-11 flex-none items-center justify-center">
                <GameGlyph game={game} size={22} />
              </span>
              <span
                aria-hidden
                className={cn(
                  "grid transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)]",
                  expanded
                    ? "grid-cols-[1fr]"
                    : cn(
                        "grid-cols-[0fr]",
                        !mode &&
                          "group-hover/pill:grid-cols-[1fr] group-focus-visible/pill:grid-cols-[1fr]",
                      ),
                )}
              >
                <span className="overflow-hidden pr-0 text-[15px] font-bold whitespace-nowrap">
                  <span className="block pr-4">{name}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
