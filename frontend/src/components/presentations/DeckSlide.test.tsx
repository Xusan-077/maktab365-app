// @vitest-environment jsdom
import type { ImgHTMLAttributes, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { Slide, SlideType } from "@/lib/presentations/types";
import { MOCK_DECK_SLIDES } from "@/mocks/presentations";

vi.mock("next/image", () => ({
  default: ({
    fill,
    unoptimized,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; unoptimized?: boolean }) => {
    void fill;
    void unoptimized;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} alt={props.alt ?? ""} />;
  },
}));
vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { DeckSlide, type DeckSlideProps } from "./DeckSlide";

const slideOf = <T extends SlideType>(type: T) =>
  MOCK_DECK_SLIDES.find((slide) => slide.type === type) as Extract<Slide, { type: T }>;

function show(slide: Slide, props: Partial<DeckSlideProps> = {}) {
  return render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <DeckSlide slide={slide} {...props} />
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("DeckSlide", () => {
  it("mock 15 turni ham qamraydi va har biri xatosiz chiziladi", () => {
    expect(new Set(MOCK_DECK_SLIDES.map((slide) => slide.type)).size).toBe(15);
    for (const slide of MOCK_DECK_SLIDES) {
      const { container, unmount } = show(slide);
      expect(container.textContent, slide.type).not.toBe("");
      unmount();
    }
  });

  it("formula KaTeX bilan chiziladi", () => {
    const { container } = show(slideOf("bullets"));
    expect(container.querySelector(".katex")).toBeTruthy();
    expect(container.querySelector("strong")?.textContent).toBe("a");
  });

  it("quiz: javob → izoh → keyingi; oxirida natija va onScore", () => {
    const onQuizScore = vi.fn();
    show(slideOf("quiz"), { onQuizScore });
    // 1-savol: to'g'ri (Bitta), 2-savol: xato (Ozod), 3-savol: to'g'ri (±3).
    for (const answer of ["Bitta", "Ozod", "±3"]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(answer) }));
      expect(screen.getByRole("status")).toBeTruthy();
      fireEvent.click(screen.getByTestId("quiz-next"));
    }
    expect(screen.getByTestId("quiz-result").textContent).toContain("2 / 3");
    expect(onQuizScore).toHaveBeenCalledWith("test", 2, 3);
    fireEvent.click(screen.getByRole("button", { name: uz.deck.quiz.retry }));
    expect(screen.getAllByTestId("quiz-option")).toHaveLength(2);
  });

  it("match: to'g'ri juft qulflanadi, hammasi juftlansa — tabrik", () => {
    show(slideOf("match"));
    const terms = screen.getAllByTestId("match-term");
    const definition = (text: string) =>
      screen.getAllByTestId("match-definition").find((node) => node.textContent === text)!;
    fireEvent.click(terms[0]!);
    fireEvent.click(definition("Ozod had"));
    expect(definition("Ozod had").className).toContain("deck-shake");
    const pairs = [
      [0, "Bosh koeffitsiyent"],
      [1, "Ikkinchi koeffitsiyent"],
      [2, "Ozod had"],
    ] as const;
    for (const [term, text] of pairs) {
      fireEvent.click(terms[term]!);
      fireEvent.click(definition(text));
    }
    expect(screen.getByTestId("match-done").textContent).toContain("1");
  });

  it("formulaLab: slayder natijani yangilaydi", () => {
    show(slideOf("formulaLab"));
    expect(screen.getByTestId("formula-result").textContent).toBe("16");
    const [, b] = screen.getAllByRole("slider");
    fireEvent.change(b!, { target: { value: "0" } });
    expect(screen.getByTestId("formula-result").textContent).toBe("12");
  });

  it("glossary: demo shabloni va belgini almashtirish", () => {
    show(slideOf("glossary"));
    expect(screen.getByText("x = 3 → x² = 9")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "5" } });
    expect(screen.getByText("x = 5 → x² = 25")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Plyus-minus" }));
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Plyus-minus");
  });

  it("graph: ildizlar va cho'qqi matnda; parametr o'zgarsa yangilanadi", () => {
    show(slideOf("graph"));
    const facts = () => screen.getByTestId("graph-facts").textContent;
    expect(facts()).toContain("x = -2; x = 2");
    expect(facts()).toContain("(0; -4)");
    const [, c] = screen.getAllByRole("slider");
    fireEvent.change(c!, { target: { value: "2" } });
    expect(facts()).toContain(uz.deck.graph.noRoots);
  });

  it("steps birma-bir ochiladi", () => {
    show(slideOf("steps"));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: uz.deck.slides.nextStep }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("hotspots: maydon tanlansa matni chiqadi", () => {
    show(slideOf("hotspots"));
    fireEvent.click(screen.getAllByTestId("hotspot")[1]!);
    expect(screen.getByText("90° shimoliy.")).toBeTruthy();
  });

  it("flipcards va timeline", () => {
    show(slideOf("flipcards"));
    const [card] = screen.getAllByTestId("flipcard");
    fireEvent.click(card!);
    expect(card!.getAttribute("aria-pressed")).toBe("true");
    cleanup();
    show(slideOf("timeline"));
    fireEvent.click(screen.getAllByTestId("timeline-event")[2]!);
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Dekart");
  });

  it("goodbye: ichki havola va jarayon yig'indisi", () => {
    show(slideOf("goodbye"), { summary: { viewed: 5, total: 15, quizScore: 2, quizTotal: 3 } });
    expect(screen.getByRole("link", { name: uz.deck.slides.practice }).getAttribute("href")).toBe(
      "/games",
    );
    expect(screen.getByTestId("deck-summary").textContent).toContain("5 / 15");
  });
});
