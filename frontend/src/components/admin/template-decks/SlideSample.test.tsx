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
  it("quiz va true_false — oddiy raqamli ro'yxat (variant va javobsiz)", () => {
    const quiz = renderSample({ type: "quiz", questions: ["Birinchi savol?", "Ikkinchi savol?"] });
    expect(quiz.dataset.type).toBe("quiz");
    expect(within(quiz).getByText("Savollar")).toBeTruthy();
    expect(within(quiz).getByText("Ikkinchi savol?")).toBeTruthy();
    cleanup();
    const statements = renderSample({ type: "true_false", statements: ["Yer yumaloq."] });
    expect(within(statements).getByText("To'g'ri yoki noto'g'ri?")).toBeTruthy();
    expect(within(statements).getByText("Yer yumaloq.")).toBeTruthy();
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
