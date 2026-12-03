// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import { SLIDE_TYPES, newSlide, setIn, type Path } from "@/lib/presentations/editor";
import type { ErrorMap } from "@/lib/presentations/editor-errors";
import type { Slide, SlideOf, SlideType } from "@/lib/presentations/types";
import { MOCK_DECK_SLIDES } from "@/mocks/presentations";
import { stubDialog } from "../games/test-fixtures";
import { SlideEditorProvider } from "./fields";
import { SlideForm, parsePoints } from "./SlideForms";

const t = uz.deckEditor;
/** Har yangilangan slayd yoziladi; `latest()` — oxirgisi. */
const record = vi.fn<(slide: Slide) => void>();
/** Oxirgi yangilangan slayd, turi tekshirilgan holda. */
function latest<T extends SlideType>(type: T): SlideOf<T> {
  const slide = record.mock.lastCall?.[0];
  expect(slide?.type).toBe(type);
  return slide as SlideOf<T>;
}

function Harness({ initial, errors = {} }: { initial: Slide; errors?: ErrorMap }) {
  const [slide, setSlide] = useState(initial);
  const update = (path: Path, value: unknown) =>
    setSlide((current) => {
      const next = setIn(current, path, value);
      record(next);
      return next;
    });
  return (
    <SlideEditorProvider value={{ slide, errors, update }}>
      <SlideForm />
    </SlideEditorProvider>
  );
}

function setup(slide: Slide, errors?: ErrorMap) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <Harness initial={slide} errors={errors} />
    </NextIntlClientProvider>,
  );
}

const input = (path: string) =>
  document.querySelector(`[data-path="${path}"]`) as HTMLInputElement | null;

beforeEach(() => {
  record.mockReset();
  stubDialog();
});
afterEach(cleanup);

describe("SlideForm", () => {
  it.each(MOCK_DECK_SLIDES.map((slide) => [slide.type, slide] as const))(
    "%s: forma to'ldirilgan qiymatlar bilan chiziladi",
    (type, slide) => {
      setup(slide);
      expect(screen.getByTestId("slide-form").dataset.slideType).toBe(type);
      expect(input("id")?.value).toBe(slide.id);
      const main =
        slide.type === "title" ? "title" : slide.type === "goodbye" ? "farewell" : "heading";
      expect(input(main)?.value).toBe((slide as Record<string, unknown>)[main]);
    },
  );

  it.each(SLIDE_TYPES)("%s: yangi (bo'sh) slayd ham chiziladi", (type) => {
    setup(newSlide(type, []));
    expect(screen.getByTestId("slide-form").dataset.slideType).toBe(type);
  });

  it("ro'yxat: eng kamida olib tashlab bo'lmaydi, ko'pida qo'shib bo'lmaydi", () => {
    setup(newSlide("recap", []));
    const cards = document.querySelector('[data-path="cards"]') as HTMLElement;
    const removes = within(cards).getAllByRole("button", { name: t.form.remove });
    expect(removes.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    expect(
      (within(cards).getByRole("button", { name: t.form.add }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("quiz: variant qo'shish va to'g'ri javob tanlovi", () => {
    setup(newSlide("quiz", []));
    fireEvent.change(input("questions.0.options.1")!, { target: { value: "Ikki" } });
    expect(latest("quiz").questions[0]!.options[1]).toBe("Ikki");
    const options = document.querySelector('[data-path="questions.0.options"]') as HTMLElement;
    const removes = within(options).getAllByRole("button", { name: t.form.remove });
    fireEvent.click(removes[3]!);
    expect(latest("quiz").questions[0]!.options).toHaveLength(3);
  });

  it("son maydoni: oraliq matn saqlanadi, yaroqli son yoziladi", () => {
    setup(newSlide("graph", []));
    const min = input("params.0.min")!;
    fireEvent.change(min, { target: { value: "-" } });
    expect(min.value).toBe("-");
    expect(record).not.toHaveBeenCalled();
    fireEvent.change(min, { target: { value: "-2,5" } });
    expect(latest("graph").params?.[0]!.min).toBe(-2.5);
  });

  it("glossary: jonli misolni yoqish/o'chirish", () => {
    setup(newSlide("glossary", []));
    const toggle = screen.getAllByRole("checkbox", { name: t.form.demo })[0]!;
    fireEvent.click(toggle);
    expect(latest("glossary").items[0]!.demo?.expr).toBe("n^2");
    fireEvent.click(toggle);
    expect(latest("glossary").items[0]).not.toHaveProperty("demo");
  });

  it("hotspots: ko'pburchak nuqtalari matndan o'qiladi", () => {
    const slide = setIn(newSlide("hotspots", []), ["regions", 0, "area"], {
      shape: "polygon",
      points: [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
    });
    setup(slide);
    const points = input("regions.0.area.points")!;
    expect(points.value).toBe("1,2 3,4 5,6");
    fireEvent.change(points, { target: { value: "10,10 20,10 15,30 5,5" } });
    expect(latest("hotspots").regions[0]!.area).toEqual({
      shape: "polygon",
      points: [
        [10, 10],
        [20, 10],
        [15, 30],
        [5, 5],
      ],
    });
    fireEvent.change(points, { target: { value: "10,x" } });
    expect(screen.getByText(t.errors.invalid_format)).toBeTruthy();
  });

  it("server xatosi maydon ostida va slayd darajasida", () => {
    setup(newSlide("match", []), {
      heading: ["required"],
      "": ["too_many_words"],
      "pairs.1.term": ["too_long"],
    });
    expect(input("heading")?.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(t.errors.too_many_words)).toBeTruthy();
    expect(input("pairs.1.term")?.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("parsePoints", () => {
  it("juftlar; yaroqsiz — null", () => {
    expect(parsePoints(" 1,2  3.5,4 ")).toEqual([
      [1, 2],
      [3.5, 4],
    ]);
    expect(parsePoints("1,2,3")).toBeNull();
    expect(parsePoints("")).toBeNull();
  });
});

vi.mock("next/image", () => ({ default: () => null }));
