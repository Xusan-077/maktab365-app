import { describe, expect, it, vi } from "vitest";
import { createHttpClient } from "@/lib/api/http-client";
import { ApiError } from "@/lib/api/types";
import { mockAdminDeck } from "@/mocks/presentations";
import { PRESENTATIONS_PAGE_SIZE, PresentationsAdminApi } from "./admin-api";

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    ...init,
  });

/** Haqiqiy HTTP klient + soxta `fetch`: so'rov URL'i va javob shakli tekshiriladi. */
function setup(respond: (request: Request) => Response) {
  const fetchMock = vi.fn(async (request: Request) => respond(request));
  const fetchImpl = (input: RequestInfo | URL, init?: RequestInit) =>
    fetchMock(new Request(input, init));
  const api = new PresentationsAdminApi(
    createHttpClient({ baseUrl: "http://api.test", fetch: fetchImpl as typeof fetch }),
  );
  return { api, fetchMock };
}

describe("PresentationsAdminApi", () => {
  it("ro'yxat — backend kabi sahifalangan javob (`{count, results}`)", async () => {
    const page = {
      count: 21,
      next: "http://api.test/?page=2",
      previous: null,
      results: [mockAdminDeck()],
    };
    const { api, fetchMock } = setup(() => json(page));
    expect(await api.list({ q: "parabola", status: "draft", page: 2 })).toEqual(page);
    const url = new URL(fetchMock.mock.calls[0]![0].url);
    expect(url.pathname).toBe("/api/v1/admin/presentations/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "parabola",
      status: "draft",
      page: "2",
      page_size: String(PRESENTATIONS_PAGE_SIZE),
    });
  });

  it("tekshiruv tanasi `{deck}`; xato `details` yo'llari bilan", async () => {
    const { api, fetchMock } = setup(() =>
      json(
        { code: "validation_error", message: "x", details: { "slides.1.heading": ["required"] } },
        { status: 400 },
      ),
    );
    const error = await api.update("p1", { slides: [] }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).details).toEqual({ "slides.1.heading": ["required"] });
    expect(fetchMock.mock.calls[0]![0].method).toBe("PATCH");

    const preview = setup(() =>
      json({ valid: true, title: "", subject: null, slides: [], slide_count: 0, errors: {} }),
    );
    await preview.api.importPreview([{ type: "title" }]);
    expect(await preview.fetchMock.mock.calls[0]![0].json()).toEqual({ deck: [{ type: "title" }] });
  });

  it("o'chirish: 204 tanasiz", async () => {
    const { api } = setup(() => new Response(null, { status: 204 }));
    await expect(api.remove("p1")).resolves.toBeUndefined();
  });
});
