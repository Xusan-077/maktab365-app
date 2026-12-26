import type { AdminUser } from "./types";

type Contact = Pick<AdminUser, "display_name" | "email" | "phone">;

/** Foydalanuvchi nomi: ism → email → telefon (Telegram orqali kirganda email bo'lmasligi mumkin). */
export const userLabel = (user: Contact, fallback: string) =>
  user.display_name || user.email || user.phone || fallback;

/** Nom ostidagi aloqa: nomning o'zi bo'lib chiqqan qiymat takrorlanmaydi. */
export const userContact = (user: Contact) =>
  [user.email, user.phone].find((value) => value && value !== userLabel(user, "")) ?? "";
