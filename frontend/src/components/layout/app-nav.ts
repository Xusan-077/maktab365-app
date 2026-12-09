import {
  Bookmark,
  BookOpen,
  ChartColumn,
  FileText,
  GraduationCap,
  Gamepad2,
  House,
  Presentation,
  type LucideIcon,
} from "lucide-react";
import { ROUTES, type PanelBase } from "@/lib/utils/routes";

export interface AppNavItem {
  /** To'liq i18n kaliti. */
  labelKey: string;
  href: string;
  icon: LucideIcon;
  /** Pathname (til prefiksisiz) shu bo'limga tegishlimi. */
  isActive: (pathname: string) => boolean;
  /** Ichki bandlar (sidebar'da sarlavha ostida): «Shaxsiy» va «Websaytdagi». */
  children?: AppNavChild[];
}

export interface AppNavChild {
  labelKey: string;
  href: string;
  isActive: (pathname: string) => boolean;
}

const exact = (href: string) => (pathname: string) => pathname === href;
const within = (href: string) => (pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** "Darsliklar" ochiq katalogga olib boradi (panel qobig'idan tashqarida), shuning uchun faol emas. */
const textbooks = (labelKey: string): AppNavItem => ({
  labelKey,
  href: ROUTES.textbooks,
  icon: FileText,
  isActive: () => false,
});

/** O'quvchi: Bosh sahifa · Darsliklar · Fanlarim · Natijalar · Saqlanganlar. */
const STUDENT_NAV: AppNavItem[] = [
  {
    labelKey: "cabinet.nav.home",
    href: ROUTES.cabinet,
    icon: House,
    isActive: exact(ROUTES.cabinet),
  },
  textbooks("cabinet.nav.textbooks"),
  {
    labelKey: "cabinet.nav.subjects",
    href: ROUTES.cabinetSubjects,
    icon: GraduationCap,
    isActive: within(ROUTES.cabinetSubjects),
  },
  {
    labelKey: "cabinet.nav.results",
    href: ROUTES.cabinetResults,
    icon: ChartColumn,
    isActive: within(ROUTES.cabinetResults),
  },
  {
    labelKey: "cabinet.nav.saved",
    href: ROUTES.cabinetSaved,
    icon: Bookmark,
    isActive: within(ROUTES.cabinetSaved),
  },
];

/** O'qituvchi: Bosh sahifa · Darsliklar · Taqdimotlar · O'yinlarim · Saqlanganlar. */
const TEACHER_NAV: AppNavItem[] = [
  {
    labelKey: "teacher.nav.home",
    href: ROUTES.teacher,
    icon: BookOpen,
    isActive: exact(ROUTES.teacher),
  },
  {
    labelKey: "teacher.nav.textbooks",
    href: ROUTES.teacherTextbooks,
    icon: FileText,
    isActive: within(ROUTES.teacherTextbooks),
  },
  {
    labelKey: "teacher.nav.presentations",
    href: ROUTES.teacherPresentations,
    icon: Presentation,
    isActive: within(ROUTES.teacherPresentations),
    children: [
      {
        labelKey: "teacher.nav.mine",
        href: ROUTES.teacherPresentations,
        isActive: (pathname) =>
          within(ROUTES.teacherPresentations)(pathname) &&
          !within(ROUTES.teacherPresentationCatalog)(pathname),
      },
      {
        labelKey: "teacher.nav.site",
        href: ROUTES.teacherPresentationCatalog,
        isActive: within(ROUTES.teacherPresentationCatalog),
      },
    ],
  },
  {
    labelKey: "teacher.nav.games",
    href: ROUTES.teacherGames,
    icon: Gamepad2,
    isActive: (pathname) =>
      within(ROUTES.teacherGames)(pathname) || within(ROUTES.teacherGameCatalog)(pathname),
    children: [
      {
        labelKey: "teacher.nav.mine",
        href: ROUTES.teacherGames,
        isActive: within(ROUTES.teacherGames),
      },
      {
        labelKey: "teacher.nav.site",
        href: ROUTES.teacherGameCatalog,
        isActive: within(ROUTES.teacherGameCatalog),
      },
    ],
  },
  {
    labelKey: "teacher.nav.saved",
    href: ROUTES.teacherSaved,
    icon: Bookmark,
    isActive: within(ROUTES.teacherSaved),
  },
];

export const appNavFor = (base: PanelBase) => (base === "ustoz" ? TEACHER_NAV : STUDENT_NAV);
