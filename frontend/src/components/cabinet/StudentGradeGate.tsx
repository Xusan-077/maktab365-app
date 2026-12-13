import type { ReactNode } from "react";
import { GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMe } from "@/hooks/useMe";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";

/** O'quvchi paneli bo'limlari faqat o'quvchining sinfi bo'yicha: sinf yo'q bo'lsa — sozlamalarga. */
export function StudentGradeGate({
  title,
  noGrade,
  children,
}: {
  title: string;
  noGrade: string;
  children: (grade: number) => ReactNode;
}) {
  const t = useTranslations("studentMap.textbooks");
  const me = useMe();
  const grade = me.data?.role === "student" ? (me.data.grade ?? null) : null;
  if (grade !== null) return children(grade);

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={title} />
      {me.isPending ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : (
        <EmptyState
          icon={GraduationCap}
          action={
            <Link href={ROUTES.settings} className={buttonVariants({ variant: "secondary" })}>
              {t("setGrade")}
            </Link>
          }
        >
          {noGrade}
        </EmptyState>
      )}
    </div>
  );
}
