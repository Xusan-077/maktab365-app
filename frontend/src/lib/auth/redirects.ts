import { appBaseOfPath, dashboardPath, PROTECTED_ROUTES, ROUTES } from "@/lib/utils/routes";
import { loginModalPath } from "./login-modal";
import type { PanelRole, StaffRole } from "./tokens";

export interface RedirectSession {
  user?: { role?: PanelRole; staff?: StaffRole | null; onboarded?: boolean } | null;
}

export interface RedirectInput {
  /** Til prefiksisiz yo'l (`/student/textbooks`). */
  path: string;
  /** Kirishdan keyin qaytish uchun to'liq yo'l (til prefiksi va query bilan). */
  returnTo: string;
  session: RedirectSession | null;
}

const isUnder = (path: string, route: string) => path === route || path.startsWith(`${route}/`);
const isProtected = (path: string) => PROTECTED_ROUTES.some((route) => isUnder(path, route));

/**
 * Proxy yo'naltirishi (til prefiksisiz natija yoki `null`):
 * - kirmagan: `/admin` → admin kirish sahifasi `/login?callbackUrl=…`; o'quvchi/teacher sahifalari va
 *   onboarding → bosh sahifa + kirish modali (`/?kirish=1&callbackUrl=…`);
 * - xodim (admin yoki muharrir): `/admin` onboarding'siz ochiladi, kirish sahifasidan → `/admin` (aks
 *   holda admin subdomenidan asosiy saytga chiqib ketadi, u yerda esa sessiya yo'q);
 * - admin (`staff: "admin"`): ochiq sayt yo'naltirilmaydi (saytni oddiy foydalanuvchidek ko'radi);
 *   o'quvchi/teacher panellari, sozlamalar va onboarding → `/admin`;
 * - sessiya (`onboarded`/`role` sessiyada): onboarding tugamagan → `/onboarding`;
 *   tugagan → kirish/kod/onboarding sahifasidan va boshqa rol paneli → o'z paneli (`/student` | `/teacher`).
 */
export function resolveAuthRedirect({ path, returnTo, session }: RedirectInput): string | null {
  if (!session) {
    if (isUnder(path, ROUTES.admin)) {
      return `${ROUTES.login}?${new URLSearchParams({ callbackUrl: returnTo })}`;
    }
    if (isProtected(path) || isUnder(path, ROUTES.onboarding)) {
      return loginModalPath({ callbackUrl: returnTo });
    }
    return null;
  }

  const user = session.user;
  const onAuthPage = isUnder(path, ROUTES.login);
  if (user?.staff) {
    if (isUnder(path, ROUTES.admin)) return null;
    if (onAuthPage) return ROUTES.admin;
  }
  if (user?.staff === "admin") {
    const learnerOnly = isProtected(path) || isUnder(path, ROUTES.onboarding);
    return learnerOnly ? ROUTES.admin : null;
  }
  if (typeof user?.onboarded !== "boolean" || !user.role) return null;
  if (!user.onboarded) {
    return isProtected(path) || onAuthPage ? ROUTES.onboarding : null;
  }
  const home = dashboardPath(user.role);
  if (isUnder(path, ROUTES.onboarding) || onAuthPage) return home;
  const panel = appBaseOfPath(path);
  return panel && appBaseOfPath(home) !== panel ? home : null;
}
