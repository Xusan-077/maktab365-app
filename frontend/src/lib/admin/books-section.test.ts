import { describe, expect, it } from "vitest";
import { booksAdminSection, booksSectionQuery, withBooksSection } from "./books-section";

const params = (query: string) => new URLSearchParams(query);

describe("books admin section", () => {
  it("parses the section with textbooks as default", () => {
    expect(booksAdminSection(params(""))).toBe("textbooks");
    expect(booksAdminSection(params("bolim=kutubxona"))).toBe("library");
    expect(booksAdminSection(params("bolim=analitika"))).toBe("analytics");
    expect(booksAdminSection(params("bolim=boshqa"))).toBe("textbooks");
  });

  it("builds section links", () => {
    expect(booksSectionQuery("textbooks")).toBe("");
    expect(booksSectionQuery("library")).toBe("?bolim=kutubxona");
    expect(booksSectionQuery("analytics")).toBe("?bolim=analitika");
  });

  it("keeps the section when filters change", () => {
    expect(withBooksSection(params("bolim=kutubxona&q=a"), "q=b")).toBe("bolim=kutubxona&q=b");
    expect(withBooksSection(params("bolim=kutubxona"), "")).toBe("bolim=kutubxona");
    expect(withBooksSection(params(""), "sinf=5")).toBe("sinf=5");
  });
});
