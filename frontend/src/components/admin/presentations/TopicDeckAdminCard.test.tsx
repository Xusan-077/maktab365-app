// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { ApiError } from "@/lib/api/types";
import uz from "@/lib/i18n/messages/uz.json";
import { MOCK_DECK, mockAdminDeck } from "@/mocks/presentations";

const publicApi = vi.hoisted(() => ({ topicPresentation: vi.fn() }));
const adminApi = vi.hoisted(() => ({ create: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("@/lib/presentations/api", () => ({ getPresentationsApi: () => publicApi }));
vi.mock("@/lib/presentations/admin-api", () => ({
  getPresentationsAdminApi: () => adminApi,
  adminPresentationKeys: { all: () => ["admin", "presentations"] },
}));
vi.mock("@/lib/i18n/navigation", () => ({
  usePathname: () => "/admin/kitoblar/b1/mavzu/c1",
  useRouter: () => router,
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { TopicDeckAdminCard } from "./TopicDeckAdminCard";

const t = uz.deckEditor;
const RETURN = encodeURIComponent("/admin/kitoblar/b1/mavzu/c1");

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <TopicDeckAdminCard topicId="c1" title="Kvadrat tenglama" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("TopicDeckAdminCard", () => {
  it("bor taqdimot: holat va muharrir havolasi (qaytish bilan)", async () => {
    publicApi.topicPresentation.mockResolvedValue({ ...MOCK_DECK, status: "draft" });
    setup();
    const link = await screen.findByRole("link", { name: t.topicCard.edit });
    expect(link.getAttribute("href")).toBe(`/admin/taqdimotlar/${MOCK_DECK.id}?qaytish=${RETURN}`);
    expect(screen.getByText(t.status.draft)).toBeTruthy();
  });

  it("yo'q: yaratadi va muharrirga o'tadi", async () => {
    publicApi.topicPresentation.mockResolvedValue(null);
    adminApi.create.mockResolvedValue(mockAdminDeck({ id: "p-new" }));
    setup();
    fireEvent.click(await screen.findByRole("button", { name: t.topicCard.create }));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(`/admin/taqdimotlar/p-new?qaytish=${RETURN}`),
    );
    expect(adminApi.create).toHaveBeenCalledWith({
      chapter_id: "c1",
      title: "Kvadrat tenglama",
      source: "template",
    });
  });

  it("parallel yaratilgan bo'lsa (409) — qayta o'qiydi", async () => {
    publicApi.topicPresentation.mockResolvedValueOnce(null).mockResolvedValue(MOCK_DECK);
    adminApi.create.mockRejectedValue(new ApiError("x", 409, { code: "presentation_exists" }));
    setup();
    fireEvent.click(await screen.findByRole("button", { name: t.topicCard.create }));
    expect(await screen.findByRole("link", { name: t.topicCard.edit })).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });
});
