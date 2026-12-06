import Image from "next/image";
import { Layers } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import type { DemoDeckSummary } from "@/lib/presentation-demo/decks";
import { presentationDemoPath } from "@/lib/utils/routes";
import { SlideThumbnail } from "./SlideThumbnail";

/**
 * `/taqdimotlar` sahifasida demo taqdimot kartalari, natijalardan oldin (faqat `isDemoEnabled()` da;
 * alohida sarlavhasiz). Hamma taqdimot uchun bitta karta: tepada — birinchi slayd (HTML taqdimotda
 * uning rasmi, JSON'da slaydning o'zi kichraytirilgan), ostida mavzu va slaydlar soni.
 */
export async function DemoDecksSection({ decks }: { decks: DemoDeckSummary[] }) {
  if (decks.length === 0) return null;
  const t = await getTranslations("presentationDemo.catalog");
  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {decks.map((item) => (
        <li key={item.slug}>
          <DemoDeckCard item={item} slidesLabel={t("slides", { count: item.slides })} />
        </li>
      ))}
    </ul>
  );
}

function DemoDeckCard({ item, slidesLabel }: { item: DemoDeckSummary; slidesLabel: string }) {
  return (
    <Link
      href={presentationDemoPath(item.slug)}
      className="group border-border bg-surface focus-visible:ring-ring hover:border-primary-600 flex h-full flex-col overflow-hidden rounded-2xl border transition-colors focus-visible:ring-4 focus-visible:outline-none"
      data-testid="presentation-demo-card"
    >
      <div className="bg-subtle relative aspect-video overflow-hidden">
        {item.cover.kind === "image" ? (
          <Image
            src={item.cover.src}
            alt=""
            fill
            sizes="(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <SlideThumbnail deck={item.cover.deck} />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {item.kicker ? (
          <p className="text-muted truncate text-xs font-bold tracking-wide uppercase">
            {item.kicker}
          </p>
        ) : null}
        <p className="line-clamp-2 font-bold text-pretty">{item.title}</p>
        {item.subtitle ? (
          <p className="text-muted line-clamp-2 text-[0.9375rem] text-pretty">{item.subtitle}</p>
        ) : null}
        <p className="text-muted mt-auto flex items-center gap-1 pt-1 text-sm">
          <Layers className="size-4" aria-hidden />
          {slidesLabel}
        </p>
      </div>
    </Link>
  );
}
