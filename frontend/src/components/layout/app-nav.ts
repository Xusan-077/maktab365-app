import {
  BookOpen,
  FileText,
  Gamepad2,
  House,
  Medal,
  Presentation,
  RotateCcw,
  Trophy,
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

/** O'quvchi: Bosh sahifa · Darsliklar · Taqdimotlar · Daraja · Xatolarim · Reyting. */
const STUDENT_NAV: AppNavItem[] = [
  {
    labelKey: "cabinet.nav.home",
    href: ROUTES.cabinet,
    icon: House,
    isActive: exact(ROUTES.cabinet),
  },
  {
    labelKey: "cabinet.nav.textbooks",
    href: ROUTES.cabinetTextbooks,
    icon: FileText,
    isActive: within(ROUTES.cabinetTextbooks),
  },
  {
    labelKey: "cabinet.nav.presentations",
    href: ROUTES.cabinetPresentations,
    icon: Presentation,
    isActive: within(ROUTES.cabinetPresentations),
  },
  {
    labelKey: "cabinet.nav.level",
    href: ROUTES.cabinetLevel,
    icon: Medal,
    isActive: within(ROUTES.cabinetLevel),
  },
  {
    labelKey: "cabinet.nav.mistakes",
    href: ROUTES.cabinetMistakes,
    icon: RotateCcw,
    isActive: within(ROUTES.cabinetMistakes),
  },
  {
    labelKey: "cabinet.nav.rating",
    href: ROUTES.cabinetRating,
    icon: Trophy,
    isActive: within(ROUTES.cabinetRating),
  },
];

/** O'qituvchi: Bosh sahifa · Darsliklar · Taqdimotlar · O'yinlarim. */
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
    labelKey: "teacher.nav.rating",
    href: ROUTES.teacherRating,
    icon: Trophy,
    isActive: within(ROUTES.teacherRating),
  },
];

export const appNavFor = (base: PanelBase) => (base === "ustoz" ? TEACHER_NAV : STUDENT_NAV);
