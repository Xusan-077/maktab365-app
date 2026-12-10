// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { SlideBackgrounds } from "@/lib/presentations/slide-renderer/background";
import type { AnySlide } from "@/lib/presentations/slide-renderer/slides";
import { resolveTheme, type HtmlThemeKind } from "@/lib/presentations/slide-renderer/theme";

// `next/font` faqat Next kompilyatorida ishlaydi.
vi.mock("./fonts", () => ({ fontStack: (name: string) => `"${name}", sans-serif` }));

import { largestFit } from "./FitText";
import { SlideRenderer } from "./SlideRenderer";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const kind: HtmlThemeKind = {
  background_url: "https://cdn.test/bg.webp",
  surface: "FFFFFF",
  safe_area: { left: 7, top: 9, right: 7, bottom: 9 },
  style: {
    heading_font: "Playfair Display",
    body_font: "Inter",
    text: "1F2937",
    muted: "4B5563",
    accent: "15540D",
    accent2: "249217",
    on_accent: "FFFFFF",
    card: "FFFFFF",
    card_alpha: null,
    card_text: "111111",
    card_muted: "333333",
    tone: "dark",
    heading: "",
    border: null,
    border_pt: 0,
  },
};
const theme = resolveTheme({
  version: 1,
  title: kind,
  content: kind,
  extra_backgrounds: [
    { id: "slide_4", number: 4, surface: "202020", background_url: "https://cdn.test/s4.webp" },
  ],
});

function show(slide: AnySlide, imageUrl?: (assetId: string) => string | null) {
  return render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <SlideRenderer slide={slide} theme={theme} imageUrl={imageUrl} />
    </NextIntlClientProvider>,
  );
}

describe("SlideRenderer — elementlar maketi", () => {
  const slide: AnySlide = {
    type: "definition",
    term: "Atom",
    text: "Materiyaning bo'linmas zarrasi",
  };
  const layouts = {
    definition: {
      term: {
        x: 10,
        y: 20,
        w: 50,
        h: 15,
        visible: true,
        style: { color: "#AA0000", fontSize: 4, fontWeight: 800, textAlign: "right" as const },
      },
      text: { x: 5, y: 50, w: 90, h: 30, visible: false },
    },
  };

  function showLayout(value: typeof layouts | null, placeholders = false) {
    return render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <SlideRenderer slide={slide} theme={theme} layouts={value} placeholders={placeholders} />
      </NextIntlClientProvider>,
    );
  }

  it("maket yo'q — oddiy (xavfsiz hududli) maket", () => {
    const { container } = showLayout(null);
    expect(container.querySelector('[data-testid="slide-area"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="slide-layout"]')).toBeNull();
  });

  it("maket berilgan, lekin shu tur saqlanmagan — standart joylar (backend `has_layout` kabi)", () => {
    const { container } = showLayout({} as typeof layouts);
    expect(container.querySelector('[data-testid="slide-area"]')).toBeNull();
    const term = container.querySelector<HTMLElement>('[data-element="term"]')!;
    expect(term.style.left).toBe("6%");
    expect(term.style.top).toBe("12%");
    expect(container.querySelector('[data-element="text"]')).toBeTruthy();
  });

  it("maket bor — elementlar absolute, foizda, uslub bilan; yashirini chizilmaydi", () => {
    const { container } = showLayout(layouts);
    expect(container.querySelector('[data-testid="slide-area"]')).toBeNull();
    const term = container.querySelector<HTMLElement>('[data-element="term"]')!;
    expect(term.style.left).toBe("10%");
    expect(term.style.top).toBe("20%");
    expect(term.style.width).toBe("50%");
    expect(term.style.height).toBe("15%");
    const text = screen.getByTestId("el-term");
    expect(text.textContent).toBe("Atom");
    const inner = text.firstElementChild as HTMLElement;
    expect(inner.style.color).toBe("rgb(170, 0, 0)");
    expect(inner.style.fontWeight).toBe("800");
    expect(inner.classList.contains("text-right")).toBe(true);
    expect(container.querySelector('[data-element="text"]')).toBeNull(); // visible: false
  });

  it("karta elementi: qalin sarlavha va matn bitta elementda", () => {
    const cards: AnySlide = {
      type: "cards_3",
      title: "Uch",
      items: [{ title: "Bir", text: "Birinchi karta" }],
    };
    const { container } = render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <SlideRenderer
          slide={cards}
          theme={theme}
          layouts={{ cards_3: { card_1: { x: 5, y: 30, w: 28, h: 40, visible: true } } }}
        />
      </NextIntlClientProvider>,
    );
    const card = container.querySelector('[data-element="card_1"]')!;
    expect(card.querySelector("span.font-bold")?.textContent).toBe("Bir");
    expect(card.textContent).toContain("Birinchi karta");
    expect(container.querySelector('[data-element="card_2"]')).toBeNull(); // bo'sh karta chizilmaydi
  });

  it("mavzu matni bo'sh bo'lsa — namuna matn faqat placeholders bilan", () => {
    const empty: AnySlide = { type: "definition", term: "", text: "" };
    const open = { definition: { term: layouts.definition.term } };
    const render1 = (placeholders: boolean) =>
      render(
        <NextIntlClientProvider locale="uz" messages={uz}>
          <SlideRenderer slide={empty} theme={theme} layouts={open} placeholders={placeholders} />
        </NextIntlClientProvider>,
      );
    const without = render1(false);
    expect(without.container.querySelector('[data-element="term"]')).toBeNull();
    cleanup();
    const withText = render1(true);
    expect(withText.container.querySelector('[data-element="term"]')?.textContent).toContain(
      "Atama",
    );
  });
});

