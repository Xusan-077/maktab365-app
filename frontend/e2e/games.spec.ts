import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * `/games` → kirish modali → o'yin ekrani (mehmon). O'yin API'si brauzer darajasida mock qilinadi
 * (BFF `/api/backend/api/v1/games/*`): o'yinga tayyor mavzu (≥ 8 savol) bazada bo'lishi shart emas.
 */

const SLUG = "kasrlar-3f2a9c1d0b4e";
const topic = {
  id: "3f2a9c1d-0b4e-4c1a-9b7e-000000000001",
  slug: SLUG,
  title: "Kasrlarni qo'shish",
  subject: { slug: "matematika", title: { uz: "Matematika" } },
  grade: 5,
  textbook: {
    id: "7b1c0000-0000-4000-8000-000000000001",
    slug: "5-matematika",
    title: { uz: "Matematika 5" },
  },
  question_count: 13,
  chapter_level: 1,
  parent_chapter: null,
};
const second = {
  ...topic,
  id: "8a8a8a8a-1111-4c1a-9b7e-000000000002",
  slug: "ulush-8a8a8a8a1111",
  title: "Ulush va foiz",
  question_count: 24,
};
const question = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  text: { uz: `${n} + ${n} nechaga teng?` },
  image: null,
  difficulty: "easy",
  options: [0, 1, 2, 3].map((i) => ({
    id: `00000000-0000-4000-9000-0000000000${n}${i}`,
    text: { uz: String(n * 2 + i - 1) },
  })),
  answer_token: `token-${n}`,
});

async function mockGamesApi(page: Page) {
  const topicQueries: URLSearchParams[] = [];
  await page.route("**/api/backend/api/v1/games/topics?**", (route: Route) => {
    const query = new URL(route.request().url()).searchParams;
    topicQueries.push(query);
    const results = [topic, second].filter(
      (item) => !query.get("q") || item.title.toLowerCase().includes(query.get("q")!.toLowerCase()),
    );
    return route.fulfill({ json: { count: results.length, next: null, previous: null, results } });
  });
  await page.route("**/api/backend/api/v1/games/topics/facets**", (route) =>
    route.fulfill({
      json: {
        total: 2,
        grades: [{ grade: 5, count: 2 }],
        subjects: [{ slug: "matematika", title: { uz: "Matematika" }, count: 2 }],
      },
    }),
  );
  await page.route(`**/api/backend/api/v1/games/topics/${SLUG}/questions?**`, (route) => {
    const count = Number(new URL(route.request().url()).searchParams.get("count"));
    return route.fulfill({
      json: {
        topic,
        questions: Array.from({ length: Math.min(count, 8) }, (_, i) => question(i + 1)),
      },
    });
  });
  await page.route("**/api/backend/api/v1/games/check", (route) => {
    const body = route.request().postDataJSON() as { option_id: string };
    // Har savolda B (2-variant) to'g'ri.
    const correctId = body.option_id.replace(/\d$/, "1");
    return route.fulfill({
      json: { correct: body.option_id === correctId, correct_option_id: correctId },
    });
  });
  return topicQueries;
}

