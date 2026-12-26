// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { MotionProvider } from "@/components/ui/motion";
import uz from "@/lib/i18n/messages/uz.json";
import type * as RatingApi from "@/lib/rating/api";
import type { LeaderRow, Leaders } from "@/lib/rating/api";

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
  leaders: vi.fn(),
  list: vi.fn(),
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
vi.mock("@/lib/rating/api", async (importOriginal) => {
  const { mergeLeaders, nextLeadersPage } = await importOriginal<typeof RatingApi>();
  return {
    ratingQueries: {
      leaders: (scope: string, period: string) => ({
        queryKey: ["leaders", scope, period],
        queryFn: ({ pageParam }: { pageParam: number }) => state.leaders(scope, period, pageParam),
        initialPageParam: 1,
        getNextPageParam: nextLeadersPage,
        select: mergeLeaders,
      }),
      list: (params: unknown) => ({
        queryKey: ["list", params],
        queryFn: () => state.list(params),
      }),
    },
  };
});

import { RatingView } from "./RatingView";

const t = uz.rating;

const row = (rank: number, title: string, over: Partial<LeaderRow> = {}): LeaderRow => ({
  rank,
  score: 100 - rank,
  title,
  total_xp: 500,
  is_mine: false,
  area: null,
  grade: null,
  class_letter: "",
  ...over,
});

const home: Leaders["home"] = {
  is_student: true,
  region: { code: 1726, name: { uz: "Toshkent shahri" } },
  district: { code: 1726262, name: { uz: "Chilonzor tumani" } },
  school: { id: "s-1", number: 12, name: "" },
  school_pending: false,
  grade: 7,
  class_letter: "B",
};

const board = (over: Partial<Leaders> = {}): Leaders => ({
  scope: "country",
  period: "month",
  missing: null,
  count: 40,
  page: 1,
  page_size: 100,
  results: [
    row(1, "Ali V.", { area: { uz: "Samarqand viloyati" } }),
    row(2, "Vali A."),
    row(3, "Olim K."),
    row(4, "Sardor T.", { is_mine: true }),
  ],
  me: { rank: 4, score: 96, gap: 1 },
  home,
  ...over,
});

function setup(search = "") {
  state.search = search;
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MotionProvider>
          <RatingView base="/student/rating" />
        </MotionProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  state.leaders.mockResolvedValue(board());
});
afterEach(cleanup);

