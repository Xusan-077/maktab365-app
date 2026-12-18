import { describe, expect, it } from "vitest";
import { CLASS_LETTERS, profileSchema, toProfileInput } from "./profile";

const school = { district: "1703202", schoolNumber: "12" };
const student = { role: "student", classLetter: "A", ...school };
const teacher = { role: "teacher", ...school };

const errors = async (values: object) => {
  try {
    await profileSchema.validate(values, { abortEarly: false });
    return [];
  } catch (error) {
    return (error as { errors: string[] }).errors;
  }
};

describe("profileSchema", () => {
  it("o'quvchi: ism va sinf kerak, fanlar kerak emas", async () => {
    expect(await errors({ ...student, name: " ", grade: undefined })).toEqual(
      expect.arrayContaining(["nameRequired", "gradeRequired"]),
    );
    expect(await errors({ ...student, name: "Aziza Karimova", grade: 9 })).toEqual([]);
  });

  it("o'qituvchi: kamida bitta fan va sinf kerak", async () => {
    expect(await errors({ ...teacher, name: "Ali Valiyev", subjects: [], grades: [] })).toEqual(
      expect.arrayContaining(["subjectsRequired", "gradesRequired"]),
    );
    expect(
      await errors({ ...teacher, name: "Ali Valiyev", subjects: ["math"], grades: [9, 10] }),
    ).toEqual([]);
  });

  it("ism-familiya, tuman, maktab va sinf harfi majburiy", async () => {
    expect(await errors({ role: "student", name: "Aziza", grade: 9 })).toEqual(
      expect.arrayContaining([
        "fullNameRequired",
        "districtRequired",
        "schoolRequired",
        "classLetterRequired",
      ]),
    );
  });

  it("noma'lum rolni rad etadi", async () => {
    expect(await errors({ role: "admin", name: "X" })).toContain("roleRequired");
  });
});

describe("toProfileInput", () => {
  const common = { district: 1703202 };

  it("rolga mos maydonlarni oladi", () => {
    expect(
      toProfileInput({
        ...student,
        role: "student",
        name: " Aziza ",
        grade: 9,
        subjects: ["math"],
        grades: [],
      }),
    ).toEqual({
      ...common,
      schoolNumber: 12,
      role: "student",
      name: "Aziza",
      grade: 9,
      classLetter: "A",
    });
  });

  it("ro'yxatdagi maktab id bilan yuboriladi", () => {
    expect(
      toProfileInput({
        ...teacher,
        role: "teacher",
        name: "Ali",
        schoolId: "s-1",
        subjects: ["math"],
        grades: [10, 9],
      }),
    ).toEqual({
      ...common,
      schoolId: "s-1",
      role: "teacher",
      name: "Ali",
      subjects: ["math"],
      grades: [9, 10],
    });
  });
});

describe("CLASS_LETTERS", () => {
  it("o'zbek lotin alifbosining barcha harflari bor", () => {
    const uzbek = "A B D E F G H I J K L M N O P Q R S T U V X Y Z O' G' Sh Ch Ng".split(" ");
    expect(CLASS_LETTERS).toEqual(expect.arrayContaining([...uzbek, "C", "other"]));
    expect(CLASS_LETTERS).toHaveLength(uzbek.length + 2);
  });
});
