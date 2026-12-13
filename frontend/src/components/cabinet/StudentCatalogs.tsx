"use client";

import { useTranslations } from "next-intl";
import { TeacherGameCatalogView } from "@/components/teacher-games/TeacherGameCatalogView";
import { TeacherPresentationCatalogView } from "@/components/teacher-presentations/TeacherPresentationCatalogView";
import { ROUTES } from "@/lib/utils/routes";
import { StudentGradeGate } from "./StudentGradeGate";

/** `/kabinet/oyinlar`: saytdagi o'yinlar — faqat o'quvchining sinfi. */
export function StudentGames() {
  const t = useTranslations("studentMap");
  const tg = useTranslations("games.page");
  return (
    <StudentGradeGate title={tg("title")} noGrade={t("noGrade")}>
      {(grade) => (
        <TeacherGameCatalogView
          path={ROUTES.cabinetGames}
          grade={grade}
          lead={t("gamesLead", { grade })}
        />
      )}
    </StudentGradeGate>
  );
}

/** `/kabinet/taqdimotlar`: saytdagi taqdimotlar — faqat o'quvchining sinfi. */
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