describe("SlideRenderer", () => {
  it("titul: sarlavha, izoh va fon rasmi, xavfsiz hudud foizda", () => {
    const { container } = show({ type: "title", title: "Hujayra", subtitle: "Biologiya, 7-sinf" });
    expect(screen.getByTestId("slide-title").textContent).toContain("Hujayra");
    expect(screen.getByText("Biologiya, 7-sinf")).toBeTruthy();
    expect(container.innerHTML).toContain("https://cdn.test/bg.webp");
    const area = screen.getByTestId("slide-area");
    expect(area.style.left).toBe("7%");
    expect(area.style.bottom).toBe("9%");
  });

  it("plan va summary: standart sarlavha va raqamlar", () => {
    show({ type: "plan", items: ["Kirish", "Asosiy qism"] });
    expect(screen.getByTestId("slide-heading").textContent).toContain("Dars rejasi");
    expect(screen.getByText("2")).toBeTruthy();
    cleanup();
    show({ type: "summary", items: ["Xulosa bandi"] });
    expect(screen.getByTestId("slide-heading").textContent).toContain("Xulosa");
  });

  it("cards_4 va timeline: har element kartada", () => {
    show({
      type: "cards_4",
      title: "Organoidlar",
      items: [
        { title: "Yadro", text: "Boshqaradi" },
        { title: "Ribosoma", text: "Oqsil" },
      ],
    });
    expect(screen.getAllByTestId("slide-card")).toHaveLength(2);
    cleanup();
    show({
      type: "timeline",
      title: "Sanalar",
      events: [
        { date: "1665", title: "Guk", text: "Hujayra" },
        { date: "1839", text: "Nazariya" },
      ],
    });
    expect(screen.getByText("1665")).toBeTruthy();
    expect(screen.getAllByTestId("slide-card")).toHaveLength(2);
  });

  it.each([
    [
      { type: "cards_2x2", title: "Asboblar", items: [{ title: "Kompas", text: "Shimol" }] },
      ["Kompas", "Shimol"],
    ],
    [
      { type: "cards_3", title: "Natijalar", items: [{ title: "Fan", text: "Xarita" }] },
      ["Fan", "Xarita"],
    ],
    [
      { type: "facts", title: "Raqamlar", stats: [{ value: "1492", label: "Amerika" }] },
      ["1492", "Amerika"],
    ],
    [
      { type: "did_you_know", text: "Fakt", source: "Kundalik" },
      ["Bilasizmi?", "Fakt", "Manba: Kundalik"],
    ],
    [{ type: "points", title: "Safar", items: ["Uchta kema"] }, ["Safar", "Uchta kema"]],
    [{ type: "key_takeaway", text: "Asosiy jumla" }, ["Asosiy fikr", "Asosiy jumla"]],
    [
      {
        type: "vocabulary",
        words: [{ word: "coast", translation: "qirg'oq", example: "By the coast" }],
      },
      ["Yangi so'zlar", "coast", "qirg'oq", "By the coast"],
    ],
    [
      { type: "discussion", question: "Foydami?", prompts: ["Kim yutdi?"] },
      ["Muhokama", "Foydami?", "Kim yutdi?"],
    ],
    [
      {
        type: "comparison_2",
        title: "T",
        left: { title: "Kolumb", items: ["1492"] },
        right: { title: "Magellan", items: ["1519"] },
      },
      ["Kolumb", "1492", "Magellan", "1519"],
    ],
    [
      {
        type: "comparison_3",
        title: "T",
        columns: [
          { title: "A", items: ["a1"] },
          { title: "B", items: ["b1"] },
          { title: "C", items: ["c1"] },
        ],
      },
      ["a1", "b1", "c1"],
    ],
    [
      { type: "pros_cons", title: "T", pros: ["Savdo"], cons: ["Kasallik"] },
      ["Afzalliklari", "Savdo", "Kamchiliklari", "Kasallik", "+", "−"],
    ],
    [
      {
        type: "before_after",
        title: "T",
        before: { items: ["Uch materik"] },
        after: { title: "XVI asr", items: ["Amerika"] },
      },
      ["Avval", "Uch materik", "XVI asr", "Amerika"],
    ],
    [
      {
        type: "cause_effect",
        title: "T",
        causes: ["Yopildi"],
        event: "Qidiruv",
        effects: ["Kashf"],
      },
      ["Sabablar", "Yopildi", "Qidiruv", "Oqibatlar", "Kashf"],
    ],
    [
      {
        type: "vertical_timeline",
        title: "T",
        events: [
          { date: "1519", title: "Jo'nash", text: "Suzdi" },
          { date: "1521", text: "Halok" },
        ],
      },
      ["1519", "Jo'nash: Suzdi", "1521", "Halok"],
    ],
    [
      {
        type: "process_steps",
        title: "T",
        steps: [
          { title: "Homiy", text: "Mablag'" },
          { title: "Kema", text: "Qurildi" },
        ],
      },
      ["Homiy", "Mablag'", "Kema"],
    ],
    [
      {
        type: "cycle",
        title: "T",
        center: "Suv",
        steps: [
          { title: "Bug'", text: "Isiydi" },
          { title: "Bulut", text: "Sovuydi" },
          { title: "Yomg'ir", text: "Yog'adi" },
        ],
      },
      ["Bug': Isiydi", "Bulut: Sovuydi", "Yomg'ir: Yog'adi"],
    ],
    [
      {
        type: "pyramid",
        title: "T",
        levels: [{ title: "Qirol", text: "Hukmdor" }, { title: "Dehqon" }],
      },
      ["Qirol", "Hukmdor", "Dehqon"],
    ],
    [
      { type: "subtitle_description", title: "T", subtitle: "XV asr", description: "Izoh" },
      ["XV asr", "Izoh"],
    ],
    [{ type: "definition", term: "Merkantilizm", text: "Siyosat" }, ["Merkantilizm", "Siyosat"]],
    [
      { type: "quote", text: "Dengiz", author: "Genrix", source: "XV asr" },
      ["Dengiz", "— Genrix", "XV asr"],
    ],
    [
      {
        type: "solution_steps",
        title: "T",
        problem: "Yeching",
        steps: [{ text: "Qadam" }],
        answer: "x = 3",
      },
      ["Yeching", "Qadam", "Javob: x = 3"],
    ],
    [
      { type: "task", text: "Belgilang", items: ["Qizil"], hint: "Xarita" },
      ["Mustaqil topshiriq", "Belgilang", "Qizil", "Maslahat: Xarita"],
    ],
    [
      { type: "code", title: "T", language: "Python", code: "print(1)\n  x = 2", text: "Izoh" },
      ["Python", "print(1)\n  x = 2", "Izoh"],
    ],
    [
      { type: "quiz", questions: ["Kim ochgan?", "Qachon?"] },
      ["Savollar", "Kim ochgan?", "Qachon?"],
    ],
    [
      { type: "quiz", question: "Eski savol?", options: ["A", "B", "C", "D"], answer: 1 },
      ["Savollar", "Eski savol?"],
    ],
    [
      { type: "true_false", title: "Tekshiring", statements: ["Yer yumaloq."] },
      ["Tekshiring", "Yer yumaloq."],
    ],
    [
      { type: "true_false", statements: [{ text: "Eski tasdiq.", answer: true }] },
      ["To'g'ri yoki noto'g'ri?", "Eski tasdiq."],
    ],
    [
      { type: "fill_blanks", sentences: [{ text: "Amerikani ___ yilda.", answer: "1492" }] },
      ["Bo'sh joyni to'ldiring", "Amerikani ________ yilda."],
    ],
    [
      {
        type: "statistics",
        title: "T",
        stats: [{ value: "270", label: "dengizchi", text: "Boshida" }],
      },
      ["270", "dengizchi", "Boshida"],
    ],
    [
      {
        type: "bar_chart",
        title: "T",
        unit: "oy",
        categories: ["Diash", "Kolumb"],
        series: [{ name: "A", values: [16, 7.5] }],
      },
      ["oy", "Diash", "Kolumb", "16", "7.5"],
    ],
    [
      {
        type: "line_chart",
        title: "T",
        categories: ["1520", "1540"],
        series: [
          { name: "Kumush", values: [2, 18] },
          { name: "Oltin", values: [1, 3] },
        ],
      },
      ["Kumush", "Oltin", "1520", "18"],
    ],
    [
      {
        type: "pie_chart",
        title: "T",
        items: [
          { label: "Ispaniya", value: 3 },
          { label: "Angliya", value: 1 },
        ],
      },
      ["Ispaniya", "75%", "Angliya", "25%"],
    ],
    [
      {
        type: "image_text",
        title: "T",
        text: "Karavella",
        image: { description: "Kema", asset_id: null },
      },
      ["Karavella"],
    ],
    [
      {
        type: "full_image",
        image: { description: "Qirg'oq rasmi", asset_id: null },
        title: "1492",
        caption: "Bagama",
      },
      ["Qirg'oq rasmi", "1492", "Bagama"],
    ],
    [
      {
        type: "image_gallery",
        title: "T",
        images: [
          { image: { description: "Xarita" }, caption: "Ptolemey" },
          { image: { description: "Xarita 2" } },
        ],
      },
      ["Xarita", "Ptolemey", "Xarita 2"],
    ],
    [
      {
        type: "person_profile",
        name: "Vasko da Gama",
        years: "1469–1524",
        facts: ["Kalikutga yetdi"],
      },
      ["Vasko da Gama", "1469–1524", "Kalikutga yetdi"],
    ],
    [
      {
        type: "labeled_diagram",
        title: "T",
        image: { description: "Chizma" },
        labels: [
          { x: 30, y: 25, text: "Yelkan" },
          { x: 80, y: 60, text: "Rul" },
        ],
      },
      ["Chizma", "Yelkan", "Rul"],
    ],
  ])("%o — chiziladi", (slide, texts) => {
    const { container } = show(slide as AnySlide);
    for (const text of texts) expect(container.textContent).toContain(text);
    expect(container.textContent).not.toContain("hali yo'q");
  });

  it("formula KaTeX bilan chiziladi", () => {
    const { container } = show({
      type: "formula",
      title: "T",
      formula: "x^2",
      symbols: [{ symbol: "x", meaning: "son" }],
    } as AnySlide);
    expect(container.querySelector("[data-testid='slide-formula'] .katex")).toBeTruthy();
    expect(container.textContent).toContain("— son");
  });

  it("rasm: JSON'dagi url yoki asset_id → imageUrl; yo'q bo'lsa tavsifli joy", () => {
    const slide = {
      type: "image_gallery",
      title: "T",
      images: [
        { image: { description: "A", asset_id: "images/a-1.png" } },
        { image: { description: "B", url: "https://cdn/b.webp" } },
        { image: { description: "C", asset_id: "images/c-1.png" } },
      ],
    } as AnySlide;
    const { container } = show(slide, (id) =>
      id === "images/a-1.png" ? `https://cdn/${id}` : null,
    );
    const sources = [...container.querySelectorAll("img")].map((img) => img.getAttribute("src"));
    expect(sources).toEqual(["https://cdn/images/a-1.png", "https://cdn/b.webp"]);
    expect(container.querySelectorAll("[data-testid='slide-image-placeholder']")).toHaveLength(1);
  });

  it("image_text: rasm yo'q — rasm joyi ham yo'q, matn butun enda", () => {
    const { container } = show({
      type: "image_text",
      title: "T",
      text: "Matn",
      image: { description: "Kema", asset_id: null },
    } as AnySlide);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-testid='slide-image-placeholder']")).toBeNull();
  });

  it("hali yo'q type — belgi, yiqilmaydi", () => {
    show({ type: "table", title: "?" });
    expect(screen.getByText("«table» turi HTML renderer'da hali yo'q")).toBeTruthy();
  });
});

