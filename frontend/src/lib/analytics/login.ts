import { trackEvent } from "./ga";

/** Google kirishi sahifani tark etadi: qaytgach `login` shu belgi bo'yicha yuboriladi. */
const GOOGLE_KEY = "m365-ga-google-login";

interface SignedInUser {
  staff?: string | null;
  onboarded?: boolean;
}

export function markGoogleLogin() {
  try {
    sessionStorage.setItem(GOOGLE_KEY, "1");
  } catch {
    // Storage yopiq: bu kirish sanalmaydi, xolos.
  }
}

function takeGoogleLogin(): boolean {
  try {
    const marked = sessionStorage.getItem(GOOGLE_KEY) === "1";
    sessionStorage.removeItem(GOOGLE_KEY);
    return marked;
  } catch {
    return false;
  }
}

/** Xodim sanalmaydi; profili to'lmagan foydalanuvchi uchun `sign_up` onboarding oxirida yuboriladi. */
export function trackLogin(user: SignedInUser | null | undefined) {
  takeGoogleLogin();
  if (user && !user.staff && user.onboarded !== false) trackEvent("login");
}

/** Sessiya aniqlangach: Google'dan qaytilgan bo'lsa kirish yoziladi (bekor qilingan bo'lsa — yo'q). */
export function settleGoogleLogin(user: SignedInUser | null | undefined) {
  if (takeGoogleLogin()) trackLogin(user);
}
