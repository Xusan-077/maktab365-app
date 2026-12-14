import type { components } from "./schema";
import { GRADES, type Grade } from "@/types/catalog";
import type { SupportInput, SupportMessage } from "@/types/support";
import type { ProfileDraft, ProfileInput, UpdateProfileInput, User } from "@/types/user";

type Me = components["schemas"]["Me"];
type OnboardingRequest = components["schemas"]["OnboardingRequest"];
type ProfileUpdateRequest = components["schemas"]["PatchedProfileUpdateRequest"];
type SupportCreateRequest = components["schemas"]["SupportCreateRequest"];
type SupportMessageDto = components["schemas"]["SupportMessage"];

const isGrade = (value: number): value is Grade => (GRADES as readonly number[]).includes(value);

/**
 * Backend `Me` → frontend `User`. Panelda faqat ikki rol bor: `student` va `teacher`;
 * `editor`/`admin` (kontent va staff) o'qituvchi paneli bilan ishlaydi.
 */
export function toUser(me: Me): User {
  const { profile } = me;
  const name = profile.display_name;
  if (me.role === "student") {
    return {
      id: me.id,
      role: "student",
      name,
      ...(profile.grade !== null && isGrade(profile.grade) && { grade: profile.grade }),
    };
  }
  return {
    id: me.id,
    role: "teacher",
    name,
    subjects: profile.subjects,
    grades: profile.grades.filter(isGrade),
  };
}

/** Onboarding tugagan va maktab ma'lumoti to'liq: aks holda `/onboarding` so'raladi. */
export const isProfileComplete = ({ profile }: Me): boolean =>
  Boolean(profile.onboarded_at) && !profile.needs_school;

export const toOnboardedUser = (me: Me): User | null => (isProfileComplete(me) ? toUser(me) : null);

export function toProfileDraft(me: Me): ProfileDraft {
  const { profile } = me;
  return {
    role: me.role === "student" ? "student" : "teacher",
    name: profile.display_name,
    grade: profile.grade !== null && isGrade(profile.grade) ? profile.grade : undefined,
    classLetter: profile.class_letter || undefined,
    subjects: profile.subjects,
    grades: profile.grades.filter(isGrade),
    region: profile.district?.region.code,
    district: profile.district?.code,
    schoolId: profile.school?.id,
    schoolNumber: profile.school_number ?? undefined,
    lockedUntil: profile.school_locked_until ?? undefined,
    onboarded: Boolean(profile.onboarded_at),
    contact: {
      loginEmail: me.email || undefined,
      verifiedPhone: profile.phone || undefined,
      phone: profile.contact_phone,
      email: profile.contact_email,
    },
  };
}

export function toOnboardingRequest(input: ProfileInput): OnboardingRequest {
  const common = {
    display_name: input.name.trim(),
    district: input.district,
    ...(input.schoolId ? { school_id: input.schoolId } : { school_number: input.schoolNumber }),
  };
  return input.role === "student"
    ? { ...common, role: "student", grade: input.grade, class_letter: input.classLetter }
    : { ...common, role: "teacher", subjects: input.subjects, grades: input.grades };
}

export function toProfileUpdateRequest(input: UpdateProfileInput): ProfileUpdateRequest {
  return {
    ...(input.name !== undefined && { display_name: input.name.trim() }),
    ...(input.grade !== undefined && { grade: input.grade }),
    ...(input.subjects !== undefined && { subjects: input.subjects }),
    ...(input.grades !== undefined && { grades: input.grades }),
    ...(input.contactPhone !== undefined && { contact_phone: input.contactPhone.trim() }),
    ...(input.contactEmail !== undefined && { contact_email: input.contactEmail.trim() }),
  };
}

export function toSupportRequest(input: SupportInput): SupportCreateRequest {
  return {
    kind: input.kind,
    message: input.message,
    name: input.name ?? "",
    topic: input.topic ?? "",
    website: input.website ?? "",
    ...(input.email && { email: input.email }),
    ...(input.pageUrl && { page_url: input.pageUrl }),
    ...(input.pdfBook && { pdf_book: input.pdfBook }),
    ...(input.page && { page: input.page }),
  };
}

export const toSupportMessage = (dto: SupportMessageDto): SupportMessage => ({
  id: dto.id,
  kind: dto.kind,
  message: dto.message,
  topic: dto.topic,
  pageUrl: dto.page_url,
  status: dto.status,
  createdAt: dto.created_at,
});
