// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { ProfileDraft } from "@/types/user";

const { saveProfile, update, toast } = vi.hoisted(() => ({
  saveProfile: vi.fn(),
  update: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("next-auth/react", () => ({ useSession: () => ({ update }) }));
vi.mock("@/lib/api", () => ({ ApiError: class extends Error {}, getApi: () => ({ saveProfile }) }));
vi.mock("@/lib/schools/api", () => ({
  schoolQueries: {
    regions: () => ({ queryKey: ["regions"], queryFn: async () => [] }),
    district: (code: number) => ({ queryKey: ["district", code], queryFn: async () => [] }),
  },
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/lib/pdf-books/queries", () => ({
  pdfQueries: {
    subjects: () => ({
      queryKey: ["subjects"],
      queryFn: async () => [{ slug: "algebra", title: { uz: "Algebra" } }],
    }),
  },
}));

import { rememberSignUpRole } from "@/lib/auth/signup-role";
import { OnboardingWizard } from "./OnboardingWizard";

const t = uz.onboarding;
const w = t.wizard;

/** Hudud tanlovi oldindan to'ldirilgan: maktab ro'yxati bo'sh, raqam yoziladi. */
const draft: ProfileDraft = {
  role: "student",
  name: "",
  subjects: [],
  grades: [],
  region: 1703,
  district: 1703202,
  onboarded: false,
};

function setup(initial: ProfileDraft = draft, defaultName = "") {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <OnboardingWizard initial={initial} defaultName={defaultName} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const button = (name: string) => screen.getByRole("button", { name });
const heading = (name: string) => screen.findByRole("heading", { name });
const card = () => screen.getByTestId("onboarding-card").textContent;

beforeEach(() => {
  sessionStorage.clear();
  // `Select` (useMediaQuery) uchun: jsdom'da matchMedia yo'q.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  saveProfile.mockReset().mockImplementation(async (input) => ({ ...input, id: "u-1" }));
  update.mockReset().mockResolvedValue(null);
});

afterEach(cleanup);

describe("OnboardingWizard", () => {
  it("o'quvchi: qadamlar tekshiriladi, karta to'ladi, oxirida saqlanadi", async () => {
    const user = setup();
    await heading(t.roleLegend);
    await user.click(button(w.next));

    await heading(w.nameTitle);
    await user.type(screen.getByLabelText(t.nameLabel), "Vali");
    await user.click(button(w.next));
    expect(await screen.findByText(t.errors.fullNameRequired)).toBeTruthy();
    await user.type(screen.getByLabelText(t.nameLabel), " aliyev");
    expect(screen.queryByText(t.errors.fullNameRequired)).toBeNull();
    expect(card()).toContain("Vali A.");
    await user.click(button(w.next));

    await heading(w.schoolTitle);
    await user.click(button(w.next));
    expect(await screen.findByText(t.errors.schoolRequired)).toBeTruthy();
    await user.type(screen.getByLabelText(t.schoolNumberLabel), "12");
    await user.click(button(w.next));

    await heading(w.classTitle);
    await user.click(button(w.finish));
    expect(await screen.findByText(t.errors.gradeRequired)).toBeTruthy();
    expect(screen.getByText(t.errors.classLetterRequired)).toBeTruthy();
    expect(saveProfile).not.toHaveBeenCalled();
    await user.click(button("7-sinf"));
    await user.click(button("B"));
    expect(card()).toContain("7-B");
    await user.click(button(w.finish));

    await waitFor(() => expect(update).toHaveBeenCalledWith({ refresh: "account" }));
    expect(saveProfile).toHaveBeenCalledWith({
      role: "student",
      name: "Vali aliyev",
      district: 1703202,
      schoolNumber: 12,
      grade: 7,
      classLetter: "B",
    });
  });

  it("«Ustoz sifatida kirish» dan kelgan: rol oldindan tanlangan, o'tganlarda e'tiborsiz", async () => {
    rememberSignUpRole("teacher");
    setup();
    const radio = (name: string) =>
      screen.getByRole("radio", { name: new RegExp(name) }) as HTMLInputElement;
    expect(radio(t.roleTeacher).checked).toBe(true);
    cleanup();

    setup({ ...draft, onboarded: true });
    expect(await screen.findByText(t.schoolText)).toBeTruthy();
    expect(card()).toContain(t.roleStudent);
  });

  it("o'qituvchi: fanlar chip bilan tanlanadi; orqaga qaytganda qiymat saqlanadi", async () => {
    const user = setup(draft, "Ali Valiyev");
    await user.click(screen.getByRole("radio", { name: new RegExp(t.roleTeacher) }));
    await user.click(button(w.next));
    await heading(w.nameTitle);
    await user.click(button(w.next));
    await heading(w.schoolTitle);
    await user.type(screen.getByLabelText(t.schoolNumberLabel), "5");
    await user.click(button(w.back));
    expect((screen.getByLabelText(t.nameLabel) as HTMLInputElement).value).toBe("Ali Valiyev");
    await user.click(button(w.next));
    await user.click(button(w.next));

    await heading(w.teachingTitle);
    await user.click(await screen.findByRole("button", { name: "Algebra" }));
    await user.click(button("9-sinf"));
    await user.click(button(w.finish));
    await waitFor(() => expect(saveProfile).toHaveBeenCalled());
    expect(saveProfile.mock.calls[0][0]).toMatchObject({
      role: "teacher",
      subjects: ["algebra"],
      grades: [9],
      schoolNumber: 5,
    });
  });

  it("oldin o'tgan foydalanuvchi maktab qadamidan boshlaydi", async () => {
    setup({ ...draft, onboarded: true }, "Ali Valiyev");
    expect(await heading(w.schoolTitle)).toBeTruthy();
    expect(screen.getByText(t.schoolText)).toBeTruthy();
  });
});
