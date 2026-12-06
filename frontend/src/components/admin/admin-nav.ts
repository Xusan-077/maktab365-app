import {
  BarChart3,
  BookMarked,
  BookOpen,
  Gamepad2,
  Inbox,
  LayoutDashboard,
  Library,
  LayoutTemplate,
  Presentation,
  FilePlus2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { canSeeUsers } from "@/lib/admin/permissions";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import type { StaffRole } from "@/lib/auth/tokens";

export interface AdminNavItem {
  /** `admin.nav.*` kaliti. */
  key: string;
  href: string;
  icon: LucideIcon;
  /** Pathname (til prefiksisiz) shu bo'limga tegishlimi. */
  isActive: (pathname: string) => boolean;
  allowed: (role: StaffRole) => boolean;
}

const within = (href: string) => (pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const ITEMS: AdminNavItem[] = [
  {
    key: "dashboard",
    href: ADMIN_ROUTES.home,
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === ADMIN_ROUTES.home,
    allowed: () => true,
  },
  {
    key: "textbooks",
    href: ADMIN_ROUTES.pdfBooks,
    icon: BookOpen,
    isActive: within(ADMIN_ROUTES.pdfBooks),
    allowed: () => true,
  },
  {
    key: "library",
    href: ADMIN_ROUTES.library,
    icon: BookMarked,
    isActive: within(ADMIN_ROUTES.library),
    allowed: () => true,
  },
  {
    key: "games",
    href: ADMIN_ROUTES.games,
    icon: Gamepad2,
    isActive: within(ADMIN_ROUTES.games),
    allowed: () => true,
  },
  {
    key: "presentations",
    href: ADMIN_ROUTES.presentations,
    icon: Presentation,
    isActive: within(ADMIN_ROUTES.presentations),
    allowed: () => true,
  },
  {
    key: "deckAdd",
    href: ADMIN_ROUTES.deckAdd,
    icon: FilePlus2,
    isActive: within(ADMIN_ROUTES.deckAdd),
    allowed: () => true,
  },
  {
    key: "templates",
    href: ADMIN_ROUTES.templates,
    icon: LayoutTemplate,
    isActive: within(ADMIN_ROUTES.templates),
    allowed: () => true,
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
    key: "stats",
    href: ADMIN_ROUTES.stats,
    icon: BarChart3,
    isActive: within(ADMIN_ROUTES.stats),
    allowed: () => true,
  },
  {
    key: "users",
    href: ADMIN_ROUTES.users,
    icon: Users,
    isActive: within(ADMIN_ROUTES.users),
    allowed: canSeeUsers,
  },
];

export const adminNavFor = (role: StaffRole) => ITEMS.filter((item) => item.allowed(role));
