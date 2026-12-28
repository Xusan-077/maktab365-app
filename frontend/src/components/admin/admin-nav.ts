import {
  BarChart3,
  BookOpen,
  Gamepad2,
  Inbox,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  ListChecks,
  Presentation,
  School,
  SpellCheck,
  SunSnow,
  Users,
  type LucideIcon,
} from "lucide-react";
import { booksAdminSection, booksSectionQuery } from "@/lib/admin/books-section";
import { deckAdminSection, deckSectionQuery } from "@/lib/admin/deck-list";
import { gamesAdminSection, TOPICS_SECTION } from "@/lib/admin/game-topics";
import { canSeeUsers } from "@/lib/admin/permissions";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { USERS_ANALYTICS_QUERY, usersAdminSection } from "@/lib/admin/user-params";
import type { StaffRole } from "@/lib/auth/tokens";

type Params = { get(name: string): string | null };

/** Sahifa ichki bo'limi (ilgari sahifa tabi): sidebar'da asosiy band ostida chiqadi. */
export interface AdminNavChild {
  /** `admin.nav.sections.*` kaliti. */
  key: string;
  icon: LucideIcon;
  /** Havola (til prefiksisiz, query bilan). */
  href: string;
  isActive: (pathname: string, params: Params) => boolean;
}

export interface AdminNavItem {
  /** `admin.nav.*` kaliti. */
  key: string;
  href: string;
  icon: LucideIcon;
  /** Pathname (til prefiksisiz) shu bo'limga tegishlimi. */
  isActive: (pathname: string) => boolean;
  allowed: (role: StaffRole) => boolean;
  /** Faqat asosiy admin ko'radi. */
  mainAdminOnly?: boolean;
  /** Mobil pastki menyuda doim ko'rinadi; qolganlari «Yana» ichida. */
  primary?: boolean;
  /** Bo'limlar (tablar o'rniga); asosiy band faol bo'lganda ko'rinadi. */
  children?: AdminNavChild[];
}

const within = (href: string) => (pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const ITEMS: AdminNavItem[] = [
  {
    key: "dashboard",
    primary: true,
    href: ADMIN_ROUTES.home,
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === ADMIN_ROUTES.home,
    allowed: () => true,
  },
  {
    // Maktab darsliklari va kitoblar analitikasi — bitta sahifaning tablari.
    key: "books",
    primary: true,
    href: ADMIN_ROUTES.pdfBooks,
    icon: BookOpen,
    isActive: within(ADMIN_ROUTES.pdfBooks),
    allowed: () => true,
    children: [
      {
        key: "textbooks",
        icon: BookOpen,
        href: ADMIN_ROUTES.pdfBooks,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.pdfBooks && booksAdminSection(params) === "textbooks",
      },
      {
        key: "booksAnalytics",
        icon: BarChart3,
        href: `${ADMIN_ROUTES.pdfBooks}${booksSectionQuery("analytics")}`,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.pdfBooks && booksAdminSection(params) === "analytics",
      },
    ],
  },
  {
    key: "games",
    primary: true,
    href: ADMIN_ROUTES.games,
    icon: Gamepad2,
    isActive: within(ADMIN_ROUTES.games),
    allowed: () => true,
    children: [
      {
        key: "gamesDashboard",
        icon: BarChart3,
        href: ADMIN_ROUTES.games,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.games && gamesAdminSection(params) === "dashboard",
      },
      {
        key: "gameTopics",
        icon: ListChecks,
        href: `${ADMIN_ROUTES.games}?${TOPICS_SECTION}`,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.games && gamesAdminSection(params) === "topics",
      },
    ],
  },
  {
    key: "vocabulary",
    href: ADMIN_ROUTES.vocabulary,
    icon: SpellCheck,
    isActive: within(ADMIN_ROUTES.vocabulary),
    allowed: () => true,
  },
  {
    key: "presentations",
    primary: true,
    href: ADMIN_ROUTES.presentations,
    icon: Presentation,
    isActive: (pathname) =>
      within(ADMIN_ROUTES.presentations)(pathname) || within(ADMIN_ROUTES.templateLayout)(pathname),
    allowed: () => true,
    children: [
      {
        key: "decks",
        icon: Presentation,
        href: ADMIN_ROUTES.presentations,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.presentations && deckAdminSection(params) === "list",
      },
      {
        key: "templates",
        icon: LayoutTemplate,
        href: `${ADMIN_ROUTES.presentations}${deckSectionQuery("templates")}`,
        isActive: (pathname, params) =>
          within(ADMIN_ROUTES.templateLayout)(pathname) ||
          (pathname === ADMIN_ROUTES.presentations && deckAdminSection(params) === "templates"),
      },
      {
        key: "decksAnalytics",
        icon: BarChart3,
        href: `${ADMIN_ROUTES.presentations}${deckSectionQuery("analytics")}`,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.presentations && deckAdminSection(params) === "analytics",
      },
    ],
  },
  {
    key: "messages",
    href: ADMIN_ROUTES.messages,
    icon: Inbox,
    isActive: within(ADMIN_ROUTES.messages),
    allowed: () => true,
  },
  {
    key: "subjects",
    href: ADMIN_ROUTES.subjects,
    icon: Library,
    isActive: within(ADMIN_ROUTES.subjects),
    allowed: () => true,
  },
  {
    key: "schools",
    href: ADMIN_ROUTES.schools,
    icon: School,
    isActive: within(ADMIN_ROUTES.schools),
    allowed: () => true,
  },
  {
    key: "users",
    href: ADMIN_ROUTES.users,
    icon: Users,
    isActive: within(ADMIN_ROUTES.users),
    allowed: canSeeUsers,
    children: [
      {
        key: "usersList",
        icon: Users,
        href: ADMIN_ROUTES.users,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.users && usersAdminSection(params) === "list",
      },
      {
        key: "usersAnalytics",
        icon: BarChart3,
        href: `${ADMIN_ROUTES.users}${USERS_ANALYTICS_QUERY}`,
        isActive: (pathname, params) =>
          pathname === ADMIN_ROUTES.users && usersAdminSection(params) === "analytics",
      },
    ],
  },
  {
    key: "season",
    href: ADMIN_ROUTES.season,
    icon: SunSnow,
    isActive: within(ADMIN_ROUTES.season),
    allowed: canSeeUsers,
    mainAdminOnly: true,
  },
];

export const adminNavFor = (role: StaffRole, isMainAdmin = false) =>
  ITEMS.filter((item) => item.allowed(role) && (isMainAdmin || !item.mainAdminOnly));
