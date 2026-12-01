# Admin: darsliklar va Kutubxonani ajratish, tahrirlash UX'i — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin panelda «Maktab darsliklari» va «Kutubxona» alohida ro'yxat (o'z filtrlari, URL'da), ikkala tahrir sahifasi — bitta forma + bitta «Saqlash» + o'ng ustunda darhol amallar.

**Architecture:** Backend: `admin/books/` va `admin/pdf-books/` list'lariga filtrlar, aralash `admin/library/` olib tashlanadi. Frontend: umumiy tahrir infratuzilmasi (`SaveBar`, `EditLayout`, `useUnsavedChangesGuard`, `countDirtyGroups`), har tur uchun sof saqlash orkestratori (`saveTextbook`, `saveLibraryBook`) va bitta RHF forma.

**Tech Stack:** Django/DRF + drf-spectacular, pytest; Next.js App Router, TanStack Query, react-hook-form + yup, next-intl, vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-admin-kitoblar-ajratish-design.md`

## Global Constraints

- Ochiq sayt, yaratish oqimlari (`PdfBookWizard`, `LibraryCreateView`), ommaviy yuklash, mavzu sahifasi o'zgarmaydi.
- Barcha UI matni `admin.*` ostida 4 tilda (`uz`, `ru`, `en`, `uz-Cyrl`); `messages.test.ts` yashil.
- API o'zgarsa: `backend/` da `uv run python manage.py spectacular --file openapi.yaml --validate`, `frontend/` da `npm run api:types`; `schema.ts` qo'lda tahrirlanmaydi.
- `<select>` taqiqlangan — `Select`; ranglar token orqali; importlar `@/*`.
- Commit faqat foydalanuvchi so'raganda (har task oxirida commit qadami yo'q).
- DoD: backend `uv run ruff check . && uv run ruff format --check . && uv run pytest`; frontend `npm run typecheck && npm run lint && npm test` (build — Next.js xavfsizlik tekshiruvi tufayli hozir yiqiladi, bu oldindan mavjud; kompilyatsiya `✓ Compiled successfully` bo'lishi yetarli).
- Ro'yxat URL kalitlari: darsliklar mavjud ingliz kalitlarini saqlaydi (`q, grade, subject, status, language, page`) — dashboard havolalari (`?status=published`) buzilmasin; Kutubxona: `q, type, grade, language, status, page`.

## Review Focus

1. Tahrirlayotganda nashr/fayl almashtirish/OCR polling `book` ni yangilaydi → forma dirty qiymatlari saqlanishi kerak (Task 6, 7 testlari).
2. Saqlashda backend maydon xatosi (`details.chapters`, `details.subject`) → formaga tushishi, hech narsa yarim saqlanmasligi (Task 6 testi).
3. Muqova bosqichi xato bersa → «Ma'lumot saqlandi, muqova saqlanmadi», muqova dirty qoladi, qayta saqlash faqat muqovani yuboradi (Task 6, 7 testlari).
4. Dirty paytida admin sidebar havolasi yoki «← orqaga» bosilsa → tasdiq dialogi; «Qolish» — sahifa o'zgarmaydi (Task 5 testi).
5. URL'dagi yaroqsiz filtr (`?grade=99&language=xx&status=foo`) → jim tashlanadi, ro'yxat ochiladi (Task 3, 4 testlari).

---

### Task 1: Backend filtrlari va aralash endpoint'ni olib tashlash

**Files:**
- Modify: `backend/apps/books/admin_views.py` (list `extend_schema` parametrlari, `get_queryset`)
- Modify: `backend/apps/content/pdf_admin_views.py` (list parametrlari, `get_queryset`)
- Delete: `backend/apps/books/admin_library.py`; `admin_urls.py` dagi `library/` yo'li
- Modify: `backend/apps/books/tests/test_library.py` (admin/library testlari olib tashlanadi), test: `backend/apps/books/tests/test_admin_filters.py` (yangi), `backend/apps/content/tests/test_admin_api.py`
- Modify: `backend/openapi.yaml`, `frontend/src/lib/api/schema.ts` (generatsiya)

**Interfaces:**
- Produces: `GET /api/v1/admin/books/?grade=<1..11>&language=<uz|ru|en>` (+ mavjud `search`, `type`, `published`, `page`, `page_size`); `GET /api/v1/admin/pdf-books/?language=<uz|ru|en>`. `GET /api/v1/admin/library/` → 404.

- [ ] **Step 1: Failing testlar** — `test_admin_filters.py`:
  - `test_books_filter_by_grade`: `grade_level=7` va `grade_level=9` kitoblar; `?grade=7` → faqat birinchisi; `?grade=99` va `?grade=x` → filtr qo'llanmaydi (ikkalasi).
  - `test_books_filter_by_language`: `language="ru"` va `"uz"`; `?language=ru` → faqat ru; `?language=xx` → ikkalasi.
  - `test_pdf_books_filter_by_language`: ikki `PdfBook` (`uz`, `en`); `?language=en` → faqat en.
  - `test_admin_library_endpoint_removed`: editor uchun `GET /api/v1/admin/library/` → 404.
- [ ] **Step 2:** `cd backend && uv run pytest apps/books/tests/test_admin_filters.py -q` — FAIL.
- [ ] **Step 3:** `BookAdminViewSet.get_queryset`: `grade` faqat `isdigit()` va 1..11 bo'lsa `grade_level=`; `language in BookLanguage.values` bo'lsa `language=`. `PdfBookAdminViewSet.get_queryset`: `language` xuddi shunday. Ikkala `extend_schema` ga `OpenApiParameter("grade", int)` / `OpenApiParameter("language", str, enum=["uz","ru","en"])`. `admin_library.py` va yo'lni o'chiring; `test_library.py` dagi `admin/library/` testlarini o'chiring.
- [ ] **Step 4:** `uv run pytest -q && uv run ruff check . && uv run ruff format --check .` — PASS.
- [ ] **Step 5:** schema + types (Global Constraints buyruqlari); `npm run typecheck` — `admin-api.ts` dagi `/api/v1/admin/library/` xatosi kutiladi (Task 3 tuzatadi).

### Task 2: Admin menyusi ikki bandga

**Files:**
- Modify: `frontend/src/components/admin/admin-nav.ts`, `admin-nav.test.ts`
- Modify: `frontend/src/lib/i18n/messages/{uz,ru,en,uz-Cyrl}.json` (`admin.nav.textbooks`)

**Interfaces:**
- Produces: `adminNavFor(role)` tartibi: `dashboard, textbooks, library, messages, subjects, stats, users`.

- [ ] **Step 1: Failing test** (`admin-nav.test.ts`): `textbooks.href === "/admin/kitoblar"`, `textbooks.isActive("/admin/kitoblar/abc/mavzu/x") === true`, `library.isActive("/admin/kitoblar") === false`, `library.isActive("/admin/kutubxona/turlar") === true`, `textbooks.isActive("/admin/kutubxona") === false`.
- [ ] **Step 2:** `npx vitest run src/components/admin/admin-nav.test.ts` — FAIL.
- [ ] **Step 3:** `textbooks` bandi (`BookOpen` ikonka, `within(ADMIN_ROUTES.pdfBooks)`), `library` faqat `within(ADMIN_ROUTES.library)`. Matn: uz «Maktab darsliklari», ru «Школьные учебники», en «School textbooks», uz-Cyrl «Мактаб дарсликлари».
- [ ] **Step 4:** test + `npx vitest run src/lib/i18n` — PASS.

### Task 3: Kutubxona ro'yxati — faqat kitoblar, filtrlar URL'da

**Files:**
- Create: `frontend/src/lib/library/list-params.ts`, `list-params.test.ts`
- Modify: `frontend/src/lib/library/admin-api.ts` (`list`, `LibraryListParams`, `LibraryPage`; `LibraryRow` olib tashlanadi), `admin-queries.ts`
- Modify: `frontend/src/components/admin/library/LibraryView.tsx`, i18n (`admin.library.filters.*`)

**Interfaces:**
- Consumes: Task 1 `admin/books/` filtrlari.
- Produces:
  ```ts
  export interface LibraryListParams { page?: number; search?: string; type?: string; grade?: number; language?: "uz"|"ru"|"en"; status?: "published"|"draft" }
  export function parseLibraryParams(params: { get(name: string): string | null }): LibraryListParams
  export function serializeLibraryParams(params: LibraryListParams): string
  export function withLibraryFilter(params: LibraryListParams, patch: Partial<LibraryListParams>): LibraryListParams // filtr o'zgarsa page: patch.page
  // admin-api: list(params) -> Promise<{ count: number; results: AdminBook[] }>
  ```

- [ ] **Step 1: Failing testlar** (`list-params.test.ts`):
  - `parseLibraryParams(new URLSearchParams("q=%20abc%20&type=badiiy-kitoblar&grade=7&language=ru&status=draft&page=3"))` → `{ search: "abc", type: "badiiy-kitoblar", grade: 7, language: "ru", status: "draft", page: 3 }`.
  - yaroqsiz: `"grade=99&language=xx&status=foo&page=0&type=Bad Slug"` → hammasi `undefined`.
  - `serializeLibraryParams({ page: 1, grade: 7, search: "x" })` → `"q=x&grade=7"` (tartib: `q,type,grade,language,status,page`; `page>1` dagina).
  - `withLibraryFilter({ page: 4, grade: 7 }, { language: "uz" })` → `{ grade: 7, language: "uz", page: undefined }`.
- [ ] **Step 2:** `npx vitest run src/lib/library` — FAIL.
- [ ] **Step 3:** `list-params.ts` ni yozing (`lib/admin/list-params.ts` uslubida; type slug `/^[a-z0-9-]{1,120}$/`). `admin-api.list` → `GET /api/v1/admin/books/` query `{ page, page_size: LIBRARY_PAGE_SIZE, search, type, grade, language, published: status ? status === "published" : undefined }`.
- [ ] **Step 4:** `LibraryView` — `PdfBooksView` kabi `useSearchParams` + `router.replace` (`parseLibraryParams`/`serializeLibraryParams`); `initialType` prop'i olib tashlanadi. Filtrlar: tur tablari (`types` dan `slug !== "maktab-darsliklari"`), qidiruv, `Select` sinf («Barcha sinflar» + 1..11), til («Barcha tillar» + uz/ru/en), holat («Barchasi», «Nashr qilingan», «Qoralama»). Qator `AdminBook` dan: nom, muallif, tur nomi, sinf, betlar, sana, `status !== "ready"` → «Fayl yo'q», `BookStatusBadge`. Sarlavha amallari: «Turlar», «Yangi kitob» (darslik qo'shish tugmasi va `textbooksHint` olib tashlanadi). «Filtrlarni tozalash» filtr bo'lsa ko'rinadi.
- [ ] **Step 5:** `npm run typecheck && npx vitest run src/lib/library src/components/admin` — PASS.

### Task 4: Darsliklar ro'yxatiga til filtri

**Files:**
- Modify: `frontend/src/lib/admin/types.ts` (`BookListParams.language?: "uz"|"ru"|"en"`), `list-params.ts`, `list-params.test.ts`, `api.ts` (`pdfBooks` query'ga `language`), `components/admin/PdfBooksView.tsx` (`Filters`), i18n (`admin.books.filters.language`, `allLanguages`)

- [ ] **Step 1: Failing test** (`list-params.test.ts`): `parseBookParams(new URLSearchParams("language=en"))` → `language: "en"`; `"language=xx"` → `undefined`; `serializeBookParams({ language: "ru", status: "draft" })` → `"status=draft&language=ru"` (mavjud tartib oxiriga `language`, keyin `ordering`, `page`).
- [ ] **Step 2:** `npx vitest run src/lib/admin/list-params.test.ts` — FAIL.
- [ ] **Step 3:** parse/serialize, API va `Filters` da til `Select`; `filtered` hisobiga `language` qo'shiladi.
- [ ] **Step 4:** `npx vitest run src/lib/admin src/components/admin/PdfBooksView.test.tsx` — PASS.

### Task 5: Umumiy tahrir infratuzilmasi

**Files:**
- Create: `frontend/src/lib/admin/dirty.ts`, `dirty.test.ts`
- Create: `frontend/src/hooks/useUnsavedChangesGuard.ts`
- Create: `frontend/src/components/admin/edit/SaveBar.tsx`, `EditLayout.tsx`, `LeaveDialog.tsx`, test `edit/SaveBar.test.tsx`, `edit/useUnsavedChangesGuard.test.tsx`
- Modify: i18n `admin.edit.*`

**Interfaces:**
- Produces:
  ```ts
  // dirty.ts — RHF `dirtyFields` (ichma-ich obyekt/massiv, barglar true) bo'yicha
  export function countDirtyGroups(dirtyFields: object, groups: Record<string, readonly string[]>): number
  // useUnsavedChangesGuard.ts
  export function useUnsavedChangesGuard(dirty: boolean): { pendingHref: string | null; stay: () => void; leave: () => void }
  // SaveBar.tsx
  export function SaveBar(props: { count: number; saving: boolean; onSave: () => void; onReset: () => void; error?: string }): JSX.Element | null
  // EditLayout.tsx
  export function EditLayout(props: { backHref: string; backLabel: string; title: string; badge: ReactNode; main: ReactNode; aside: ReactNode }): JSX.Element
  // LeaveDialog.tsx — ConfirmDialog ustida
  export function LeaveDialog(props: { open: boolean; onStay: () => void; onLeave: () => void }): JSX.Element
  ```

- [ ] **Step 1: Failing testlar**
  - `dirty.test.ts`: `countDirtyGroups({ title: { uz: true }, chapters: [ { title: true } ] }, { main: ["title","grade"], chapters: ["chapters"], cover: ["cover"] })` → `2`; `{}` → `0`; `{ title: { uz: false } }` → `0`.
  - `SaveBar.test.tsx`: `count=0` → `null` (hech narsa render qilinmaydi); `count=3` → matn «3 ta o'zgarish saqlanmagan», «Saqlash» bosilganda `onSave`, «Bekor qilish» → `onReset`; `saving` → saqlash tugmasi `aria-busy`/disabled; `keydown` Ctrl+S va Meta+S → `onSave` va `preventDefault`; `error` → `role="alert"`.
  - `useUnsavedChangesGuard.test.tsx`: `dirty=true` da `<a href="/uz/admin/xabarlar">` bosilganda `click` `defaultPrevented`, `pendingHref === "/uz/admin/xabarlar"`; `stay()` → `null`, router chaqirilmaydi; `leave()` → `router.push` shu href bilan (i18n `useRouter` mock). `dirty=false` → aralashmaydi. `target="_blank"`, tashqi origin, `download` atributli havola, modifikator (Ctrl/Meta/Shift) bilan bosish — aralashmaydi. `beforeunload` hodisasi `dirty=true` da `preventDefault` qilinadi.
- [ ] **Step 2:** `npx vitest run src/lib/admin/dirty.test.ts src/components/admin/edit` — FAIL.
- [ ] **Step 3:** Amalga oshiring. Guard: `document` ga capture-fazali `click` tinglovchisi (`closest("a[href]")`, same-origin, `next-intl` `useRouter().push` uchun locale prefiksini `usePathname`siz olib tashlash — `href` dan `/${locale}` qirqiladi). `SaveBar` — `sticky bottom-0` panel, `safe-area-inset-bottom`, `role="region"` `aria-label`. `EditLayout` — `lg:grid-cols-[minmax(0,1fr)_20rem]`, aside `lg:sticky lg:top-4`.
  Matnlar (uz): `admin.edit.unsaved` «{count} ta o'zgarish saqlanmagan», `save` «Saqlash», `reset` «Bekor qilish», `leaveTitle` «Saqlanmagan o'zgarishlar bor», `leaveText` «Chiqsangiz, ular yo'qoladi.», `leaveConfirm` «Chiqish», `stay` «Qolish», `saveFirst` «Avval o'zgarishlarni saqlang», `coverFailed` «Ma'lumot saqlandi, muqova saqlanmadi: {error}», `saved` «Saqlandi», `dangerZone` «Xavfli zona».
- [ ] **Step 4:** testlar — PASS.

### Task 6: Darslik tahrir sahifasi — bitta forma

**Files:**
- Create: `frontend/src/lib/admin/textbook-form.ts`, `textbook-form.test.ts`
- Create: `frontend/src/components/admin/textbook/TextbookForm.tsx`, `TextbookAside.tsx`
- Modify: `frontend/src/components/admin/PdfBookEditView.tsx` (qobiq + `PublishActions`, `BookTools`, `ReplaceFile` — aside'ga ko'chadi; `CoverSection`, `PdfBookForm`, `PdfBookDetailsForm` olib tashlanadi), `PdfBookEditView.test.tsx`

**Interfaces:**
- Consumes: Task 5 (`SaveBar`, `EditLayout`, `LeaveDialog`, `useUnsavedChangesGuard`, `countDirtyGroups`); mavjud `applyCover`, `toDetailsPatch`, `fromApi`, `chapterProblems`, `createPdfBookSchema`.
- Produces:
  ```ts
  export interface TextbookFormValues { title: { uz: string; ru: string; en: string }; grade: string; subject: string; language: "uz"|"ru"|"en"; cover: CoverChoice; details: BookDetailsValue }
  export const TEXTBOOK_GROUPS: { main: ["title","grade","subject","language"]; cover: ["cover"]; description: ["details.description"]; chapters: ["details.chapters"] } // countDirtyGroups uchun
  export function textbookValues(book: AdminPdfBook): TextbookFormValues
  export type SaveResult = { status: "saved"; book: AdminPdfBook } | { status: "cover_failed"; book: AdminPdfBook; error: unknown }
  export async function saveTextbook(deps: { api: Pick<AdminApi,"updatePdfBook"|"upload">; pdfUrl: () => Promise<{ url: string }> }, book: AdminPdfBook, values: TextbookFormValues, dirty: { data: boolean; cover: boolean }): Promise<SaveResult>
  ```

- [ ] **Step 1: Failing testlar** (`textbook-form.test.ts`, API mock):
  - faqat `data` dirty → bitta `updatePdfBook(id, { title, grade, subject, language, description, chapters })`, `upload` chaqirilmaydi, `status: "saved"`.
  - `data`+`cover` (`custom`) → avval `updatePdfBook` (maydonlar), keyin `applyCover` yo'li (`upload` → `updatePdfBook({ cover_mode: "custom", cover })`); natija — oxirgi kitob.
  - faqat `cover` → maydon `PATCH` yo'q.
  - maydon `PATCH` rad etilsa (ApiError) → reject, `upload` chaqirilmaydi.
  - muqova bosqichi rad etilsa → `{ status: "cover_failed", book: <maydon PATCH javobi> }`.
  - `textbookValues(book)` → `cover: { mode: book.cover_mode ?? "auto", image: null }`, `details.chapters` = `fromApi`.
- [ ] **Step 2:** `npx vitest run src/lib/admin/textbook-form.test.ts` — FAIL.
- [ ] **Step 3:** `textbook-form.ts` ni yozing (`shrinkCoverImage`/`renderCover` `applyCover` ichida — testda `vi.mock("@/lib/pdf/thumbnail")`).
- [ ] **Step 4: Failing komponent testlari** (`PdfBookEditView.test.tsx`, mavjud mock uslubi):
  - sahifada bitta `type="submit"` yo'q, bitta «Saqlash» (SaveBar) faqat o'zgarishdan keyin ko'rinadi; nomni o'zgartirish → «1 ta o'zgarish saqlanmagan».
  - saqlash → `updatePdfBook` bitta chaqiruv (nom + mundarija birga), toast «Saqlandi», SaveBar yo'qoladi.
  - backend `400 { details: { chapters: ["chapter_page_exceeds"] } }` → mundarija ostida xato, SaveBar qoladi.
  - muqova xatosi → `role="alert"` «Ma'lumot saqlandi, muqova saqlanmadi…», qayta «Saqlash» faqat muqova yo'lini chaqiradi.
  - nom o'zgartirilgan holda `pdfBook` query yangi `updated_at`/`status` bilan qayta keladi → kiritilgan nom saqlanib qoladi, holat belgisi yangilanadi.
  - dirty paytida «Nashr qilish» o'chiq va «Avval o'zgarishlarni saqlang» ko'rinadi.
  - mundarija `chapterProblems` xatosi bo'lsa saqlash so'rov yubormaydi va birinchi xatoli maydonga fokus.
- [ ] **Step 5:** `TextbookForm` (bitta `useForm<TextbookFormValues>`, `key={book.id}`; `useEffect([book.updated_at])` → `reset(textbookValues(book), { keepDirtyValues: true })`; sinf→fan tozalash mantig'i saqlanadi; `CoverPicker` va `BookDetailsFields` `Controller` orqali; muvaffaqiyatda `reset(textbookValues(result.book))`, `cover_failed` da maydonlar reset, `cover` dirty qoldiriladi — `reset(..., { keepDirtyValues: true })` keyin `setValue("cover", values.cover, { shouldDirty: true })`; ApiError `details` → `setError`). `TextbookAside`: holat (`dirty` prop), PDF fayl (`ReplaceFile`), `OcrSection`, `DownloadButtons` + nusxa + oldindan ko'rish havolasi, xavfli zona (`canDelete`). `PdfBookEditView` — `EditLayout` + `LeaveDialog`.
- [ ] **Step 6:** `npx vitest run src/components/admin src/lib/admin && npm run typecheck` — PASS.

### Task 7: Kutubxona kitobi tahrir sahifasi — bitta forma

**Files:**
- Create: `frontend/src/lib/library/book-form.ts`, `book-form.test.ts`
- Modify: `frontend/src/lib/validation/library-book.ts` (forma qiymatiga `cover`), `components/admin/library/LibraryDetailsForm.tsx` (submit tugmasi faqat yaratishda; tahrirda SaveBar), `LibraryEditor.tsx` (`LibraryEditView` → `EditLayout`), `LibrarySideCards.tsx` (`LibraryCoverCard` olib tashlanadi, `LibraryPublishCard` `dirty` prop), `LibraryDetailsForm.test.tsx`

**Interfaces:**
- Consumes: Task 5; mavjud `toFormValues`, `toPayload`, `getAdminApi().upload`.
- Produces:
  ```ts
  export type LibraryCoverChoice = { mode: "keep" } | { mode: "auto" } | { mode: "custom"; image: File }
  export const LIBRARY_GROUPS: { main: ["title","author","bookType","readingMode","grade","language"]; cover: ["cover"]; description: ["description"]; chapters: ["chapters"] }
  export async function saveLibraryBook(deps: { library: Pick<AdminLibraryApi,"update">; upload: (file: File) => Promise<{ path: string }> }, id: string, values: LibraryBookValues & { cover: LibraryCoverChoice }, dirty: { data: boolean; cover: boolean }): Promise<{ status: "saved"; book: AdminBook } | { status: "cover_failed"; book: AdminBook; error: unknown }>
  ```

- [ ] **Step 1: Failing testlar** (`book-form.test.ts`): faqat `data` → `update(id, toPayload(values))`; `cover: custom` → keyin `upload(file)` va `update(id, { cover_image: path })`; `cover: auto` → `update(id, { cover_image: "" })`; `keep` → muqova so'rovi yo'q; maydon `update` rad → reject, `upload` yo'q; muqova rad → `cover_failed`.
- [ ] **Step 2:** `npx vitest run src/lib/library/book-form.test.ts` — FAIL.
- [ ] **Step 3:** `book-form.ts` ni yozing; `LibraryBookValues` ga `cover` qo'shilmaydi (yup sxemasi o'zgarmaydi) — forma tipi `LibraryBookValues & { cover: LibraryCoverChoice }`, boshlang'ich `{ mode: "keep" }`.
- [ ] **Step 4: Failing komponent testlari** (`LibraryDetailsForm.test.tsx` / yangi `LibraryEditView.test.tsx`): Task 6 Step 4 dagi 1, 2, 4, 5, 6 holatlarning kitob variantlari (muqova: rasm tanlash → «1 ta o'zgarish», saqlashda `upload` + `update`; «Birinchi betdan qayta olish» → `cover_image: ""`; yaratish sahifasida (`LibraryCreateView`) o'z «Saqlash va davom etish» tugmasi qoladi).
- [ ] **Step 5:** Amalga oshiring: muqova maydoni (hozirgi muqova eskizi, «Rasm yuklash», «Birinchi betdan», tanlangan bo'lsa «Bekor qilish»; `coverImageProblem` tekshiruvi), `LibraryEditView` — `EditLayout` (main: forma; aside: `LibraryPublishCard dirty`, `LibraryFileCard`, `DownloadButtons`, xavfli zona), `LeaveDialog`, `useEffect([book.updated_at])` `keepDirtyValues` (fayl ishlov polling'i uchun — mavjud izoh saqlanadi).
- [ ] **Step 6:** `npx vitest run src/components/admin src/lib && npm run typecheck && npm run lint` — PASS.

### Task 8: Hujjatlar va yakuniy tekshiruv

**Files:**
- Modify: `README.md` (admin bo'limi), `frontend/CLAUDE.md` (Admin bandi: ikki ro'yxat, tahrir — `EditLayout`/`SaveBar`/guard), `backend/CLAUDE.md` (`admin/library/` olib tashlangani, yangi filtrlar)

- [ ] **Step 1:** Hujjatlarni yangilang (eski «yagona ro'yxat (darsliklar + kitoblar)» jumlalari).
- [ ] **Step 2:** Backend: `uv run ruff check . && uv run ruff format --check . && uv run pytest -q` — hammasi yashil.
- [ ] **Step 3:** Frontend: `npm run typecheck && npm run lint && npm test && npx prettier --check <o'zgargan fayllar>` — yashil; `npm run build` — `✓ Compiled successfully` (oxiridagi `SecurityFatalError` oldindan mavjud).
- [ ] **Step 4:** Qo'lda: dev serverda `/uz/admin/kitoblar` va `/uz/admin/kutubxona` filtrlari URL'ga yoziladi; darslik va kitob tahririda o'zgartirish → SaveBar → saqlash; dirty holatda sidebar havolasi → dialog.
