import { ArrowRight, BookOpen, CircleHelp, Gamepad2, Play, Sparkles } from "lucide-react";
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
          className="relative grid gap-8 overflow-hidden rounded-[2rem] bg-[var(--subject-soft)] p-6 ring-1 ring-black/5 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-end"
        >
          <span
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle,rgb(0_0_0/0.07)_1.5px,transparent_1.5px)] bg-[length:22px_22px]"
          />
          <div className="relative flex flex-col gap-4">
            <p className="bg-surface/80 w-fit rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--subject-ink)]">
              {subject ? `${subject} · ` : ""}
              {t("eyebrow", { grade: topic.grade })}
            </p>
            <h1 className="max-w-3xl text-3xl leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-5xl">
              {topic.title}
            </h1>
            <p className="text-muted max-w-prose text-lg">
              {t("lead", { count: topic.question_count })}
            </p>
            <a
              href="#topic-games"
              className="bg-foreground text-background focus-visible:ring-ring/50 mt-2 inline-flex h-12 w-fit items-center gap-2 rounded-full px-6 font-semibold transition-transform hover:scale-[1.02] focus-visible:ring-4 focus-visible:outline-none motion-reduce:transition-none"
            >
              <Play className="size-4 fill-current" aria-hidden />
              {t("chooseTitle")}
            </a>
          </div>
          <ul className="relative grid grid-cols-3 gap-3 text-center lg:w-96">
            {[
              { icon: CircleHelp, text: t("statQuestions", { count: topic.question_count }) },
              { icon: Gamepad2, text: t("statGames") },
              { icon: Sparkles, text: t("statFree") },
            ].map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="bg-surface flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-4 text-sm font-semibold shadow-sm"
              >
                <Icon className="size-5 text-[var(--subject-ink)]" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </header>
      </Reveal>

      <section aria-labelledby="topic-games" className="flex flex-col gap-4">
        <h2 id="topic-games" className="scroll-mt-24 text-2xl font-semibold">
          {t("chooseTitle")}
        </h2>
        <GameTopicPlay topic={topic} />
      </section>

      <section aria-labelledby="topic-how" className="flex flex-col gap-4">
        <h2 id="topic-how" className="text-2xl font-semibold">
          {t("howTitle")}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {(["howStep1", "howStep2", "howStep3"] as const).map((key, index) => (
            <li
              key={key}
              className="border-border bg-surface flex flex-col gap-3 rounded-3xl border p-5"
            >
              <span className="bg-subtle text-link flex size-10 items-center justify-center rounded-full text-lg font-semibold tabular-nums">
                {index + 1}
              </span>
              <p className="text-muted leading-relaxed">{t(key)}</p>
            </li>
          ))}
        </ol>
      </section>

      {textbook && textbookPath && (
        <section
          aria-labelledby="topic-textbook"
          className="border-border bg-subtle flex flex-col gap-4 rounded-3xl border p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-4">
            <span className="bg-surface text-link flex size-12 shrink-0 items-center justify-center rounded-2xl shadow-sm">
              <BookOpen className="size-6" aria-hidden />
            </span>
            <div className="flex flex-col gap-1">
              <h2 id="topic-textbook" className="text-xl font-semibold">
                {t("textbookTitle")}
              </h2>
              <p className="text-muted">{t("textbookText", { textbook })}</p>
            </div>
          </div>
          <Link
            href={textbookPath}
            className="bg-foreground text-background focus-visible:ring-ring/50 inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 font-semibold transition-transform hover:scale-[1.02] focus-visible:ring-4 focus-visible:outline-none motion-reduce:transition-none"
          >
            {t("openTextbook")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="topic-related" className="flex flex-col gap-4">
          <h2 id="topic-related" className="text-2xl font-semibold">
            {t("relatedTitle")}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((item) => (
              <li key={item.id}>
                <Link
                  href={gameTopicPath(item.slug)}
                  className="border-border bg-surface hover:bg-subtle focus-visible:ring-ring/50 flex min-h-14 flex-col justify-center rounded-2xl border px-4 py-3 transition-colors focus-visible:ring-4 focus-visible:outline-none"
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
