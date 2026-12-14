import type { components } from "@/lib/api/schema";
import type { Grade } from "./catalog";

export type UserRole = "student" | "teacher";

type UserBase = { id: string; name: string };

export type StudentUser = UserBase & { role: "student"; grade?: Grade };

export type TeacherUser = UserBase & {
  role: "teacher";
  /** Fan id'lari. */
  subjects?: string[];
  grades?: Grade[];
};

export type User = StudentUser | TeacherUser;

export type ClassLetter = NonNullable<components["schemas"]["OnboardingRequest"]["class_letter"]>;

/** Maktab: ro'yxatdan (`schoolId`) yoki ro'yxatda bo'lmasa raqami. */
export type SchoolInput = { district: number; schoolId?: string; schoolNumber?: number };

/** Onboarding va sozlamalar formasi natijasi: rolga qarab to'liq profil. */
export type ProfileInput = SchoolInput &
  (
    | { role: "student"; name: string; grade: Grade; classLetter: ClassLetter }
    | { role: "teacher"; name: string; subjects: string[]; grades: Grade[] }
  );

/**
 * Ixtiyoriy aloqa ma'lumoti. `loginEmail` (kirish emaili) va `verifiedPhone` (Telegram tasdiqlagan
 * raqam) faqat o'qiladi; `phone`/`email` — foydalanuvchi o'zi kiritgan, tasdiqlanmaydi.
 */
export type ContactInfo = {
  loginEmail?: string;
  verifiedPhone?: string;
  phone: string;
  email: string;
};

/** Formani to'ldirish uchun saqlangan profil (onboarding tugamagan bo'lsa ham). */
export type ProfileDraft = Partial<Omit<SchoolInput, "district">> & {
  role: UserRole;
  name: string;
  grade?: Grade;
  classLetter?: ClassLetter;
  subjects: string[];
  grades: Grade[];
  region?: number;
  district?: number;
  /** Shu vaqtgacha maktab va sinfni o'zgartirib bo'lmaydi (ISO). */
  lockedUntil?: string;
  /** Oldin onboarding'dan o'tgan (endi faqat maktab so'raladi). */
  onboarded: boolean;
  contact?: ContactInfo;
};

/** Profilni qisman yangilash; rolga mos kelmaydigan maydonlar e'tiborga olinmaydi. */
export type UpdateProfileInput = {
  name?: string;
  grade?: Grade;
  subjects?: string[];
  grades?: Grade[];
  /** Bo'sh qator — olib tashlash. */
  contactPhone?: string;
  contactEmail?: string;
};

/** `GET /me/export/` javobi — foydalanuvchi ma'lumotlarining to'liq nusxasi. */
export type AccountExport = components["schemas"]["Export"];
