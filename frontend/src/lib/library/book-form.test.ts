import { describe, expect, it, vi } from "vitest";
import type { AdminBook } from "./admin-api";
import { saveLibraryBook, type LibrarySaveDeps } from "./book-form";

const BOOK = { id: "b1", title: "Kitob", cover_url: null } as unknown as AdminBook;
const image = new File(["x"], "c.png", { type: "image/png" });

function deps() {
  const api = {
    update: vi.fn(async (_id: string, patch: object) => ({ ...BOOK, ...patch }) as AdminBook),
    upload: vi.fn(async () => ({ path: "covers/new.webp" })),
  };
  return { api, deps: api as unknown as LibrarySaveDeps };
}

describe("saveLibraryBook", () => {
  it("faqat ma'lumot: bitta PATCH, muqovaga tegilmaydi", async () => {
    const { api, deps: d } = deps();
    const result = await saveLibraryBook(d, "b1", { title: "Yangi" }, "keep");
    expect(result.status).toBe("saved");
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(api.update).toHaveBeenCalledWith("b1", { title: "Yangi" });
    expect(api.upload).not.toHaveBeenCalled();
  });

  it("ma'lumot + o'z rasmi: PATCH, so'ng rasm yuklanib cover_image yoziladi", async () => {
    const { api, deps: d } = deps();
    await saveLibraryBook(d, "b1", { title: "Yangi" }, image);
    expect(api.upload).toHaveBeenCalledWith(image, "cover");
    expect(api.update.mock.calls[1]).toEqual(["b1", { cover_image: "covers/new.webp" }]);
  });

  it("faqat avtomatik muqova: cover_image bo'sh", async () => {
    const { api, deps: d } = deps();
    await saveLibraryBook(d, "b1", null, "auto");
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(api.update).toHaveBeenCalledWith("b1", { cover_image: "" });
  });

  it("ma'lumot rad etilsa muqova yuborilmaydi va xato ko'tariladi", async () => {
    const { api, deps: d } = deps();
    api.update.mockRejectedValueOnce(new Error("400"));
    await expect(saveLibraryBook(d, "b1", { title: "" }, image)).rejects.toThrow("400");
    expect(api.upload).not.toHaveBeenCalled();
  });

  it("muqova xatosi — cover_failed, ma'lumot saqlangan", async () => {
    const { api, deps: d } = deps();
    api.upload.mockRejectedValueOnce(new Error("upload"));
    const result = await saveLibraryBook(d, "b1", { title: "Yangi" }, image);
    expect(result.status).toBe("cover_failed");
    expect(result.book.title).toBe("Yangi");
  });
});
