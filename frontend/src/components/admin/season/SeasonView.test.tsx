// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { useToastStore } from "@/stores/toast.store";
import { SeasonView } from "./SeasonView";

const saved = { season: "auto", current_season: "winter", effects_enabled: true };
const patches: unknown[] = [];
let patchStatus = 200;

beforeEach(() => {
  patches.length = 0;
  patchStatus = 200;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method !== "PATCH") return Response.json(saved);
      const patch = JSON.parse(new TextDecoder().decode(init.body as ArrayBuffer));
      patches.push(patch);
      return patchStatus === 200
        ? Response.json({ ...saved, ...patch })
        : Response.json({ code: "permission_denied", message: "x" }, { status: patchStatus });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open() {
  render(
    <NextIntlClientProvider locale="uz" messages={uz} timeZone="Asia/Tashkent">
      <QueryClientProvider client={new QueryClient()}>
        <SeasonView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  await screen.findAllByRole("radio");
}
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Saqlash" });
const radio = (name: RegExp) => screen.getByRole<HTMLInputElement>("radio", { name });
const preview = () => screen.getByTestId("season-preview-light").dataset.seasonPreview;

describe("SeasonView", () => {
  it("5 ta karta; tanlov namunani darhol almashtiradi va saqlanadi", async () => {
    await open();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(radio(/^Avto/).checked).toBe(true);
    expect(saveButton().disabled).toBe(true);

    fireEvent.click(radio(/^Bahor/));
    expect(preview()).toBe("spring");
    fireEvent.click(screen.getByTestId("season-effects-toggle"));
    expect(screen.queryByTestId("season-effects")).toBeNull();

    fireEvent.click(saveButton());
    await waitFor(() => expect(patches).toEqual([{ season: "spring", effects_enabled: false }]));
    await waitFor(() => expect(saveButton().disabled).toBe(true));
    expect(radio(/^Bahor/).checked).toBe(true);
  });

  it("rad etilsa tanlov yo'qolmaydi va xato ko'rsatiladi", async () => {
    patchStatus = 403;
    await open();
    fireEvent.click(radio(/^Kuz/));
    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(useToastStore.getState().toasts.some((toast) => toast.variant === "error")).toBe(true),
    );
    expect(radio(/^Kuz/).checked).toBe(true);
    expect(saveButton().disabled).toBe(false);
  });
});
