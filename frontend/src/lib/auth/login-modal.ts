import { ROUTES, safeCallbackPath } from "@/lib/utils/routes";

/**
 * O'quvchi/teacher uchun alohida kirish sahifasi yo'q: kirish — `AuthModal` (Google + Telegram).
 * Sahifadan tashqaridan (proxy, sessiya tugashi, Google xatosi) uni ochish uchun bosh sahifaga
 * `?kirish=1[&callbackUrl=…][&authError=…]` bilan yuboriladi; `AuthModalUrlOpener` parametrlarni o'qib,
 * modalni ochadi va URL'dan olib tashlaydi.
 */
export const LOGIN_MODAL_PARAM = "kirish";
const CALLBACK_PARAM = "callbackUrl";
const ERROR_PARAM = "authError";

/** Til prefiksisiz yo'l: `/?kirish=1&callbackUrl=%2Fuz%2Fkabinet`. */
export function loginModalPath(
  options: { callbackUrl?: string | null; authError?: string | null } = {},
): string {
  const query = new URLSearchParams({ [LOGIN_MODAL_PARAM]: "1" });
  const callbackUrl = safeCallbackPath(options.callbackUrl);
  if (callbackUrl) query.set(CALLBACK_PARAM, callbackUrl);
  if (options.authError) query.set(ERROR_PARAM, options.authError);
  return `${ROUTES.home}?${query}`;
}

export interface LoginModalRequest {
  callbackUrl: string | null;
  authError: string | null;
}

/** URL modalni so'rasa — uning parametrlari, aks holda `null`. */
export function readLoginModalRequest(params: URLSearchParams): LoginModalRequest | null {
  if (params.get(LOGIN_MODAL_PARAM) !== "1") return null;
  return {
    callbackUrl: safeCallbackPath(params.get(CALLBACK_PARAM)) ?? null,
    authError: params.get(ERROR_PARAM) || null,
  };
}

/** Modal parametrlarisiz query (`?a=1` yoki bo'sh satr). */
export function withoutLoginModalParams(params: URLSearchParams): string {
  const rest = new URLSearchParams(params);
  for (const key of [LOGIN_MODAL_PARAM, CALLBACK_PARAM, ERROR_PARAM]) rest.delete(key);
  const text = rest.toString();
  return text ? `?${text}` : "";
}
