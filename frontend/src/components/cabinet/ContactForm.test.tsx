// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type * as ApiModule from "@/lib/api";
import type { ContactInfo } from "@/types/user";

const { updateProfile } = vi.hoisted(() => ({ updateProfile: vi.fn() }));

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof ApiModule>()),
  getApi: () => ({ updateProfile }),
}));

import { ApiError } from "@/lib/api";
import { ContactForm } from "./ContactForm";

const t = uz.settings.contact;

function setup(initial: ContactInfo = { phone: "", email: "" }) {
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <ContactForm initial={initial} onSaved={onSaved} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return { onSaved, user: userEvent.setup() };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ContactForm", () => {
  it("ixtiyoriy telefon va emailni saqlaydi", async () => {
    updateProfile.mockResolvedValue({});
    const { onSaved, user } = setup();

    await user.type(screen.getByLabelText(t.phone), "90 123 45 67");
    await user.type(screen.getByLabelText(t.email), "ali@example.com");
    await user.click(screen.getByRole("button", { name: t.save }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(updateProfile).toHaveBeenCalledWith({
      contactPhone: "90 123 45 67",
      contactEmail: "ali@example.com",
    });
  });

  it("noto'g'ri telefon yuborilmaydi", async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText(t.phone), "12345");
    await user.click(screen.getByRole("button", { name: t.save }));

    expect(await screen.findByText(t.errors.phone)).toBeTruthy();
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("server maydon xatosi maydon ostida chiqadi", async () => {
    updateProfile.mockRejectedValue(
      new ApiError("bad", 400, { details: { contact_email: ["invalid"] } }),
    );
    const { onSaved, user } = setup();

    await user.type(screen.getByLabelText(t.email), "ali@example.com");
    await user.click(screen.getByRole("button", { name: t.save }));

    expect(await screen.findByText(t.errors.email)).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("tasdiqlangan kirish ma'lumotlarini faqat ko'rsatadi", () => {
    setup({ phone: "", email: "", verifiedPhone: "+998901234567", loginEmail: "a@b.uz" });
    expect(screen.getByText("+998901234567")).toBeTruthy();
    expect(screen.getByText("a@b.uz")).toBeTruthy();
  });
});
