import { expect, test, type Page } from "@playwright/test";
import { randomPassword } from "./credentials";
import { register as registerUser } from "./helpers";
import { manage } from "./manage";

/**
 * Admin: editor fan qo'shadi, nomini o'zgartiradi; admin bo'lmagan akkauntlar uchun /admin yo'q
 * (404). Editor roli backend'da beriladi (rolni faqat admin o'zgartiradi, UI orqali editor bo'lib
 * bo'lmaydi). Kitob (PDF) oqimi `pdf-books.spec.ts` da.
 */
const stamp = Date.now();
const password = randomPassword();
const editorEmail = `e2e-editor-${stamp}@example.com`;
const studentEmail = `e2e-nonstaff-${stamp}@example.com`;
const SUBJECT_SLUG = `e2e-fan-${stamp}`;
const SUBJECT_TITLE = `E2E fan ${stamp}`;
const RENAMED = `E2E fan (yangi nom) ${stamp}`;

async function signIn(page: Page, email: string) {
  await page.goto("/uz/kirish");
  const form = page.getByTestId("login-form");
  const step = page.getByTestId("email-step");
  // Gidratsiyadan oldingi bosish yo'qolishi mumkin — ikkinchi qadam chiqquncha takrorlanadi.
  await expect(async () => {
    if (await form.isVisible()) return;
    await step.getByLabel("Email").fill(email);
    await step.getByRole("button", { name: "Parol bilan kirish" }).click();
    await expect(form).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await form.getByLabel("Parol", { exact: true }).fill(password);
  await form.getByRole("button", { name: "Kirish" }).click();
  await expect(page).toHaveURL(/\/uz\/(kabinet|ustoz)$/);
}

function promoteToEditor(email: string) {
  manage([
    "shell",
    "-c",
    `from apps.accounts.models import User; User.objects.filter(email='${email}').update(role='editor')`,
  ]);
}

test("oddiy foydalanuvchi uchun /admin mavjud emas (404)", async ({ page }) => {
  await registerUser(page, studentEmail, password, "E2E Muharrir");
  await page.goto("/uz/admin");
  await expect(page.getByRole("heading", { name: "Sahifa topilmadi" })).toBeVisible();
  await page.goto("/uz/admin/fanlar");
  await expect(page.getByRole("heading", { name: "Sahifa topilmadi" })).toBeVisible();
  const api = await page.request.get("/api/backend/api/v1/admin/subjects/");
  expect(api.status()).toBe(403);
});

test("editor: qobiq, fan qo'shadi va nomini o'zgartiradi (o'chira olmaydi)", async ({
  page,
  context,
}) => {
  await registerUser(page, editorEmail, password, "E2E Muharrir");
  promoteToEditor(editorEmail);
  // Eski sessiyada rol yo'q (student): yangi sessiya editor sifatida.
  await context.clearCookies();
  await signIn(page, editorEmail);

  // --- Qobiq: admin sidebar, marketing/panel elementlari yo'q, foydalanuvchilar bo'limi yo'q.
  await page.goto("/uz/admin");
  await expect(page.getByRole("heading", { name: "Boshqaruv paneli", level: 1 })).toBeVisible();
  await expect(page.locator("[data-layout=admin]").first()).toBeVisible();
  await expect(page.locator("[data-layout=marketing]")).toHaveCount(0);
  await expect(page.locator("[data-app-sidebar]")).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Admin menyusi" });
  await expect(nav.getByRole("link")).toContainText(["Bosh sahifa", "Kitoblar", "Fanlar"]);
  await expect(nav.getByRole("link", { name: "Foydalanuvchilar" })).toHaveCount(0);

  await page.goto("/uz/admin/foydalanuvchilar");
  await expect(page.getByRole("heading", { name: "Sahifa topilmadi" })).toBeVisible();

  // --- Fan qo'shish: slug nomdan taklif qilinadi, qo'lda aniqlashtiramiz.
  await page.goto("/uz/admin/fanlar");
  await page.getByRole("button", { name: "Fan qo'shish" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("O'zbekcha (majburiy)").fill(SUBJECT_TITLE);
  await dialog.getByLabel("Slug", { exact: true }).fill(SUBJECT_SLUG);
  await dialog.getByRole("button", { name: "Yaratish" }).click();
  const table = page.getByTestId("subjects-table");
  await expect(table).toContainText(SUBJECT_TITLE);
  await expect(table).toContainText(SUBJECT_SLUG);

  // --- Nomini o'zgartirish (slug o'zgarmaydi).
  await page.getByRole("button", { name: `${SUBJECT_TITLE} fanini tahrirlash` }).click();
  const edit = page.getByRole("dialog");
  await expect(edit.getByLabel("Slug", { exact: true })).toBeDisabled();
  await edit.getByLabel("O'zbekcha (majburiy)").fill(RENAMED);
  await edit.getByRole("button", { name: "Saqlash" }).click();
  await expect(table).toContainText(RENAMED);

  // --- O'chirish tugmasi faqat admin'da: editor ko'rmaydi, API ham rad etadi.
  await expect(page.getByRole("button", { name: /fanini o'chirish/ })).toHaveCount(0);
  const subjects = (await (
    await page.request.get("/api/backend/api/v1/admin/subjects/?page_size=100")
  ).json()) as { results: { id: string; slug: string }[] };
  const created = subjects.results.find((row) => row.slug === SUBJECT_SLUG)!;
  const del = await page.request.delete(`/api/backend/api/v1/admin/subjects/${created.id}/`);
  expect(del.status()).toBe(403);

  // --- Dashboard oxirgi o'zgarishlarni ko'rsatadi.
  await page.goto("/uz/admin");
  await expect(page.getByTestId("recent-activity")).toContainText(SUBJECT_SLUG);
});

test("O'yinlar: erkin mavzu yaratiladi, savollar import qilinadi, «Orqaga» filtrni saqlaydi", async ({
  page,
  context,
}) => {
  const email = `e2e-games-editor-${stamp}@example.com`;
  const title = `Poytaxtlar ${stamp}`;
  await registerUser(page, email, password, "E2E Muharrir");
  promoteToEditor(email);
  await context.clearCookies();
  await signIn(page, email);

  // --- Menyu → O'yinlar, 6-sinf filtri (URL'da).
  await page.goto("/uz/admin");
  await page
    .getByRole("navigation", { name: "Admin menyusi" })
    .getByRole("link", { name: "O'yinlar" })
    .click();
  await expect(page).toHaveURL(/\/uz\/admin\/oyinlar$/);
  await page
    .getByRole("group", { name: "Sinf bo'yicha" })
    .getByRole("button", { name: "6", exact: true })
    .click();
  await expect(page).toHaveURL(/\/uz\/admin\/oyinlar\?sinf=6$/);

  // --- Yangi mavzu → Erkin → nom va sinf.
  await page.getByRole("button", { name: "Yangi mavzu" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Erkin mavzu/ }).click();
  await dialog.getByLabel("Mavzu nomi").fill(title);
  await dialog.getByRole("group").getByRole("button", { name: "6", exact: true }).click();
  await dialog.getByRole("button", { name: "Mavzuni yaratish" }).click();
  await expect(page).toHaveURL(/\/uz\/admin\/oyinlar\/[0-9a-f-]{36}\?qaytish=/);
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "O'yinni sinab ko'rish" })).toBeDisabled();

  // --- 8 ta savol CSV import bilan.
  const csv = Array.from(
    { length: 8 },
    (_, i) => `${i + 2} + 2 nechaga teng?;${i + 3};${i + 4};${i + 5};${i + 6};B`,
  ).join("\n");
  await page.getByRole("button", { name: "Import (CSV/JSON)" }).click();
  const importer = page.getByRole("dialog");
  await importer.getByLabel("Yoki matnni shu yerga joylang").fill(csv);
  await importer.getByRole("button", { name: "8 ta savolni qo‘shish" }).click();
  await expect(page.getByRole("link", { name: "O'yinni sinab ko'rish" })).toBeVisible();

  // --- «Orqaga» → ro'yxat 6-sinf filtri bilan, yangi mavzu ro'yxatda.
  await page.getByRole("link", { name: "Orqaga" }).click();
  await expect(page).toHaveURL(/\/uz\/admin\/oyinlar\?sinf=6$/);
  await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible();
});
