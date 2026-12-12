import { afterEach, describe, expect, it, vi } from "vitest";
import { searchDocument } from "./find";
import { createImageDocument, FULL_WIDTH } from "./image-document";
import { imagePages } from "./image-window";

const images = { base_url: "https://cdn.test/pages/b/v/", aspects: [1.4, 1.5] };

const stubText = (pages: Record<string, string>) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const str = pages[url.slice(images.base_url.length)];
      return str === undefined
        ? new Response("", { status: 404 })
        : Response.json({ items: [[str, 0.1, 0.2, 0.5, 0.03]] });
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("createImageDocument", () => {
  it("builds page urls and aspect-preserving viewports", async () => {
    const doc = createImageDocument(images);
    const viewport = (await doc.getPage(2)).getViewport({ scale: 1 });

    expect(doc.numPages).toBe(2);
    expect(viewport.height / viewport.width).toBeCloseTo(1.5);
    expect(doc.imageUrl(2, FULL_WIDTH)).toBe("https://cdn.test/pages/b/v/2-1200.webp");
  });

  it("is searchable and fetches each page's text once", async () => {
    stubText({ "1.json": "Kirish", "2.json": "Kvadrat tenglama" });
    const doc = createImageDocument(images);

    const first = await searchDocument(doc, "tenglama");
    await searchDocument(doc, "tenglama");

    expect(first.hits.map((hit) => hit.page)).toEqual([2]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("retries a page text that failed to load", async () => {
    stubText({});
    const doc = createImageDocument(images);

    await expect(doc.textItems(1)).rejects.toThrow("page_text_404");
    await expect(doc.textItems(1)).rejects.toThrow("page_text_404");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("imagePages", () => {
  it.each([
    [[5], 240, [5, 6, 7, 4]],
    [[1], 240, [1, 2, 3]],
    [[240], 240, [240, 239]],
    [[4, 5], 240, [4, 5, 6, 7, 3]],
    [[4, 5, 90, 91], 240, [4, 5, 90, 91, 92]],
  ])("visible %j of %i → %j", (visible, total, expected) => {
    expect([...imagePages(visible, total)]).toEqual(expected);
  });
});
