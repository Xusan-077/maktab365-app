import { describe, expect, it } from "vitest";
import { resolveAuthRedirect } from "@/lib/auth/redirects";
import { toAccountState } from "@/lib/auth/tokens";
import { toOnboardedUser } from "./mappers";
import type { components } from "./schema";

/** Onboarding'dan oldin o'tgan, maktabi hali yo'q foydalanuvchi. */
const me = (needsSchool: boolean) =>
  ({
    id: "u-1",
    role: "student",
    email_verified: true,
    profile: {
      display_name: "Vali Aliyev",
      grade: 5,
      subjects: [],
      grades: [],
      onboarded_at: "2026-01-01T00:00:00Z",
      needs_school: needsSchool,
    },
  }) as unknown as components["schemas"]["Me"];

const redirect = (path: string, needsSchool: boolean) =>
  resolveAuthRedirect({
    path,
    returnTo: `/uz${path}`,
    session: { user: toAccountState(me(needsSchool)) },
  });

describe("maktabi so'ralayotgan eski foydalanuvchi", () => {
  it("sessiya ham, `me` ham bir xil xulosa beradi: halqa bo'lmaydi", () => {
    expect(toOnboardedUser(me(true))).toBeNull();
    expect(redirect("/student", true)).toBe("/onboarding");
    expect(redirect("/onboarding", true)).toBeNull();
  });

  it("to'ldirgach panelga qaytadi", () => {
    expect(toOnboardedUser(me(false))).not.toBeNull();
    expect(redirect("/student", false)).toBeNull();
    expect(redirect("/onboarding", false)).toBe("/student");
  });
});
