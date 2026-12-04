import { describe, expect, it } from "vitest";
import { MOCK_DECK } from "@/mocks/presentations";
import {
  DECK_FORMAT,
  SLIDE_TYPES,
  applyImport,
  countChanges,
  duplicateSlide,
  exportFileName,
  getIn,
  moveItem,
  newSlide,
  parseJson,
  removeItem,
  setIn,
  slideTitle,
  toDeckExport,
  uniqueSlideId,
  type DeckDraft,
} from "./editor";
import type { Slide } from "./types";

const draft = (slides: Slide[] = MOCK_DECK.slides): DeckDraft => ({
  title: "Kvadrat tenglama",
  subject: "math",
  theme_override: "",
  slides,
});

describe("uniqueSlideId", () => {
  it("band bo'lmasa — o'zi, aks holda raqam qo'shiladi", () => {
    expect(uniqueSlideId("quiz", [])).toBe("quiz");
    expect(uniqueSlideId("quiz", ["quiz", "quiz-2"])).toBe("quiz-3");
  });

  it("backend qolipiga keltiriladi", () => {
    expect(uniqueSlideId("Yangi Slayd!", [])).toBe("yangi-slayd");
    expect(uniqueSlideId("—", [])).toBe("slayd");
    expect(uniqueSlideId("a".repeat(40), [])).toMatch(/^[a-z0-9][a-z0-9-]{0,31}$/);
  });
});

describe("newSlide", () => {
  it("15 turning hammasi; ro'yxatlar backend eng kam soniga to'ldirilgan", () => {
    expect(SLIDE_TYPES).toHaveLength(15);
    const slides = SLIDE_TYPES.map((type) => newSlide(type, []));
    expect(slides.map((slide) => slide.type)).toEqual(SLIDE_TYPES);
    const quiz = slides.find((slide) => slide.type === "quiz");
    expect(quiz?.type === "quiz" && quiz.questions).toHaveLength(3);
    const goodbye = slides.find((slide) => slide.type === "goodbye");
    expect(goodbye?.type === "goodbye" && goodbye.summary).toHaveLength(3);
  });

  it("id to'plamda takrorlanmaydi", () => {
    expect(newSlide("quiz", ["quiz"]).id).toBe("quiz-2");
    expect(newSlide("formulaLab", []).id).toBe("formula");
  });
});

describe("getIn / setIn", () => {
  const slide = newSlide("quiz", []);

  it("chuqur yo'l bo'yicha o'zgarmas yangilash", () => {
    const next = setIn(slide, ["questions", 1, "options", 2], "Javob");
    expect(getIn(next, ["questions", 1, "options", 2])).toBe("Javob");
    expect(getIn(slide, ["questions", 1, "options", 2])).toBe("");
    expect(next).not.toBe(slide);
  });

  it("`undefined` kalitni olib tashlaydi", () => {
    const withKicker = setIn(newSlide("title", []), ["kicker"], "9-sinf");
    expect(withKicker).toHaveProperty("kicker", "9-sinf");
    expect(setIn(withKicker, ["kicker"], undefined)).not.toHaveProperty("kicker");
  });

  it("yo'q oraliq obyekt yaratiladi", () => {
    expect(setIn({}, ["demo", "label"], "x")).toEqual({ demo: { label: "x" } });
  });
});

describe("ro'yxat amallari", () => {
  it("moveItem / removeItem", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(removeItem(["a", "b", "c"], 1)).toEqual(["a", "c"]);
  });

  it("nusxa yangi id oladi va asl nusxadan mustaqil", () => {
    const quiz = newSlide("quiz", []);
    const copy = duplicateSlide(quiz, ["quiz"]);
    expect(copy.id).toBe("quiz-2");
    expect(copy.type === "quiz" && copy.questions[0]).not.toBe(
      quiz.type === "quiz" && quiz.questions[0],
    );
  });
});

describe("countChanges", () => {
  it("sozlamalar bitta guruh, har o'zgargan slayd alohida", () => {
    const saved = draft();
    expect(countChanges(saved, saved)).toBe(0);
    const edited: DeckDraft = {
      ...saved,
      title: "Yangi",
      slides: [
        setIn(saved.slides[0]!, ["intro"], "x"),
        ...saved.slides.slice(1),
        newSlide("match", []),
      ],
    };
    expect(countChanges(saved, edited)).toBe(3);
  });
});

describe("eksport / import", () => {
  it("backend eksport formati", () => {
    const value = toDeckExport(draft());
    expect(value).toEqual({
      format: DECK_FORMAT,
      version: 1,
      title: "Kvadrat tenglama",
      subject: "math",
      slides: MOCK_DECK.slides,
    });
  });

  it("fayl nomi lotin, chiziqcha bilan", () => {
    expect(exportFileName("O'zbekiston xaritasi: masshtab")).toBe(
      "ozbekiston-xaritasi-masshtab.presentation.json",
    );
    expect(exportFileName("Квадрат")).toBe("taqdimot.presentation.json");
  });

  it("parseJson sintaksis xatosini ushlaydi", () => {
    expect(parseJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseJson("{a:1}")).toEqual({ ok: false });
  });

  it("applyImport: slaydlar va fan almashadi, nom saqlanadi", () => {
    const slides = [newSlide("title", [])];
    const base = draft();
    expect(applyImport(base, { slides, subject: null })).toEqual({ ...base, slides });
    expect(applyImport(base, { slides, subject: "tarix" })).toEqual({
      ...base,
      subject: "tarix",
      slides,
    });
  });
});

it("slideTitle", () => {
  const title = setIn(newSlide("title", []), ["title"], "Kirish");
  expect(slideTitle(title)).toBe("Kirish");
  expect(slideTitle(setIn(newSlide("goodbye", []), ["farewell"], "Xayr"))).toBe("Xayr");
  expect(slideTitle(setIn(newSlide("match", []), ["heading"], "Juftlang"))).toBe("Juftlang");
});
