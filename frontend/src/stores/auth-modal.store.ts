import { create } from "zustand";

/** Nima uchun kirish so'raldi — oynadagi izoh shunga qarab tanlanadi. */
export type AuthModalReason = "default" | "save" | "note" | "result" | "resume";

interface AuthModalState {
  open: boolean;
  reason: AuthModalReason;
  /** Oldingi urinish xatosi (masalan, Google callback'idan `authError`) — oyna tepasida ko'rinadi. */
  error: string | null;
  /** Kirgach qaytiladigan sahifa (`?callbackUrl=`); yo'q bo'lsa — joriy sahifa. */
  returnTo: string | null;
  /** Kirgandan keyin bajariladigan amal (masalan, qaydni saqlash). Onboarding kerak bo'lsa bajarilmaydi. */
  onSuccess: (() => void) | null;
  openModal: (options?: {
    reason?: AuthModalReason;
    error?: string | null;
    returnTo?: string | null;
    onSuccess?: () => void;
  }) => void;
  close: () => void;
}

/**
 * Yagona "Kirish" oynasi (`AuthModal`) holati. Tokenlar bu yerda emas — ular Auth.js'ning shifrlangan
 * httpOnly cookie'sida (brauzer JS'iga chiqmaydi).
 */
export const useAuthModalStore = create<AuthModalState>()((set) => ({
  open: false,
  reason: "default",
  error: null,
  returnTo: null,
  onSuccess: null,
  openModal: ({ reason = "default", error = null, returnTo = null, onSuccess } = {}) =>
    set({ open: true, reason, error, returnTo, onSuccess: onSuccess ?? null }),
  close: () => set({ open: false, error: null, returnTo: null, onSuccess: null }),
}));
