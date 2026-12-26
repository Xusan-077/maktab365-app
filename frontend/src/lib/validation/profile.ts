import { array, number, object, string } from "yup";
import { GRADES, type Grade } from "@/types/catalog";
import type { ClassLetter, ProfileInput } from "@/types/user";

export const CLASS_LETTERS = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "X",
  "Y",
  "Z",
  "O'",
  "G'",
  "Sh",
  "Ch",
  "Ng",
  "other",
] as const satisfies readonly ClassLetter[];

/** Ro'yxatda yo'q maktab: raqami yoziladi. */
export const OTHER_SCHOOL = "other";

/** Reytingda «Ism F.» chiqadi: ism va familiya kerak. */
const isFullName = (value = "") => value.trim().split(/\s+/).length >= 2;
/** Reytingdagi «Ism F.» (backend `public_name` bilan bir xil); ism-familiyaga o'xshamasa — bo'sh. */
export function publicName(value = ""): string {
  const words = value.trim().split(/\s+/);
  if (words.length < 2 || /[\d@_]/.test(value)) return "";
  return `${words[0]} ${words[1][0].toUpperCase()}.`;
}

const isSchoolNumber = (value = "") => /^\d{1,4}$/.test(value.trim()) && Number(value) > 0;

/** Xabar kalitlari `onboarding.errors.*` ga mos; matnni forma tilga o'giradi. */
export const profileSchema = object({
  role: string().oneOf(["student", "teacher"], "roleRequired").required("roleRequired"),
  name: string()
    .trim()
    .required("nameRequired")
    .max(60, "nameTooLong")
    .test("full-name", "fullNameRequired", (value) => !value || isFullName(value)),
  region: string(),
  district: string().required("districtRequired"),
  schoolId: string(),
  schoolNumber: string().when("schoolId", {
    is: (id?: string) => !id || id === OTHER_SCHOOL,
    then: (schema) => schema.test("school", "schoolRequired", isSchoolNumber),
  }),
  classLetter: string().when("role", {
    is: "student",
    then: (schema) => schema.required("classLetterRequired"),
  }),
  grade: number()
    .transform((value: number) => (Number.isNaN(value) ? undefined : value))
    .when("role", {
      is: "student",
      then: (schema) => schema.required("gradeRequired").oneOf([...GRADES], "gradeRequired"),
    }),
  subjects: array()
    .of(string().required())
    .default([])
    .when("role", {
      is: "teacher",
      then: (schema) => schema.min(1, "subjectsRequired"),
    }),
  grades: array()
    .of(
      number()
        .required()
        .oneOf([...GRADES]),
    )
    .default([])
    .when("role", {
      is: "teacher",
      then: (schema) => schema.min(1, "gradesRequired"),
    }),
});

export type ProfileFormValues = {
  role: "student" | "teacher";
  name: string;
  region?: string;
  district?: string;
  schoolId?: string;
  schoolNumber?: string;
  grade?: number;
  classLetter?: string;
  subjects: string[];
  /** Checkbox qiymatlari satr bo'lib keladi (RHF), shuning uchun `string | number`. */
  grades: (string | number)[];
};

/** Tekshiruvdan o'tgan forma qiymatlarini rolga mos `ProfileInput` ga aylantiradi. */
export function toProfileInput(values: ProfileFormValues): ProfileInput {
  const listed = values.schoolId && values.schoolId !== OTHER_SCHOOL;
  const common = {
    name: values.name.trim(),
    district: Number(values.district),
    ...(listed ? { schoolId: values.schoolId } : { schoolNumber: Number(values.schoolNumber) }),
  };
  if (values.role === "student") {
    return {
      ...common,
      role: "student",
      grade: Number(values.grade) as Grade,
      classLetter: values.classLetter as ClassLetter,
    };
  }
  return {
    ...common,
    role: "teacher",
    subjects: values.subjects,
    grades: values.grades.map(Number).sort((a, b) => a - b) as Grade[],
  };
}