describe("largestFit", () => {
  it("eng katta sig'adigan o'lcham yoki null", () => {
    expect(largestFit((px) => px <= 100, 24, 72)).toBe(72);
    expect(largestFit((px) => px <= 40, 24, 72)).toBe(40);
    expect(largestFit(() => false, 24, 72)).toBeNull();
  });
});

describe("SlideRenderer — tur foni", () => {
  const slide: AnySlide = { type: "definition", term: "Atom", text: "Zarra" };

  function showBackground(backgrounds: SlideBackgrounds | null) {
    return render(
      <NextIntlClientProvider locale="uz" messages={uz}>
        <SlideRenderer slide={slide} theme={theme} backgrounds={backgrounds} />
      </NextIntlClientProvider>,
    );
  }
  const root = (container: HTMLElement) =>
    container.querySelector<HTMLElement>("[data-background]")!;

  it("fon sozlamasi yo'q — avvalgidek shablon foni", () => {
    const { container } = showBackground(null);
    expect(root(container).dataset.background).toBe("template");
    expect(root(container).style.backgroundImage).toContain("https://cdn.test/bg.webp");
    expect(container.querySelector('[data-testid="slide-overlay"]')).toBeNull();
    // boshqa tur fonlari bu turga tegmaydi
    const other = showBackground({ plan: { mode: "color", color: "#000000" } });
    expect(root(other.container).dataset.background).toBe("template");
  });

  it("rang fon shablon rasmini almashtiradi", () => {
    const { container } = showBackground({ definition: { mode: "color", color: "#101820" } });
    expect(root(container).dataset.background).toBe("custom");
    expect(root(container).style.backgroundColor).toBe("rgb(16, 24, 32)");
    expect(root(container).style.backgroundImage).toBe("");
  });

  it("gradient va rasm CSS beradi", () => {
    const gradient = showBackground({
      definition: { mode: "gradient", from: "#000000", to: "#FFFFFF", angle: 90 },
    });
    expect(root(gradient.container).style.backgroundImage).toContain("linear-gradient(90deg");
    cleanup();
    const image = showBackground({
      definition: {
        mode: "image",
        path: "images/a.webp",
        url: "https://cdn.test/a.webp",
        fit: "contain",
        surface: "#222222",
      },
    });
    expect(root(image.container).style.backgroundImage).toContain("https://cdn.test/a.webp");
    expect(root(image.container).style.backgroundSize).toBe("contain");
  });

  it("qoraytirish qatlami fon ustida, rangi va zichligi bilan", () => {
    const { container } = showBackground({
      definition: {
        mode: "color",
        color: "#FFFFFF",
        overlay: { color: "#000000", opacity: 0.4 },
      },
    });
    const overlay = container.querySelector<HTMLElement>('[data-testid="slide-overlay"]')!;
    expect(overlay.style.opacity).toBe("0.4");
    expect(overlay.style.backgroundColor).toBe("rgb(0, 0, 0)");
  });

  it("to'q fonda matn rangi o'qiladigan rangga almashadi (kontrast ≥ 4.5)", () => {
    const light = showBackground(null);
    const lightColor = root(light.container).style.color;
    cleanup();
    const dark = showBackground({ definition: { mode: "color", color: "#101820" } });
    const darkColor = root(dark.container).style.color;
    expect(darkColor).not.toBe(lightColor);
    expect(darkColor).toBe("rgb(255, 255, 255)");
  });

  it("shablonning qo'shimcha foni (slide_4) tanlansa, shu rasm va shu fonning yorqinligi", () => {
    const { container } = showBackground({ definition: { mode: "template", ref: "slide_4" } });
    expect(root(container).dataset.background).toBe("custom");
    expect(root(container).style.backgroundImage).toContain("https://cdn.test/s4.webp");
    expect(root(container).style.color).toBe("rgb(255, 255, 255)"); // to'q fon — oq matn
  });

  it("shablonda yo'q fon (slide_9) — shablonning odatiy foni qoladi", () => {
    const { container } = showBackground({ definition: { mode: "template", ref: "slide_9" } });
    expect(root(container).dataset.background).toBe("template");
  });

  it("manzili yo'q rasm — shablon foni qoladi", () => {
    const { container } = showBackground({
      definition: { mode: "image", path: "images/a.webp", fit: "cover", surface: "#222222" },
    });
    expect(root(container).dataset.background).toBe("template");
  });
});