test.describe("Interaktiv o'yinlar", () => {
  test("qidiruv va filtrlar URL bilan sinxron", async ({ page }) => {
    const queries = await mockGamesApi(page);
    await page.goto("/uz/games");
    await expect(
      page.getByRole("heading", { level: 1, name: "Interaktiv o'yinlar" }),
    ).toBeVisible();
    await expect(page.getByTestId("game-topics").getByTestId("game-topic-open")).toHaveCount(2);

    await page.getByLabel("Mavzu qidirish").fill("ulush");
    await expect(page).toHaveURL(/\/uz\/games\?q=ulush$/);
    await expect(page.getByTestId("game-topics").getByTestId("game-topic-open")).toHaveCount(1);
    expect(queries.at(-1)?.get("q")).toBe("ulush");

    // Filtr paneli: sinf raqamlari (soni bilan), fan qatorlari.
    await page
      .getByTestId("games-grades")
      .getByRole("button", { name: /^5-sinf/ })
      .click();
    await expect(page).toHaveURL(/q=ulush&grade=5/);

    await page.getByLabel("Qidiruvni tozalash").click();
    await expect(page).toHaveURL(/\/uz\/games\?grade=5$/);

    await page
      .getByTestId("games-subjects")
      .getByRole("button", { name: /Matematika/ })
      .click();
    await expect(page).toHaveURL(/grade=5&subject=matematika/);
    await expect(page.getByRole("heading", { name: "Matematika, 5-sinf" })).toBeVisible();
  });

  test("modal: o'yin tanlash, sozlash va o'yinni boshlash", async ({ page }) => {
    await mockGamesApi(page);
    await page.goto("/uz/games");
    await page.getByRole("link", { name: `«${topic.title}» — o'yinni tanlash` }).click();

    const modal = page.getByTestId("game-modal");
    await expect(modal.getByRole("heading", { name: "Qaysi o'yinni o'ynaymiz?" })).toBeVisible();
    await expect(modal.getByTestId("game-modal-step")).toHaveText("1-qadam / 2");
    // Kartada o'yin tugmalari yo'q: o'yin modalda tanlanadi (standart — birinchisi).
    await expect(modal.getByTestId("game-option-sirli-quti")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Arqon tortish — faqat 2 jamoa.
    await modal.getByTestId("game-option-arqon-tortish").click();
    await modal.getByTestId("game-continue").click();
    await expect(modal.getByTestId("game-modal-step")).toHaveText("2-qadam / 2");
    await expect(modal.getByTestId("teams-1")).toBeDisabled();
    await expect(modal.getByTestId("teams-3")).toBeDisabled();
    await expect(modal.getByTestId("rope-only-two")).toBeVisible();
    // Mavzuda 13 savol: 16 va 24 o'chiq.
    await expect(modal.getByTestId("questions-16")).toBeDisabled();
    await expect(modal.getByTestId("questions-12")).toHaveAttribute("aria-pressed", "true");

    // Orqaga → boshqa o'yin; Esc yopadi.
    await modal.getByTestId("game-modal-back").click();
    await expect(modal.getByTestId("game-modal-step")).toHaveText("1-qadam / 2");
    await page.keyboard.press("Escape");
    await expect(modal.getByTestId("game-pick")).toHaveCount(0);

    await page.getByRole("link", { name: `«${topic.title}» — o'yinni tanlash` }).click();
    await modal.getByTestId("game-option-sirli-quti").click();
    await modal.getByTestId("game-continue").click();
    await modal.getByTestId("teams-2").click();
    await modal.getByTestId("questions-8").click();
    await expect(modal.getByTestId("game-summary")).toHaveText(
      "2 jamoa · 8 ta quti: 6 ta savol va 2 ta bonus/jarima",
    );
    await modal.getByTestId("game-start").click();
    await expect(page).toHaveURL(new RegExp(`/uz/games/${SLUG}/sirli-quti$`));
    await waitCountdown(page);
    // Tanlangan 8 — qutilar jami: 6 savolli + 2 maxsus (bonus/jarima).
    await expect(page.getByTestId("box-board").getByRole("button")).toHaveCount(8);
  });

  test("Sirli quti: savolli va maxsus qutilar, qiyinlik bo'yicha ball, hisoblagich va natija", async ({
    page,
  }) => {
    await mockGamesApi(page);
    await startGame(page, "sirli-quti");
    const board = page.getByTestId("box-board");
    const TOTAL = 8;
    await expect(board.getByRole("button")).toHaveCount(TOTAL);
    await expect(page.getByTestId("game-turn")).toHaveText("Navbat: Ko'k jamoa");
    await expect(page.getByTestId("box-counter")).toHaveText(`Ochilgan: 0/${TOTAL}`);

    let questions = 0;
    let powers = 0;
    for (let n = 1; n <= TOTAL; n++) {
      const tile = page.getByTestId(`box-${n}`);
      await expect(tile).toBeEnabled();
      await tile.click();
      const dialog = page.getByTestId("box-question");
      const power = page.getByTestId("box-power");
      await expect(dialog.or(power)).toBeVisible();

      if (await power.isVisible()) {
        // Maxsus quti: karta (bonus/jarima) — yopib bo'lmaydi, jamoa/ball tanlanib qo'llanadi.
        powers += 1;
        await expect(power.getByTestId("box-close")).toHaveCount(0);
        await expect(power.getByTestId("box-power-title")).not.toBeEmpty();
        const amount = power.locator('[data-testid^="power-amount-"]:enabled').first();
        if (await amount.isVisible()) await amount.click();
        await power.getByTestId("box-power-apply").click();
        await expect(power).toHaveCount(0);
        await expect(tile).toHaveAttribute("data-result", "power");
      } else {
        questions += 1;
        await expect(dialog.getByRole("heading", { level: 1 })).toContainText("nechaga teng?");
        await expect(dialog.getByTestId("box-points")).toHaveText("10 ball");
        // Esc javobsiz yopadi: quti sarflanmaydi.
        if (questions === 1) {
          await page.keyboard.press("Escape");
          await expect(dialog).toHaveCount(0);
          await expect(tile).not.toHaveAttribute("data-result");
          await tile.click();
        }
        // Klaviatura: "2" → B (mock'da har savolda to'g'ri), oson savol — 10 ball.
        await page.keyboard.press("2");
        await expect(dialog.getByTestId("game-outcome")).toHaveText("To'g'ri! +10 ball");
        await dialog.getByTestId("game-next").click();
        await expect(dialog).toHaveCount(0);
        await expect(tile).toHaveAttribute("data-result", "correct");
      }
      await expect(page.getByTestId("box-counter")).toHaveText(`Ochilgan: ${n}/${TOTAL}`);
      if (n === 1) {
        // Navbat keyingi jamoaga o'tdi; sahifa yangilansa ochilgan qutilar tiklanadi.
        await expect(page.getByTestId("game-turn")).toHaveText("Navbat: Qizil jamoa");
        const result = await tile.getAttribute("data-result");
        await page.reload();
        await expect(page.getByTestId("box-1")).toHaveAttribute("data-result", result ?? "");
      }
    }
    expect(questions).toBe(6);
    expect(powers).toBe(2);

    await page.getByTestId("box-end").getByTestId("game-see-result").click();
    await expect(page).toHaveURL(new RegExp(`/uz/games/${SLUG}/natija$`));
    await expect(page.getByTestId("game-ranking").getByRole("listitem")).toHaveCount(2);
    await expect(page.getByTestId("game-headline")).toBeVisible();
  });

  test("Omad charhi: sektor = savol, o'ynalgani charxdan tushadi, bonussiz", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // 0.01 → har safar qolgan sektorlarning birinchisi: 1, 2, 3, …
    await page.addInitScript(() => {
      Math.random = () => 0.01;
    });
    await mockGamesApi(page);
    await startGame(page, "omad-charhi");
    await expect(page.getByTestId("game-turn")).toHaveText("Navbat: Ko'k jamoa");
    // Charxda tanlangan 8 savolning hammasi bor.
    await expect(page.getByTestId("wheel")).toHaveAttribute("data-sectors", "8");
    await expect(page.getByTestId("wheel-sector-label")).toHaveCount(8);
    await expect(page.getByTestId("wheel-questions").getByRole("listitem")).toHaveCount(8);

    for (let round = 0; round < 8; round++) {
      await page.getByTestId("wheel-spin").click();
      // Charx to'xtagach savol Sirli qutidagi bilan bir xil oynada ochiladi; taymer yo'q.
      const panel = page.getByTestId("wheel-question");
      await expect(panel).toBeVisible();
      await expect(panel.getByTestId("wheel-number")).toHaveText(`Savol ${round + 1}`);
      await expect(panel.getByTestId("wheel-points")).toHaveText("10 ball");
      await expect(panel.getByTestId("question-timer")).toHaveCount(0);
      // Qizil jamoa 2-raundda xato javob beradi ("a").
      await page.keyboard.press(round === 1 ? "a" : "b");
      if (round !== 1) {
        await expect(panel.getByTestId("game-outcome")).toHaveText("To'g'ri! +10 ball");
      }
      await panel.getByTestId("game-next").click();
      if (round === 0) {
        await expect(page.getByTestId("game-turn")).toHaveText("Navbat: Qizil jamoa");
        await expect(page.getByTestId("wheel-progress")).toContainText("Topshiriq 2/8");
        await expect(page.getByTestId("wheel-played")).toHaveText("1/8 o'ynaldi");
        await expect(page.getByTestId("wheel-counter")).toHaveText("1/8 o'ynaldi");
        // O'ynalgan savol charxdan tushib ketdi: 7 sektor, birinchisi — 2-savol.
        await expect(page.getByTestId("wheel")).toHaveAttribute("data-sectors", "7");
        await expect(page.getByTestId("wheel-sector-label")).toHaveCount(7);
        await expect(page.getByTestId("wheel-sector-label").first()).toHaveText("2");
      }
    }
    await expect(page).toHaveURL(new RegExp(`/uz/games/${SLUG}/natija$`));
    // Ko'k: 4 × 10 = 40, Qizil: 3 × 10 = 30.
    await expect(page.getByTestId("game-headline")).toHaveText("Ko'k jamoa g'olib!");
    // Natijalar interaktiv: o'rinlar to'g'ri, jamoani bosganda batafsil natijasi.
    await expect(page.getByTestId("podium-team").filter({ hasText: "Ko'k jamoa" })).toHaveAttribute(
      "data-place",
      "1",
    );
    await expect(page.getByTestId("result-team-detail")).toContainText("Yetakchi");
    await page.getByTestId("podium-team").filter({ hasText: "Qizil jamoa" }).click();
    await expect(page.getByTestId("result-team-detail")).toContainText(
      "Yetakchidan 10 ball orqada",
    );
  });

  test("Arqon tortish: ikki panel, blok va g'olib modali", async ({ page }) => {
    await mockGamesApi(page);
    await startGame(page, "arqon-tortish");
    const left = page.getByTestId("rope-panel-0");
    const right = page.getByTestId("rope-panel-1");
    const art = page.getByTestId("rope-art");
    await expect(page.getByTestId("rope-timer")).toHaveText(/^(3:00|2:5\d)$/);
    await expect(left.getByTestId("rope-question-0")).toHaveText("1 + 1 nechaga teng?");
    await expect(right.getByTestId("rope-question-1")).toHaveText("2 + 2 nechaga teng?");

    // O'ng jamoa xato (7 → A): panel bloklanadi, keyin yangi savol.
    await page.keyboard.press("7");
    await expect(right).toHaveAttribute("data-blocked", "true");
    await expect(right).not.toHaveAttribute("data-blocked");
    await expect(right.getByTestId("rope-question-1")).toHaveText("4 + 4 nechaga teng?");
    await expect(art).toHaveAttribute("data-position", "0");

    // Chap jamoa 5 marta to'g'ri (1–4 klavishlari, "2" → B) — arqon chapga, g'alaba.
    for (let pull = 1; pull <= 5; pull++) {
      await expect(left.getByTestId("answer-option").nth(1)).toBeEnabled();
      await page.keyboard.press("2");
      await expect(art).toHaveAttribute("data-position", String(-pull));
    }
    const winner = page.getByTestId("rope-winner");
    await expect(winner.getByTestId("game-headline")).toHaveText("Ko'k jamoa g'olib!");
    await winner.getByTestId("rope-see-result").click();
    await expect(page).toHaveURL(new RegExp(`/uz/games/${SLUG}/natija$`));
    await expect(page.getByTestId("game-headline")).toHaveText("Ko'k jamoa g'olib!");
  });
});

