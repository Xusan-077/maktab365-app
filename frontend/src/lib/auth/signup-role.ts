import type { UserRole } from "@/types/user";

const KEY = "signup-role";

/** Kirish tugmasidagi rol va'dasi («Ustoz sifatida kirish»): Google'ga chiqib qaytgach ham saqlanadi. */
export function rememberSignUpRole(role: UserRole) {
  try {
    sessionStorage.setItem(KEY, role);
  } catch {
    // Xotira yopiq: rol onboarding'da qo'lda tanlanadi.
  }
}

/** Onboarding'da oldindan tanlanadigan rol; foydalanuvchi uni o'sha qadamda o'zgartira oladi. */
export function readSignUpRole(): UserRole | undefined {
  try {
    const role = sessionStorage.getItem(KEY);
    return role === "student" || role === "teacher" ? role : undefined;
  } catch {
    return undefined;
  }
}
