"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";
import { wordGameQueries, type WordSet } from "@/lib/word-game/api";
import type { WordLanguage, WordLevel } from "@/lib/word-game/logic";
import { WordSetModal } from "./WordSetModal";
import { WordSetPicker } from "./WordSetPicker";

/** `/games/soz-oyini/<til>/<daraja>`: shu darajaning to'plamlari. */
export function WordSetsView({ language, level }: { language: WordLanguage; level: WordLevel }) {
  const t = useTranslations("wordGame");
  const query = useQuery(wordGameQueries.sets(language, level));
  const [opened, setOpened] = useState<WordSet[] | null>(null);
  const total = query.data?.reduce((sum, item) => sum + item.count, 0);

  return (
    <div
      data-game="words"
      className="font-game text-foreground mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-8 pb-20 font-semibold sm:px-6"
    >
      <Link
        href={`${ROUTES.wordGame}?til=${language}`}
        className="text-muted hover:text-foreground inline-flex w-fit items-center gap-2 text-base font-bold"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("sets.back")}
      </Link>

      <h1 className="text-[28px] leading-tight font-extrabold tracking-[-1px] sm:text-[40px]">
        {level} · {t(`languages.${language}`)}
        {total !== undefined && ` · ${t("setup.wordsCount", { count: total })}`}
      </h1>

      <WordSetPicker language={language} level={level} onPlay={setOpened} />

      {opened && (
        <WordSetModal
          language={language}
          level={level}
          sets={opened}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  );
}
