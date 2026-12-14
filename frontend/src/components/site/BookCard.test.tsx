// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { PdfBook } from "@/lib/pdf-books/api";

vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// O'qish progressi (so'rovlar) bu testga kirmaydi.
vi.mock("./BookProgress", () => ({ BookCoverProgress: () => null, BookMetaProgress: () => null }));

import { BookCard } from "./BookCard";

const book = (over: Partial<PdfBook> = {}): PdfBook => ({
  id: "b1",
  title: { uz: "Algebra" },
  grade: 9,
  subject: "algebra",
  subject_title: { uz: "Algebra" },
  subject_group: "exact",
  slug: "9-sinf-algebra",
  page_count: 200,
  size_bytes: 1024,
  cover: null,
  cover_small: null,
  language: "uz",
  kind: "book",
  published_year: null,
  has_map: false,
  unverified: false,
  published_at: null,
  ...over,
});

function setup(props: Partial<React.ComponentProps<typeof BookCard>> = {}) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <BookCard book={book()} {...props} />
    </NextIntlClientProvider>,
  );
  return screen.getByTestId("pdf-book-card");
}

afterEach(cleanup);

describe("BookCard", () => {
  it("til va nashr yili muqova ustida, ma'lumot qatorida faqat sinf", () => {
    const card = setup({ book: book({ published_year: 2024 }) });
    expect(screen.getByText("O'zbekcha")).toBeTruthy();
    expect(screen.getByText("2024")).toBeTruthy();
    expect(screen.getByText("Nashr: 2024").className).toContain("sr-only");
    expect(card.textContent).not.toContain("· O'zbekcha");
  });

  it("nashr yili bo'lmasa faqat til belgisi", () => {
    setup();
    expect(screen.getByText("O'zbekcha")).toBeTruthy();
    expect(screen.queryByText(/Nashr/)).toBeNull();
  });

  it("asosiy saytda muqova reader'ga, nom kitob sahifasiga; panelda butun karta kitob sahifasiga", () => {
    setup();
    const read = screen.getByTestId("pdf-book-card-read");
    expect(read.getAttribute("href")).toBe("/darsliklar/9/9-sinf-algebra/oqish");
    expect(read.getAttribute("aria-label")).toBe("Algebra — o'qish");
    expect(screen.getByTestId("pdf-book-card-page").getAttribute("href")).toBe(
      "/darsliklar/9/9-sinf-algebra",
    );
    cleanup();
    expect(setup({ base: "kabinet" }).getAttribute("href")).toBe(
      "/kabinet/darsliklar/9/9-sinf-algebra",
    );
  });
});
