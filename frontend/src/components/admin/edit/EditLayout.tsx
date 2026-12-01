import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Link } from "@/lib/i18n/navigation";

export interface EditLayoutProps {
  backHref: string;
  backLabel: string;
  title: string;
  badge: ReactNode;
  /** Chap ustun: bitta forma (+ SaveBar). */
  main: ReactNode;
  /** O'ng ustun: darhol bajariladigan amallar (nashr, fayl, xavfli zona). */
  aside: ReactNode;
  asideLabel: string;
}

/** Darslik va Kutubxona kitobi tahririning umumiy tuzilishi. */
export function EditLayout({
  backHref,
  backLabel,
  title,
  badge,
  main,
  aside,
  asideLabel,
}: EditLayoutProps) {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={backHref}
        className="text-link inline-flex items-center gap-1.5 self-start text-sm font-medium underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {backLabel}
      </Link>
      <PageHeader title={title} action={badge} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">{main}</div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4" aria-label={asideLabel}>
          {aside}
        </aside>
      </div>
    </div>
  );
}
