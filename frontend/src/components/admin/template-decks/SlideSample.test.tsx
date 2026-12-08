// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { SlideSample } from "./SlideSample";

function renderSample(sample: unknown) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <SlideSample sample={sample} />
    </NextIntlClientProvider>,
  );
  return screen.getByTestId("slide-sample");
}

afterEach(cleanup);

describe("SlideSample", () => {
  it("quiz: savol, 4 variant va to'g'ri javob belgilangan", () => {
    const slide = renderSample({
      type: "quiz",
      question: "Hindistonga dengiz yo'lini kim ochgan?",
      options: ["Kolumb", "Vasko da Gama", "Magellan", "Vespuchchi"],
      answer: 1,
    });
    expect(slide.dataset.type).toBe("quiz");
    expect(within(slide).getByText("Hindistonga dengiz yo'lini kim ochgan?")).toBeTruthy();
    expect(within(slide).getByText("Vasko da Gama").parentElement?.className).toContain(
      "bg-success-soft",
    );
  });

  it("sarlavhasiz type'da standart sarlavha (backend DEFAULT_TITLE)", () => {
    const slide = renderSample({ type: "summary", items: ["Birinchi", "Ikkinchi"] });
    expect(within(slide).getByText("Xulosa")).toBeTruthy();
    expect(within(slide).getByText("Ikkinchi")).toBeTruthy();
  });

  it("fill_blanks: ___ o'rnida javob", () => {
    const slide = renderSample({
      type: "fill_blanks",
      sentences: [{ text: "Amerikani ___ yilda kashf etgan.", answer: "1492" }],
    });
    expect(within(slide).getByText("1492")).toBeTruthy();
    expect(slide.textContent).not.toContain("___");
  });

  it("noma'lum type va buzuq JSON yiqitmaydi", () => {
    const slide = renderSample({ type: "yangi_type", title: "Sarlavha", items: "xato" });
    expect(within(slide).getByText(uz.templateDecks.admin.slideTypes.noVisual)).toBeTruthy();
    cleanup();
    expect(renderSample({ type: "table", rows: 5 })).toBeTruthy();
  });
});
