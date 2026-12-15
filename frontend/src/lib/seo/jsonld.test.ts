import { describe, expect, it } from "vitest";
import type { PdfBook, PdfBookDetail } from "@/lib/pdf-books/api";
import { absoluteUrl, bookItemList, bookJsonLd, breadcrumbList, serializeJsonLd } from "./jsonld";

const SITE = "https://maktab365.uz/";
const item = (over: Partial<PdfBook> = {}): PdfBook => ({
  id: "b1",
  slug: "9-sinf-algebra",
  title: { uz: "Algebra", ru: "Алгебра" },
  grade: 9,
  subject: "algebra",
  subject_title: { uz: "Algebra" },
  subject_group: "exact",
  page_count: 240,
  size_bytes: 1000,
  cover: null,
  cover_small: null,
  language: "uz",
  kind: "book",
  published_year: null,
  has_map: false,
  unverified: false,
  published_at: "2026-10-22T00:00:00Z",
  ...over,
});
const detail = (over: Partial<PdfBookDetail> = {}): PdfBookDetail => ({
  ...item(),
  description: "",
  cover_large: null,
  has_text_layer: true,
  chapters: [],
  page_images: null,
  ...over,
});

describe("jsonld", () => {
  it("absoluteUrl tilni qo'shadi", () => {
    expect(absoluteUrl(SITE, "uz", "/textbooks/9")).toBe("https://maktab365.uz/uz/textbooks/9");
    expect(absoluteUrl(SITE, "ru", "/")).toBe("https://maktab365.uz/ru");
  });

  it("BreadcrumbList pozitsiyalari 1 dan", () => {
    const data = breadcrumbList(SITE, "uz", [
      { name: "Bosh sahifa", path: "/" },
      { name: "Darsliklar", path: "/textbooks" },
    ]);
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement.map((x) => x.position)).toEqual([1, 2]);
    expect(data.itemListElement[1].item).toBe("https://maktab365.uz/uz/textbooks");
  });

  it("ItemList kitoblarni tilga mos nom va to'liq URL bilan beradi", () => {
    const data = bookItemList(SITE, "ru", "Учебники", [item()]);
    expect(data.numberOfItems).toBe(1);
    expect(data.itemListElement[0]).toMatchObject({
      name: "Алгебра",
      url: "https://maktab365.uz/ru/textbooks/9/9-sinf-algebra",
    });
  });

  it("Book: faqat haqiqiy maydonlar; bo'sh tavsif va rasm yozilmaydi", () => {
    const bare = bookJsonLd(SITE, "uz", detail(), "Algebra");
    expect(bare).toMatchObject({
      "@type": "Book",
      name: "Algebra",
      numberOfPages: 240,
      inLanguage: "uz",
      isAccessibleForFree: true,
    });
    expect("description" in bare).toBe(false);
    expect("image" in bare).toBe(false);

    const full = bookJsonLd(
      SITE,
      "uz",
      detail({ description: "Qo'llanma" }),
      "Algebra",
      "https://cdn/c.webp",
    );
    expect(full).toMatchObject({ description: "Qo'llanma", image: "https://cdn/c.webp" });
  });

  it("serializeJsonLd '<' belgisini qochiradi", () => {
    expect(serializeJsonLd({ a: "</script><b>" })).not.toContain("<");
  });
});

describe("jsonld: Organization, WebSite", () => {
  it("Organization va WebSite to'g'ri bog'langan, SearchAction yo'q", async () => {
    const { organizationJsonLd, websiteJsonLd } = await import("./jsonld");
    const org = organizationJsonLd(SITE, "darslik365", "Tavsif");
    expect(org["@type"]).toBe("Organization");
    expect(org.logo).toBe("https://maktab365.uz/icon-512.png");
    const site = websiteJsonLd(SITE, "uz", "darslik365");
    expect(site["@type"]).toBe("WebSite");
    expect(site.publisher["@id"]).toBe(org["@id"]);
    expect(site).not.toHaveProperty("potentialAction");
  });

  it("JSON-LD '<' belgisini qochiradi va to'g'ri JSON bo'lib qoladi", () => {
    const text = serializeJsonLd({ name: "</script><b>" });
    expect(text).not.toContain("<");
    expect(JSON.parse(text).name).toBe("</script><b>");
  });
});

describe("jsonld: o'yin mavzusi", () => {
  it("LearningResource: darslik mavzusi darslikka bog'lanadi, erkin mavzuda isPartOf/about yo'q", async () => {
    const { gameTopicJsonLd } = await import("./jsonld");
    const topic = {
      id: "t1",
      slug: "kasrlar-000000000001",
      kind: "textbook" as const,
      title: "Kasrlar",
      subject: { slug: "matematika", title: { uz: "Matematika" } },
      grade: 5,
      textbook: { id: "b1", slug: "5-matematika", title: { uz: "Matematika 5" } },
      question_count: 12,
      chapter_level: 0,
      parent_chapter: null,
    };
    const full = gameTopicJsonLd(SITE, "uz", topic, {
      description: "Tavsif",
      subject: "Matematika",
      textbookPath: "/darsliklar/5/5-matematika",
    });
    expect(full).toMatchObject({
      "@type": "LearningResource",
      name: "Kasrlar",
      url: "https://maktab365.uz/uz/games/kasrlar-000000000001",
      educationalLevel: "5",
      isAccessibleForFree: true,
      about: { name: "Matematika" },
      isPartOf: { "@type": "Book", url: "https://maktab365.uz/uz/darsliklar/5/5-matematika" },
      publisher: { "@id": "https://maktab365.uz/#organization" },
    });
    const free = gameTopicJsonLd(
      SITE,
      "uz",
      { ...topic, kind: "free", subject: null, textbook: null },
      {
        description: "Tavsif",
        subject: null,
        textbookPath: null,
      },
    );
    expect("isPartOf" in free || "about" in free).toBe(false);
  });
});
