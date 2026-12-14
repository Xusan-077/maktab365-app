"use client";

import { useTranslations } from "next-intl";
import { TeacherPresentationCatalogView } from "@/components/teacher-presentations/TeacherPresentationCatalogView";
import { ROUTES } from "@/lib/utils/routes";
import { StudentGradeGate } from "./StudentGradeGate";

/** `/student/presentations`: saytdagi taqdimotlar — faqat o'quvchining sinfi. */
export function StudentPresentations() {
  const t = useTranslations("studentMap");
  const tp = useTranslations("presentationsCatalog");
  return (
    <StudentGradeGate title={tp("title")} noGrade={t("noGrade")}>
      {(grade) => (
        <TeacherPresentationCatalogView
          path={ROUTES.cabinetPresentations}
          grade={grade}
          lead={t("presentationsLead", { grade })}
        />
      )}
    </StudentGradeGate>
  );
}
