import { useAuth } from "./useAuth";
import { useMe } from "./useMe";

/** O'yinlar va reader «Test» tabi faqat ustozga (xodimlar ham — ular ustoz panelida ishlaydi). */
export function useCanPlay(): boolean {
  const { sessionUser } = useAuth();
  const { data: me } = useMe();
  return Boolean(sessionUser?.staff) || me?.role === "teacher";
}
