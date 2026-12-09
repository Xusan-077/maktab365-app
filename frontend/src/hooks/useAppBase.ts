"use client";

import { usePathname } from "@/lib/i18n/navigation";
import { appBaseOfPath, ROUTES, roleBase, type AppBase } from "@/lib/utils/routes";
import { useAuth } from "./useAuth";
import { useMe } from "./useMe";

const isSettingsPath = (pathname: string) =>
  pathname === ROUTES.settings || pathname.startsWith(`${ROUTES.settings}/`);

/**
 * Havolalar qaysi bazaga ketishi: `/kabinet/**` → kabinet, `/ustoz/**` → ustoz.
 * `/sozlamalar` ikkala rol uchun umumiy, shuning uchun baza profil roliga qarab olinadi.
 */
export function useAppBase(): AppBase {
  const pathname = usePathname();
  const { data: me } = useMe();
  const { sessionUser } = useAuth();
  const fromPath = appBaseOfPath(pathname);
  if (fromPath) return fromPath;
  if (isSettingsPath(pathname)) {
    // Profil yuklanguncha rolni sessiyadan olamiz — aks holda ustoz bir lahza o'quvchi menyusini ko'radi.
    const role = me?.role ?? sessionUser?.role;
    return role === "teacher" || role === "student" ? roleBase(role) : "kabinet";
  }
  return "marketing";
}

/** Faqat yo'ldan (profilsiz): `/ustoz/**` → ustoz, `/kabinet/**` → kabinet, qolgani → marketing. */
export function usePathBase(): AppBase {
  return appBaseOfPath(usePathname()) ?? "marketing";
}
