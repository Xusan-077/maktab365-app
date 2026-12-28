import type { ComponentType, ReactNode } from "react";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";

interface InfoCardProps {
  title: ReactNode;
  text: ReactNode;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** `#bo'lim` — sahifa ichidagi havola, `https://…` — tashqi, boshqasi — ichki marshrut. */
  href?: string;
}

const cardClass =
  "border-border bg-surface relative flex h-full flex-col gap-3 rounded-2xl border p-6";

/** Yassi ma'lumot kartasi (ikonka, sarlavha, matn); `href` berilsa butun karta havola. */
export function InfoCard({ title, text, icon: Icon, href }: InfoCardProps) {
  const body = (
    <>
      <SeasonDecor kind="card" />
      {Icon && (
        <span className="border-input-border text-primary-600 flex size-10 items-center justify-center rounded-lg border">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <h3 className="text-base font-medium tracking-tight">{title}</h3>
      <p className="text-muted text-sm leading-relaxed">{text}</p>
    </>
  );
  if (!href) return <div className={cardClass}>{body}</div>;

  const linkClass = cn(cardClass, "hover:bg-subtle transition-colors");
  if (href.startsWith("#") || href.startsWith("http")) {
    const external = href.startsWith("http");
    return (
      <a
        href={href}
        className={linkClass}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {body}
      </a>
    );
  }
  return (
    <Link href={href} className={linkClass}>
      {body}
    </Link>
  );
}
