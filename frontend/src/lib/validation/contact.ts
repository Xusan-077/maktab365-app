import { object, string } from "yup";

export interface ContactFormValues {
  phone: string;
  email: string;
}

/** O'zbekiston raqami: `+998 90 123 45 67`, `998901234567` yoki `901234567` (backend bilan bir xil). */
export function isUzPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length === 9 || (digits.length === 12 && digits.startsWith("998"));
}

/** Ikkala maydon ixtiyoriy. Xabar kalitlari `settings.contact.errors.*` ga mos. */
export function createContactSchema() {
  return object({
    phone: string()
      .trim()
      .default("")
      .test("phone", "phone", (value) => !value || isUzPhone(value)),
    email: string().trim().default("").email("email").max(254, "email"),
  });
}