test.describe("Ovoz va harakat", () => {
  test("ovoz tugmasi holatni eslab qoladi, kamaytirilgan harakatda konfetti yo'q", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockGamesApi(page);
    await startGame(page, "arqon-tortish");
    const sound = page.getByTestId("game-sound");
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => localStorage.getItem("d365-sound"))).toBe("off");
    await page.reload();
    await expect(page.getByTestId("game-sound")).toHaveAttribute("aria-pressed", "false");

    for (let pull = 1; pull <= 5; pull++) {
      await expect(
        page.getByTestId("rope-panel-0").getByTestId("answer-option").nth(1),
      ).toBeEnabled();
      await page.keyboard.press("2");
      await expect(page.getByTestId("rope-art")).toHaveAttribute("data-position", String(-pull));
    }
    await expect(page.getByTestId("rope-winner")).toBeVisible();
    await expect(page.getByTestId("confetti")).toBeHidden();
  });
});

async function startGame(page: Page, game: "sirli-quti" | "omad-charhi" | "arqon-tortish") {
  await page.goto("/uz/games");
  await page.getByRole("link", { name: `«${topic.title}» — o'yinni tanlash` }).click();
  const modal = page.getByTestId("game-modal");
  await modal.getByTestId(`game-option-${game}`).click();
  await modal.getByTestId("game-continue").click();
  await modal.getByTestId("questions-8").click();
  await modal.getByTestId("game-start").click();
  await expect(page).toHaveURL(new RegExp(`/uz/games/${SLUG}/${game}$`));
  await waitCountdown(page);
}

/** O'yin oldidan 3-2-1 sanog'i (oq ekran) ko'rinadi va ~2.7 s da yo'qoladi. */
async function waitCountdown(page: Page) {
  await expect(page.getByTestId("game-countdown")).toBeVisible();
  await expect(page.getByTestId("game-countdown")).toBeHidden({ timeout: 6_000 });
}
