/** Testlar uchun namunaviy prezentatsiya: 15 slayd turining har biri bittadan. */

import type { PresentationAdmin } from "@/lib/presentations/editor";
import type { Presentation, Slide } from "@/lib/presentations/types";

export const MOCK_DECK_SLIDES: Slide[] = [
  {
    id: "kirish",
    type: "title",
    kicker: "9-sinf · Algebra",
    title: "Kvadrat tenglama",
    intro: "Belgilarni taniymiz va parabolani jonli ko'ramiz.",
    goals: ["Koeffitsiyentlarni aniqlash", "Diskriminantni topish"],
  },
  {
    id: "tarif",
    type: "bullets",
    heading: "Kvadrat tenglama nima?",
    items: ["Umumiy ko'rinishi: $ax^2 + bx + c = 0$.", "**a** — bosh koeffitsiyent."],
  },
  {
    id: "belgilar",
    type: "glossary",
    heading: "Belgilar",
    items: [
      {
        symbol: "x²",
        name: "Kvadrat",
        rule: "$x^2 = x \\cdot x$.",
        demo: {
          label: "x",
          min: 1,
          max: 9,
          step: 1,
          value: 3,
          expr: "n^2",
          template: "x = {n} → x² = {result}",
        },
      },
      { symbol: "±", name: "Plyus-minus", rule: "Ikki qiymat birga yoziladi." },
    ],
  },
  {
    id: "qadamlar",
    type: "steps",
    heading: "Yechamiz",
    steps: [
      { title: "Koeffitsiyentlar", body: "$a = 1$, $b = -5$, $c = 6$.", final: false },
      { title: "Javob", body: "$x_1 = 2$, $x_2 = 3$.", final: true },
    ],
  },
  {
    id: "rasm",
    type: "image",
    heading: "Parabola",
    image_url: "/presentations/seed/globus.svg",
    alt: "Rasm",
    caption: "Izoh",
  },
  {
    id: "taqqos",
    type: "compare",
    heading: "To'liq va chala",
    left_title: "To'liq",
    right_title: "Chala",
    rows: [
      { label: "Misol", left: "$x^2 - 5x + 6 = 0$", right: "$x^2 - 9 = 0$" },
      { label: null, left: "Diskriminant", right: "Ildiz chiqarish" },
    ],
  },
  {
    id: "parabola",
    type: "graph",
    heading: "Parabola",
    caption: "Slayderlarni suring.",
    params: [
      { key: "a", label: "a", unit: "", min: -3, max: 3, step: 0.5, value: 1 },
      { key: "c", label: "c", unit: "", min: -6, max: 6, step: 1, value: -4 },
    ],
    expr: "a x^2 + c",
    x_range: [-6, 6],
    y_range: [-8, 10],
    show_roots: true,
    show_vertex: true,
  },
  {
    id: "diskriminant",
    type: "formulaLab",
    heading: "Diskriminant",
    formula_latex: "D = b^2 - 4ac",
    inputs: [
      { key: "a", label: "a", unit: "", min: -3, max: 3, step: 1, value: 1 },
      { key: "b", label: "b", unit: "", min: -6, max: 6, step: 1, value: -2 },
      { key: "c", label: "c", unit: "", min: -6, max: 6, step: 1, value: -3 },
    ],
    expr: "b^2 - 4*a*c",
    result: { label: "D", unit: "", decimals: 2 },
  },
  {
    id: "globus",
    type: "hotspots",
    heading: "Yer shari",
    image_url: "/presentations/seed/globus.svg",
    alt: "Globus",
    regions: [
      {
        id: "ekvator",
        label: "Ekvator",
        text: "0° parallel.",
        area: { shape: "rect", x: 7, y: 47, w: 86, h: 6 },
      },
      {
        id: "qutb",
        label: "Shimoliy qutb",
        text: "90° shimoliy.",
        area: { shape: "circle", cx: 50, cy: 8, r: 5 },
      },
    ],
  },
  {
    id: "tarix",
    type: "timeline",
    heading: "Tarix",
    events: [
      { year: "IX asr", title: "Al-Xorazmiy", text: "Algebra kitobi." },
      { year: "1545", title: "Kardano", text: "Kubik tenglama." },
      { year: "1637", title: "Dekart", text: "Koordinatalar." },
    ],
  },
  {
    id: "kartalar",
    type: "flipcards",
    heading: "Eslab qoling",
    cards: [
      { front: "D > 0", back: "Ikki ildiz" },
      { front: "D = 0", back: "Bitta ildiz" },
    ],
  },
  {
    id: "juftlar",
    type: "match",
    heading: "Juftlang",
    pairs: [
      { term: "a", definition: "Bosh koeffitsiyent" },
      { term: "b", definition: "Ikkinchi koeffitsiyent" },
      { term: "c", definition: "Ozod had" },
    ],
  },
  {
    id: "test",
    type: "quiz",
    heading: "Tekshiramiz",
    questions: [
      {
        question: "$D = 0$ bo'lsa?",
        options: ["Ikki", "Bitta"],
        answer: 1,
        explanation: "Bitta ildiz.",
      },
      {
        question: "$a$ nima?",
        options: ["Bosh", "Ozod"],
        answer: 0,
        explanation: "Bosh koeffitsiyent.",
      },
      { question: "$x^2 = 9$?", options: ["±3", "3"], answer: 0, explanation: "Ikki ildiz." },
    ],
  },
  {
    id: "xulosa",
    type: "recap",
    heading: "Xulosa",
    cards: [
      { big: "$D$", title: "Diskriminant", text: "Ildizlar soni." },
      { big: "2", title: "Ildiz", text: "D > 0." },
      { big: "0", title: "Ildiz", text: "D < 0." },
    ],
  },
  {
    id: "xayr",
    type: "goodbye",
    summary: ["Bir", "Ikki", "Uch"],
    practice_link: "/games",
    next_topic_link: null,
    farewell: "Rahmat!",
  },
];

export const MOCK_DECK: Presentation = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "kvadrat-tenglama",
  title: "Kvadrat tenglama",
  chapter_id: "22222222-2222-4222-8222-222222222222",
  chapter_title: "Kvadrat tenglama",
  book: {
    id: "33333333-3333-4333-8333-333333333333",
    slug: "algebra-9",
    grade: 9,
    title: { uz: "Algebra" },
  },
  subject: "math",
  theme: "math",
  grade: 9,
  source: "template",
  status: "published",
  slides: MOCK_DECK_SLIDES,
  slide_count: MOCK_DECK_SLIDES.length,
  pages: [],
  html_url: null,
  cover_url: null,
  published_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

/** Admin javobi (`GET admin/presentations/{id}/`) — muharrir testlari uchun qoralama. */
export const mockAdminDeck = (over: Partial<PresentationAdmin> = {}): PresentationAdmin => ({
  ...MOCK_DECK,
  status: "draft",
  published_at: null,
  theme_override: "",
  pdf_url: null,
  custom_cover: false,
  conversion_status: "none",
  conversion_progress: 0,
  conversion_error: "",
  html_size: 0,
  pdf_size: 0,
  created_at: "2026-12-01T09:00:00Z",
  ...over,
});
