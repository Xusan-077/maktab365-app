import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "next-auth/react";
import { useLocale } from "next-intl";
import { trackLogin } from "@/lib/analytics/login";
import { broadcastSessionEvent } from "@/lib/auth/session-sync";
import { appBaseOfPath, dashboardPath, ROUTES, safeCallbackPath } from "@/lib/utils/routes";

/** `path` (til prefiksisiz) shu rolning panelidami (yoki umumiy sozlamalar). */
const isOwnPanel = (path: string, role: "student" | "teacher") =>
  path === ROUTES.settings || appBaseOfPath(path) === appBaseOfPath(dashboardPath(role));

/**
 * Kirishdan keyingi sahifa — doim rolga mos panel (onboarding tugamagan → `/onboarding`).
 * `callbackUrl` faqat shu panel ichida bo'lsa saqlanadi.
 */
export function useCompleteSignIn() {
  const router = useRouter();
  const locale = useLocale();

  return useCallback(
    async (callbackUrl?: string | null) => {
      const user = (await getSession())?.user;
      broadcastSessionEvent("signed-in");
      trackLogin(user);
      const callback = safeCallbackPath(callbackUrl);
      const role = user?.role ?? "student";
      const inPanel =
        callback?.startsWith(`/${locale}/`) &&
        isOwnPanel(callback.slice(locale.length + 1).split(/[?#]/)[0], role);
      const target =
        user?.staff === "admin"
          ? // Admin faqat admin panelda: boshqa `callbackUrl` e'tiborsiz (proxy baribir qaytaradi).
            callback?.startsWith(`/${locale}${ROUTES.admin}`)
            ? callback
            : `/${locale}${ROUTES.admin}`
          : user?.onboarded === false
            ? `/${locale}${ROUTES.onboarding}`
            : inPanel
              ? callback!
              : `/${locale}${dashboardPath(role)}`;
      router.replace(target);
      router.refresh();
    },
    [router, locale],
  );
}
