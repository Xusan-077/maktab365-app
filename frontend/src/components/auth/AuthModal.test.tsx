// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { useAuthModalStore } from "@/stores/auth-modal.store";

const { getSession, signIn, push, replace, refresh, session, search } = vi.hoisted(() => ({
  search: { value: "" },
  getSession: vi.fn(),
  signIn: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  session: { status: "unauthenticated" as "authenticated" | "unauthenticated" | "loading" },
}));

vi.mock("next-auth/react", () => ({
  getSession,
  signIn,
  useSession: () => ({ data: null, status: session.status }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh }),
  usePathname: () => "/uz",
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// Panelning o'z holatlari `TelegramLoginPanel.test.tsx` da; bu yerda faqat "kirdi" signali va
// Telegram tugmasi bilan bir qatordagi `leading` (Google).
vi.mock("./TelegramLoginPanel", () => ({
  TelegramLoginPanel: ({
    onSignedIn,
    leading,
  }: {
    onSignedIn: () => void;
    leading?: React.ReactNode;
  }) => (
    <div data-testid="login-buttons">
      {leading}
      <button type="button" onClick={onSignedIn}>
        signed-in
      </button>
    </div>
  ),
}));

import { useRequireAuth } from "@/hooks/useRequireAuth";
import { AuthModal, AuthModalUrlOpener } from "./AuthModal";

let mobile = false;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  mobile = false;
  window.matchMedia = ((query: string) => ({
    matches: query.includes("max-width") ? mobile : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  session.status = "unauthenticated";
  search.value = "";
  getSession.mockReset();
  signIn.mockReset();
  push.mockReset();
  replace.mockReset();
  refresh.mockReset();
  useAuthModalStore.setState({
    open: false,
    reason: "default",
    error: null,
    returnTo: null,
    onSuccess: null,
  });
});

afterEach(cleanup);

function renderModal() {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <AuthModal />
    </NextIntlClientProvider>,
  );
}

const dialog = () => document.querySelector("dialog") as HTMLDialogElement;

describe("AuthModal", () => {
  it("yopiq holatda ichki panel chizilmaydi (polling yo'q)", () => {
    renderModal();
    expect(screen.queryByTestId("auth-modal")).toBeNull();
  });

  it("desktopda markazda 420px karta, sababga mos izoh", async () => {
    renderModal();
    act(() => useAuthModalStore.getState().openModal({ reason: "note" }));
    expect(await screen.findByTestId("auth-modal")).toBeTruthy();
    expect(dialog().dataset.placement).toBe("center");
    expect(dialog().className).toContain("max-w-[420px]");
    expect(screen.getByText(uz.authModal.reason.note)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("oldingi urinish xatosi (Google callback'i) oyna tepasida", async () => {
    renderModal();
    act(() => useAuthModalStore.getState().openModal({ error: "network_error" }));
    expect((await screen.findByRole("alert")).textContent).toBe(uz.authForm.errors.network_error);
  });

  it("Google tugmasi Telegram bilan bir qatorda, undan oldin; bosilsa Google OAuth → onboarding", async () => {
    renderModal();
    act(() => useAuthModalStore.getState().openModal());
    const google = await screen.findByRole("button", { name: uz.authForm.google });
    const telegram = screen.getByRole("button", { name: "signed-in" });
    expect(
      google.compareDocumentPosition(telegram) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByTestId("login-buttons").contains(google)).toBe(true);
    await userEvent.click(google);
    expect(signIn).toHaveBeenCalledWith("google", { redirectTo: "/uz/onboarding" });
  });

  it("mobilda pastki sheet", async () => {
    mobile = true;
    renderModal();
    act(() => useAuthModalStore.getState().openModal());
    await screen.findByTestId("auth-modal");
    expect(dialog().dataset.placement).toBe("bottom");
  });

  async function signInWith(
    user: object,
    state: { returnTo?: string; onSuccess?: () => void } = {},
  ) {
    getSession.mockResolvedValue({ user });
    renderModal();
    act(() => useAuthModalStore.getState().openModal(state));
    await userEvent.click(await screen.findByRole("button", { name: "signed-in" }));
    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(useAuthModalStore.getState().open).toBe(false);
    return replace.mock.lastCall?.[0];
  }

  it("kirgach: onboarding tugamagan bo'lsa /onboarding, kutilgan amal bajarilmaydi", async () => {
    const onSuccess = vi.fn();
    expect(await signInWith({ onboarded: false }, { onSuccess })).toBe("/uz/onboarding");
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it.each([
    [{ role: "student", onboarded: true }, "/uz/student"],
    [{ role: "teacher", onboarded: true }, "/uz/teacher"],
    [{ role: "student", staff: "admin", onboarded: true }, "/uz/admin"],
  ])("kirgach: rol paneliga o'tadi (%o)", async (user, panel) => {
    const onSuccess = vi.fn();
    expect(await signInWith(user, { onSuccess })).toBe(panel);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("kirgach: o'z paneli ichidagi manzil saqlanadi", async () => {
    const returnTo = "/uz/student/textbooks?fan=algebra";
    expect(await signInWith({ role: "student", onboarded: true }, { returnTo })).toBe(returnTo);
  });

  it.each(["/uz/textbooks/9/algebra/read", "/uz/games", "/uz/teacher"])(
    "kirgach: paneldan tashqaridagi manzil (%s) e'tiborsiz",
    async (returnTo) => {
      expect(await signInWith({ role: "student", onboarded: true }, { returnTo })).toBe(
        "/uz/student",
      );
    },
  );
});

describe("AuthModalUrlOpener", () => {
  it("?kirish=1: oynani xato bilan ochadi, parametrlarni olib tashlaydi, kirgach callbackUrl'ga", async () => {
    search.value = "kirish=1&callbackUrl=%2Fuz%2Fstudent&authError=network_error&q=a";
    const replaceState = vi.spyOn(window.history, "replaceState");
    getSession.mockResolvedValue({ user: { role: "student", onboarded: true } });
    render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <AuthModal />
        <AuthModalUrlOpener />
      </NextIntlClientProvider>,
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(replaceState.mock.lastCall?.[2]).toBe("/uz?q=a");
    expect(useAuthModalStore.getState().returnTo).toBe("/uz/student");
    await userEvent.click(screen.getByRole("button", { name: "signed-in" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/uz/student"));
    replaceState.mockRestore();
  });

  it("parametrsiz — hech narsa qilmaydi", () => {
    render(<AuthModalUrlOpener />);
    expect(useAuthModalStore.getState().open).toBe(false);
  });
});

describe("useRequireAuth", () => {
  it("mehmon: amal bajarilmaydi, oyna sabab va amal bilan ochiladi", () => {
    const action = vi.fn();
    const { result } = renderHook(() => useRequireAuth());
    let allowed: boolean | undefined;
    act(() => {
      allowed = result.current(action, "result");
    });
    expect(allowed).toBe(false);
    expect(action).not.toHaveBeenCalled();
    const state = useAuthModalStore.getState();
    expect(state.open).toBe(true);
    expect(state.reason).toBe("result");
    state.onSuccess?.();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("kirgan foydalanuvchi: amal darhol bajariladi, oyna ochilmaydi", () => {
    session.status = "authenticated";
    const action = vi.fn();
    const { result } = renderHook(() => useRequireAuth());
    expect(result.current(action)).toBe(true);
    expect(action).toHaveBeenCalledTimes(1);
    expect(useAuthModalStore.getState().open).toBe(false);
  });

  it("sessiya aniqlanmaguncha hech narsa qilinmaydi", () => {
    session.status = "loading";
    const action = vi.fn();
    const { result } = renderHook(() => useRequireAuth());
    expect(result.current(action)).toBe(false);
    expect(action).not.toHaveBeenCalled();
    expect(useAuthModalStore.getState().open).toBe(false);
  });
});
