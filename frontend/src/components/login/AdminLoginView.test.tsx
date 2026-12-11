// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";

const { signIn, getSession, replace, refresh, signOut, search, telegram } = vi.hoisted(() => ({
  telegram: { props: null as null | { staffOnly?: boolean; onSignedIn: () => Promise<void> } },
  signIn: vi.fn(),
  getSession: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
  search: { value: "" },
}));

vi.mock("next-auth/react", () => ({ signIn, getSession }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/hooks/useSignOut", () => ({ useSignOut: () => signOut }));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/layout/Logo", () => ({ Logo: () => null }));
vi.mock("@/components/auth/TelegramLoginPanel", () => ({
  TelegramLoginPanel: (props: { staffOnly?: boolean; onSignedIn: () => Promise<void> }) => {
    telegram.props = props;
    return <div data-testid="telegram-panel" />;
  },
}));
vi.mock("./PreferencesBar", () => ({ PreferencesBar: () => null }));

import { AdminLoginView } from "./AdminLoginView";

function setup() {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <AdminLoginView />
    </NextIntlClientProvider>,
  );
}

async function fill(email = "admin@darslik365.uz", password = "parol12345") {
  await userEvent.type(screen.getByLabelText(uz.authForm.email), email);
  await userEvent.type(screen.getByLabelText(uz.authForm.password), password);
  await userEvent.click(screen.getByRole("button", { name: uz.login.submit }));
}

beforeEach(() => {
  search.value = "";
  signIn.mockReset().mockResolvedValue({ ok: true, error: undefined });
  getSession.mockReset().mockResolvedValue({ user: { staff: "admin" } });
  replace.mockReset();
  refresh.mockReset();
  signOut.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("AdminLoginView — Telegram", () => {
  const openTelegram = () =>
    userEvent.click(screen.getByRole("tab", { name: uz.login.methodTelegram }));

  it("Telegram paneli faqat-staff rejimida va tab ochilganda ko'rsatiladi", async () => {
    setup();
    expect(screen.queryByTestId("telegram-panel")).toBeNull();
    await openTelegram();
    expect(screen.getByTestId("telegram-panel")).toBeTruthy();
    expect(telegram.props?.staffOnly).toBe(true);
  });

  it("Telegram (havola yoki QR) orqali kirgan staff panelga o'tadi", async () => {
    setup();
    await openTelegram();
    await telegram.props!.onSignedIn();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/uz/admin"));
    expect(signOut).not.toHaveBeenCalled();
  });

  it("Telegram orqali staff bo'lmagan sessiya yopiladi", async () => {
    getSession.mockResolvedValue({ user: { staff: null } });
    setup();
    await openTelegram();
    await telegram.props!.onSignedIn();
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(replace).not.toHaveBeenCalled();
    expect(await screen.findByText(uz.authForm.errors.not_staff)).toBeTruthy();
  });
});

describe("AdminLoginView", () => {
  it("usullar ←/→ bilan almashadi va parol formasi saqlanib qoladi", async () => {
    setup();
    await userEvent.type(screen.getByLabelText(uz.authForm.email), "a@b.uz");
    const password = screen.getByRole("tab", { name: uz.login.methodPassword });
    password.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByTestId("telegram-panel")).toBeTruthy();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.queryByTestId("telegram-panel")).toBeNull();
    expect((screen.getByLabelText(uz.authForm.email) as HTMLInputElement).value).toBe("a@b.uz");
  });

  it("email va parol bitta formada; amallar tartibi: Kirish → parolni unutdim → saytga qaytish", () => {
    setup();
    const form = screen.getByTestId("login-form");
    expect(form.contains(screen.getByLabelText(uz.authForm.email))).toBe(true);
    expect(form.contains(screen.getByLabelText(uz.authForm.password))).toBe(true);
    const submit = screen.getByRole("button", { name: uz.login.submit });
    const forgot = screen.getByRole("link", { name: uz.authForm.forgotLink });
    const back = screen.getByRole("link", { name: uz.login.backToSite });
    expect(submit.compareDocumentPosition(forgot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(forgot.compareDocumentPosition(back) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(/Google/)).toBeNull();
  });

  it("bo'sh forma — maydon xatolari, so'rov ketmaydi", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: uz.login.submit }));
    expect(signIn).not.toHaveBeenCalled();
  });

  it("staff: admin panelga (admin ichidagi callbackUrl saqlanadi)", async () => {
    search.value = "callbackUrl=%2Fuz%2Fadmin%2Foyinlar";
    setup();
    await fill();
    expect(signIn).toHaveBeenCalledWith("password", {
      redirect: false,
      mode: "login",
      email: "admin@darslik365.uz",
      password: "parol12345",
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/uz/admin/oyinlar"));
    expect(screen.getByTestId("login-card").dataset.phase).toBe("success");
    expect(screen.getByText(uz.login.success)).toBeTruthy();
  });

  it("jonli tekshiruv: maydondan chiqqach xato", async () => {
    setup();
    const email = screen.getByLabelText(uz.authForm.email);
    await userEvent.type(email, "notogri");
    await userEvent.tab();
    expect(await screen.findByText(uz.authForm.errors.emailInvalid)).toBeTruthy();
  });

  it("xatoda xabar ko'rsatiladi va qayta kiritish mumkin", async () => {
    signIn.mockResolvedValue({ error: "CredentialsSignin", code: "invalid_credentials" });
    setup();
    await fill();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByTestId("login-card").dataset.phase).toBe("idle");
    expect(screen.getByRole("button", { name: uz.login.submit })).toHaveProperty("disabled", false);
  });

  it("admin'dan tashqari callbackUrl e'tiborsiz → /uz/admin", async () => {
    search.value = "callbackUrl=%2Fuz%2Fkabinet";
    setup();
    await fill();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/uz/admin"));
  });

  it("staff bo'lmagan hisob: sessiya yopiladi va xato ko'rsatiladi", async () => {
    getSession.mockResolvedValue({ user: { staff: null, role: "student" } });
    setup();
    await fill("talaba@misol.uz");
    expect((await screen.findByRole("alert")).textContent).toContain(uz.authForm.errors.not_staff);
    expect(signOut).toHaveBeenCalledWith({ redirect: false });
    expect(replace).not.toHaveBeenCalled();
  });

  it("noto'g'ri parol — backend kodi bo'yicha xato", async () => {
    signIn.mockResolvedValue({ error: "CredentialsSignin", code: "invalid_credentials" });
    setup();
    await fill();
    expect((await screen.findByRole("alert")).textContent).toContain(
      uz.authForm.errors.invalid_credentials,
    );
    expect(getSession).not.toHaveBeenCalled();
  });
});
