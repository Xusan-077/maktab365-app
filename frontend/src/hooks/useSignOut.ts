import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "next-auth/react";
import { useTopicProgressStore } from "@/stores/topic-progress.store";
import { useLocale } from "next-intl";
import { setApiSession } from "@/lib/api/session";
import { broadcastSessionEvent } from "@/lib/auth/session-sync";

/**
 * Yagona chiqish yo'li: cookie (Auth.js `signOut`, backend refresh bekor qilinadi), TanStack Query
 * keshi va API sessiyasi tozalanadi, boshqa tablarga xabar beriladi. Hamma "Chiqish" tugmalari shuni ishlatadi.
 * `{ redirect: false }` — sahifada qolish (admin kirishida staff bo'lmagan hisob).
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  const locale = useLocale();

  return useCallback(
    async ({ redirect = true }: { redirect?: boolean } = {}) => {
      // Avval havodagi so'rovlar to'xtatiladi: ular (BFF `auth()`) cookie'ni qayta yozib, chiqishni
      // bekor qilib qo'yardi. Keshni `clear()` qilish ham darhol qayta so'rov yuborardi — shuning
      // uchun u cookie o'chgandan keyin.
      await queryClient.cancelQueries();
      setApiSession(null);
      await signOut({ redirect: false });
      broadcastSessionEvent("signed-out");
      queryClient.clear();
      useTopicProgressStore.getState().reset();
      // To'liq yuklash: xotiradagi holat (sessiya, kesh, store'lar) hammasi yangidan boshlanadi.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- ataylab to'liq yuklash
      if (redirect) window.location.assign(`${window.location.origin}/${locale}`);
    },
    [queryClient, locale],
  );
}