describe("RatingView", () => {
  it("uchta tab; Global — O'zbekiston, o'z hududi nomlari bilan", async () => {
    setup();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      t.tabs.global + t.tabHints.global,
      t.tabs.school + t.tabHints.school,
      t.tabs.contest + t.tabHints.contest,
    ]);
    const podium = await screen.findByTestId("rating-podium");
    expect(podium.textContent).toContain("Ali V.");
    expect(screen.getByTestId("rating-scope-region").textContent).toBe("Toshkent shahri");
    expect(screen.getByTestId("rating-scope-district").textContent).toBe("Chilonzor tumani");
    expect(state.leaders).toHaveBeenCalledWith("country", "month", 1);
  });

  it("o'z o'rni va oldingi o'ringa qancha qolgani; o'zim ro'yxatda belgilanaman", async () => {
    setup();
    const standing = await screen.findByTestId("rating-standing");
    expect(standing.textContent).toContain("40 o'quvchi ichida");
    expect(standing.textContent).toContain("Oldingi o'ringa 1 XP qoldi");
    const list = screen.getByTestId("rating-leaders");
    expect(list.querySelector("[data-mine]")?.textContent).toContain("Sardor T.");
    expect(screen.getByRole("button", { name: new RegExp(t.standing.show) })).toBeTruthy();
  });

  it("qator va podium bosilsa tafsilot ochiladi, oldindagi o'quvchi ko'rsatiladi", async () => {
    setup();
    const standing = await screen.findByTestId("rating-standing");
    expect(standing.textContent).toContain("Oldinda: Olim K.");
    fireEvent.click(screen.getByRole("button", { name: /Ali V\./ }));
    expect(screen.getByTestId("rating-details").textContent).toContain("Sizdan 3 XP oldinda");
    const mine = screen.getByTestId("rating-leaders").querySelector("button")!;
    fireEvent.click(mine);
    expect(mine.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("rating-details").textContent).toContain("Jami 500 XP");
    fireEvent.click(mine);
    expect(screen.queryByTestId("rating-details")).toBeNull();
  });

  it("doira va tab URL'ga yoziladi, davr saqlanadi", async () => {
    setup("davr=all");
    fireEvent.click(await screen.findByRole("button", { name: "Chilonzor tumani" }));
    expect(state.replace).toHaveBeenLastCalledWith("/student/rating?davr=all&doira=tuman", {
      scroll: false,
    });
    fireEvent.click(screen.getByTestId("rating-tab-school"));
    expect(state.replace).toHaveBeenLastCalledWith("/student/rating?davr=all&bolim=maktab", {
      scroll: false,
    });
  });

  it("«Maktabim»: maktab va sinf nomi bilan; ustozda sinf yo'q", async () => {
    state.leaders.mockResolvedValue(board({ scope: "school" }));
    setup("bolim=maktab");
    expect((await screen.findByTestId("rating-scope-school")).textContent).toBe("12-maktab");
    expect(screen.getByTestId("rating-scope-class").textContent).toBe("7-B sinf");
    cleanup();

    state.leaders.mockResolvedValue(
      board({ scope: "school", me: null, home: { ...home, is_student: false } }),
    );
    setup("bolim=maktab");
    await screen.findByTestId("rating-podium");
    expect(screen.queryByTestId("rating-scope-class")).toBeNull();
    expect(screen.queryByTestId("rating-standing")).toBeNull();
  });

  it("ma'lumot yetishmasa — tushuntirish va profilni to'ldirish havolasi", async () => {
    state.leaders.mockResolvedValue(
      board({ missing: "district", results: [], me: null, count: 0 }),
    );
    setup("doira=viloyat");
    expect(await screen.findByText(t.missing.district)).toBeTruthy();
    expect(screen.getByRole("link", { name: t.fillProfile }).getAttribute("href")).toBe(
      "/settings?tahrir=profil",
    );
  });

  it("maktab tasdiq kutayotgan bo'lsa — havolasiz xabar", async () => {
    state.leaders.mockResolvedValue(
      board({ missing: "school_pending", results: [], me: null, count: 0 }),
    );
    setup("bolim=maktab");
    expect(await screen.findByText(t.missing.school_pending)).toBeTruthy();
    expect(screen.queryByRole("link", { name: t.fillProfile })).toBeNull();
  });

  it("hech kim XP to'plamagan bo'lsa — taklif, lekin ro'yxatda hamma bor", async () => {
    const results = [
      row(1, "Ali V.", { score: 0 }),
      row(1, "Vali A.", { score: 0, is_mine: true }),
    ];
    state.leaders.mockResolvedValue(board({ results, me: { rank: 1, score: 0, gap: null } }));
    setup();
    expect(await screen.findByText(t.emptyBoard)).toBeTruthy();
    expect(screen.getByTestId("rating-leaders").children).toHaveLength(2);
    expect(screen.queryByTestId("rating-podium")).toBeNull();
    expect(screen.queryByTestId("rating-standing")).toBeNull();
  });

  it("0 XP o'quvchi shohsupaga chiqmaydi, ro'yxatda ko'rinadi", async () => {
    state.leaders.mockResolvedValue(
      board({ results: [row(1, "Ali V."), row(2, "Vali A.", { score: 0 })] }),
    );
    setup();
    expect((await screen.findByTestId("rating-podium")).textContent).not.toContain("Vali A.");
    const second = screen.getByTestId("rating-leaders").querySelector("button")!;
    fireEvent.click(second);
    expect(second.getAttribute("aria-expanded")).toBe("true");
  });

  it("«Yana ko'rsatish» keyingi sahifani ro'yxatga qo'shadi", async () => {
    state.leaders.mockImplementation(async (_scope, _period, page: number) =>
      page === 1
        ? board({ count: 5, page_size: 4 })
        : board({ count: 5, page_size: 4, page: 2, results: [row(5, "Nodira S.")] }),
    );
    setup();
    fireEvent.click(await screen.findByRole("button", { name: t.loadMore }));
    expect(await screen.findByText("Nodira S.")).toBeTruthy();
    expect(screen.getByText("Sardor T.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: t.loadMore })).toBeNull();
  });

  it("«Bellashuv»: hududlar bosqichma-bosqich, havolalar shu tabda qoladi", async () => {
    state.list.mockResolvedValue({
      scope: "regions",
      period: "month",
      count: 1,
      page: 1,
      page_size: 20,
      results: [
        {
          id: "1726",
          rank: 1,
          score: 900,
          is_mine: true,
          students: 12,
          name: { uz: "Toshkent shahri" },
          number: null,
          title: "",
          grade: null,
          class_letter: "",
          total_xp: null,
        },
      ],
      path: { region: null, district: null, school: null },
      me: null,
    });
    setup("bolim=bellashuv");
    const rows = await screen.findByTestId("rating-regions");
    expect(rows.querySelector("a")?.getAttribute("href")).toBe(
      "/student/rating?bolim=bellashuv&viloyat=1726",
    );
    expect(state.leaders).not.toHaveBeenCalled();
  });
});
