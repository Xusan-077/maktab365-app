// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { WordStartModal } from "./WordStartModal";

vi.mock("@/lib/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/useSound", () => {
  const sound = { play: () => {} };
  return { useSound: () => sound };
});
vi.mock("@/lib/word-game/api", () => ({
  getWordGameApi: () => ({}),
  wordGameQueries: {
    summary: () => ({
      queryKey: ["summary"],
      queryFn: async () => [{ language: "en", level: "A1", total: 60, active: 60, sets: 2 }],
    }),
    sets: () => ({
      queryKey: ["sets"],
      queryFn: async () => [
        { number: 1, start: 1, end: 30, count: 30 },
        { number: 2, start: 31, end: 60, count: 30 },
      ],
    }),
  },
}));

// jsdom <dialog> metodlarini bilmaydi.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

afterEach(cleanup);

const open = (props: Partial<Parameters<typeof WordStartModal>[0]> = {}) =>
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={new QueryClient()}>
        <WordStartModal language="en" onClose={() => {}} {...props} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );

describe("WordStartModal", () => {
  it("tur → daraja → to'plam → sozlamalar", async () => {
    open();
    fireEvent.click(screen.getByTestId("word-type-missing"));
    const level = await screen.findByTestId("word-level-A1");
    await vi.waitFor(() => expect(level).toHaveProperty("disabled", false));
    expect(screen.getByTestId("word-level-A2")).toHaveProperty("disabled", true);
    fireEvent.click(level);
    const set = await screen.findByTestId("word-set-2");
    fireEvent.click(set.querySelector("button")!);
    expect(await screen.findByTestId("word-set-modal")).toBeTruthy();
    // Tur birinchi qadamda tanlangan — qayta so'ralmaydi.
    expect(screen.queryByTestId("word-mode-scramble")).toBeNull();
    fireEvent.click(screen.getByTestId("word-step-back"));
    expect(await screen.findByTestId("word-set-1")).toBeTruthy();
  });

  it("qaytishda to'plamlar qadamidan ochiladi", async () => {
    open({ initialMode: "mixed", initialLevel: "A1" });
    expect(await screen.findByTestId("word-set-1")).toBeTruthy();
  });
});
