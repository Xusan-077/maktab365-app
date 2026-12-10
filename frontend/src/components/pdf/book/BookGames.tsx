import { Gamepad2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { GameTopic } from "@/lib/games/api";
import { Link } from "@/lib/i18n/navigation";
import { gameTopicPath, ROUTES } from "@/lib/utils/routes";
import { sectionHeading } from "./book-styles";

/** Sahifada shuncha mavzu; qolgani «Barcha o'yinlar» orqali. */
const VISIBLE_TOPICS = 12;

/**
 * Darslik mavzulari bo'yicha o'yinlar (server): har mavzu — o'yin mavzusi sahifasiga oddiy havola
 * (qidiruv tizimlari mavzu sahifalarini shu yerdan topadi). Mavzu bo'lmasa blok chiqmaydi.
 */
export async function BookGames({
  topics,
  grade,
  subject,
}: {
  topics: GameTopic[];
  grade: number;
  subject: string;
}) {
  if (topics.length === 0) return null;
  const t = await getTranslations("pdfBooks.page.games");
  const visible = topics.slice(0, VISIBLE_TOPICS);
  const rest = topics.length - visible.length;
  return (
    <section aria-labelledby="book-games" data-testid="book-games" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h2 id="book-games" className={sectionHeading}>
          {t("title")}
        </h2>
        <p className="text-muted max-w-prose">{t("lead")}</p>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {visible.map((topic) => (
          <li key={topic.id}>
            <Link
              href={gameTopicPath(topic.slug)}
              className="border-border hover:border-primary-600 hover:bg-subtle flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors"
            >
              <Gamepad2 className="text-primary-600 size-5 flex-none" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 font-semibold break-words">{topic.title}</span>
                <span className="text-muted text-sm">
                  {t("questions", { count: topic.question_count })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href={`${ROUTES.games}?${new URLSearchParams({ grade: String(grade), subject })}`}
        className="text-link self-start font-semibold hover:underline"
      >
        {rest > 0 ? t("more", { count: rest }) : t("all")} →
      </Link>
    </section>
  );
}
