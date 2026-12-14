// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { MotionProvider } from "@/components/ui/motion";

vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const state = vi.hoisted(() => ({
  search: "",
  replace: vi.fn(),
  xp: { data: 0 as number | undefined, isPending: false, isError: false, refetch: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => ({ replace: state.replace }),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/hooks/useXp", () => ({ useXp: () => state.xp }));

import { LevelView } from "./LevelView";

const t = uz.level;

function setup(search = "", xp = 1200) {
  state.search = search;
  state.xp = { data: xp, isPending: false, isError: false, refetch: vi.fn() };
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <MotionProvider>
        <LevelView />
      </MotionProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("LevelView", () => {
  it("to'rtta tab, standart — «Umumiy», jami XP ko'rinadi", () => {
    setup();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      t.tabs.overview,
      t.tabs.levels,
      t.tabs.badges,
      t.tabs.rules,
    ]);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe(t.tabs.overview);
    expect(screen.getByTestId("level-xp").textContent).toMatch(/1[\s\u00a0\u202f]200/);
  });

  it("tab URL'dan o'qiladi va bosilganda `?bolim=` yoziladi", () => {
    setup("bolim=unvonlar");
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe(t.tabs.badges);
    fireEvent.click(screen.getByRole("tab", { name: t.tabs.rules }));
    expect(state.replace).toHaveBeenCalledWith("/kabinet/daraja?bolim=xp", { scroll: false });
    fireEvent.click(screen.getByRole("tab", { name: t.tabs.overview }));
    expect(state.replace).toHaveBeenLastCalledWith("/kabinet/daraja", { scroll: false });
  });

  it("strelka tugmasi keyingi tabga o'tkazadi", () => {
    setup("bolim=xp");
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
    expect(state.replace).toHaveBeenCalledWith("/kabinet/daraja", { scroll: false });
  });

  it("darajalar: 33 ta daraja, joriysi ochiq", () => {
    setup("bolim=darajalar", 1200);
    const current = screen.getAllByRole("button", { expanded: true });
    expect(current).toHaveLength(1);
    expect(document.querySelectorAll("[id^='level-node-']")).toHaveLength(33);
  });

  it("kalkulyator: + bosilganda jami XP oshadi", () => {
    setup("bolim=xp", 0);
    expect(screen.getByTestId("calc-easy").textContent).toBe("5");
    fireEvent.click(screen.getByRole("button", { name: `Ko'paytirish: ${t.rules.hard}` }));
    expect(screen.getByTestId("calc-hard").textContent).toBe("3");
    fireEvent.click(screen.getByRole("button", { name: t.rules.reset }));
    expect(screen.getByTestId("calc-easy").textContent).toBe("0");
    expect(screen.getByTestId("calc-reach").textContent).toBe(t.rules.same);
  });

  it("XP yuklanmasa — qayta urinish tugmasi", () => {
    state.search = "";
    state.xp = { data: undefined, isPending: false, isError: true, refetch: vi.fn() };
    render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <MotionProvider>
          <LevelView />
        </MotionProvider>
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: t.retry }));
    expect(state.xp.refetch).toHaveBeenCalled();
  });
});
