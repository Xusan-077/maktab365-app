import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { Section } from "@/components/ui/Section";
import { RANK_TIERS } from "@/lib/ranks/ranks";
import { XP_BY_DIFFICULTY } from "@/lib/ranks/xp-rules";
import { CurvedWall } from "./CurvedWall";
import { JoinButton } from "./JoinButton";

const PERKS = ["xp", "rating", "mistakes"] as const;

/** Kirgan o'quvchiga nima ochiladi: unvonlar zinasi, XP, reyting, xatolar ustida ishlash. */
export function StudentSection() {
  const t = useTranslations("home.student");
  const tr = useTranslations("rank.tier");

  return (
    <Section
      id="home-student"
      centered
      title={t("title")}
      description={t("lead")}
      className="max-w-none! px-0 sm:px-0"
    >
      <CurvedWall
        label={t("ranksLabel")}
        reverse
        className="h-[calc(var(--card)*2.2)] [--card:6.5rem] lg:[--card:8.5rem]"
        items={RANK_TIERS.map((tier) => (
          <div
            key={tier}
            className="border-border bg-surface shadow-cover flex aspect-[3/4] flex-col items-center justify-center gap-3 rounded-2xl border"
          >
            <RankBadge tier={tier} division={1} size={72} />
            <span className="text-sm font-semibold">{tr(tier)}</span>
          </div>
        ))}
      />
      <div className="max-w-site mx-auto flex flex-col items-center gap-8 px-4 sm:px-8">
        <ul className="grid w-full gap-x-10 text-center sm:grid-cols-3">
          {PERKS.map((key) => (
            <li key={key} className="flex flex-col gap-1 py-4">
              <h3 className="text-lg font-semibold">{t(`perks.${key}.title`)}</h3>
              <p className="text-muted text-sm leading-relaxed">
                {t(`perks.${key}.text`, XP_BY_DIFFICULTY)}
              </p>
            </li>
          ))}
        </ul>
        <JoinButton role="student" join={t("join")} panel={t("panel")} />
      </div>
    </Section>
  );
}
