import { BookOpen, CircleHelp, Gamepad2, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/pdf/JsonLd";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Reveal } from "@/components/ui/reveal";
import { Skeleton } from "@/components/ui/Skeleton";
import type { GameTopic } from "@/lib/games/api";
import { getGameTopics } from "@/lib/games/server";
import { subjectTone } from "@/lib/games/subject-tone";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { SITE_URL } from "@/lib/i18n/seo";
import { breadcrumbList, gameTopicJsonLd } from "@/lib/seo/jsonld";
import { gameTopicPath, pdfBookPath, ROUTES } from "@/lib/utils/routes";
import { GameTopicPlay } from "./GameTopicPlay";

/** «Boshqa mavzular» ro'yxatida shuncha. */
const RELATED_COUNT = 12;

const container = "max-w-site mx-auto flex w-full flex-col gap-10 px-4 pt-8 pb-20 sm:px-6 sm:pt-10";

/**
 * O'yin mavzusi sahifasi (server): sarlavha va qisqa ma'lumot, uchta o'yin (`GameTopicPlay`),
 * qanday o'ynalishi, darslikka havola va shu fan/sinfning boshqa mavzulari (ichki havolalar).
 */
export async function GameTopicLanding({ topic, locale }: { topic: GameTopic; locale: Locale }) {
  const [t, tn, tg, related] = await Promise.all([
    getTranslations({ locale, namespace: "games.topicPage" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "games.page" }),
    getGameTopics({ grade: topic.grade, subject: topic.subject?.slug }).catch(() => []),
  ]);
  const subject = topic.subject ? getLocalized(topic.subject.title, locale) : null;
  const textbook = topic.textbook ? getLocalized(topic.textbook.title, locale) : null;
  const textbookPath = topic.textbook
    ? pdfBookPath({ grade: topic.grade, slug: topic.textbook.slug })
    : null;
  const others = related.filter((item) => item.id !== topic.id).slice(0, RELATED_COUNT);
  const values = { topic: topic.title, grade: topic.grade, count: topic.question_count };
  const description = subject
    ? t("metaDescription", { ...values, subject })
    : t("metaDescriptionFree", values);

  return (
    <div className={`font-game text-foreground ${container}`}>
      <Breadcrumbs
        items={[
          { label: tn("home"), href: ROUTES.home },
          { label: tg("title"), href: ROUTES.games },
          { label: topic.title },
        ]}
      />

      <Reveal immediate>
        <header
          data-subject-tone={subjectTone(topic.subject?.slug)}
          className="flex flex-col gap-4 rounded-2xl bg-[var(--subject-soft)] p-6 sm:p-10"
        >
          <p className="text-sm font-medium text-[var(--subject-ink)]">
            {subject ? `${subject} · ` : ""}
            {t("eyebrow", { grade: topic.grade })}
          </p>
          <h1 className="text-3xl leading-tight font-medium tracking-[-0.02em] sm:text-[2.5rem]">
            {topic.title}
          </h1>
          <p className="text-muted max-w-prose text-lg">
            {t("lead", { count: topic.question_count })}
          </p>
          <ul className="flex flex-wrap gap-2 text-sm font-medium">
            <li className="bg-surface flex items-center gap-1.5 rounded-full px-3 py-1.5">
              <CircleHelp className="size-4" aria-hidden />
              {t("statQuestions", { count: topic.question_count })}
            </li>
            <li className="bg-surface flex items-center gap-1.5 rounded-full px-3 py-1.5">
              <Gamepad2 className="size-4" aria-hidden />
              {t("statGames")}
            </li>
            <li className="bg-surface flex items-center gap-1.5 rounded-full px-3 py-1.5">
              <Sparkles className="size-4" aria-hidden />
              {t("statFree")}
            </li>
          </ul>
        </header>
      </Reveal>

      <section aria-labelledby="topic-games" className="flex flex-col gap-4">
        <h2 id="topic-games" className="text-2xl font-medium">
          {t("chooseTitle")}
        </h2>
        <GameTopicPlay topic={topic} />
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="topic-how" className="flex flex-col gap-3">
          <h2 id="topic-how" className="text-2xl font-medium">
            {t("howTitle")}
          </h2>
          <ol className="text-muted flex list-decimal flex-col gap-2 pl-5">
            <li>{t("howStep1")}</li>
            <li>{t("howStep2")}</li>
            <li>{t("howStep3")}</li>
          </ol>
        </section>
        {textbook && textbookPath && (
          <section
            aria-labelledby="topic-textbook"
            className="border-border flex flex-col gap-3 rounded-2xl border-2 p-5"
          >
            <h2 id="topic-textbook" className="text-xl font-medium">
              {t("textbookTitle")}
            </h2>
            <p className="text-muted">{t("textbookText", { textbook })}</p>
            <Link
              href={textbookPath}
              className="text-link flex items-center gap-1.5 self-start font-medium hover:underline"
            >
              <BookOpen className="size-4" aria-hidden />
              {t("openTextbook")}
            </Link>
          </section>
        )}
      </div>

      {others.length > 0 && (
        <section aria-labelledby="topic-related" className="flex flex-col gap-4">
          <h2 id="topic-related" className="text-2xl font-medium">
            {t("relatedTitle")}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((item) => (
              <li key={item.id}>
                <Link
                  href={gameTopicPath(item.slug)}
                  className="border-border bg-surface hover:border-game-indigo flex min-h-14 flex-col justify-center rounded-xl border-2 px-3.5 py-2.5 transition-colors"
                >
                  <span className="line-clamp-2 font-medium">{item.title}</span>
                  <span className="text-muted text-sm">
                    {t("statQuestions", { count: item.question_count })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href={ROUTES.games} className="text-link self-start font-medium hover:underline">
            {t("allGames")} →
          </Link>
        </section>
      )}

      <JsonLd
        data={breadcrumbList(SITE_URL, locale, [
          { name: tn("home"), path: ROUTES.home },
          { name: tg("title"), path: ROUTES.games },
          { name: topic.title, path: gameTopicPath(topic.slug) },
        ])}
      />
      <JsonLd
        data={gameTopicJsonLd(SITE_URL, locale, topic, { description, subject, textbookPath })}
      />
    </div>
  );
}

export function GameTopicLandingSkeleton() {
  return (
    <div className={container} aria-busy>
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
    </div>
  );
}
