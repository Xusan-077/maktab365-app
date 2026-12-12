# Darslik betlari WebP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline). Steps use `- [ ]`.

**Goal:** `allow_download` yoqilgan darsliklar o'qish oynasida pdf.js o'rniga WebP betlar bilan ochilsin.

**Architecture:** Celery `pages` navbati betlarni ommaviy `covers` bucket'ga versiyali prefiksga yozadi;
ochiq API `page_images` beradi; frontend pdf.js hujjatining kerakli qismini takrorlovchi `ImageDocument`
va `PageImage` bilan o'sha o'qish oynasini chizadi.

**Tech Stack:** Django, Celery, pypdfium2, Pillow, boto3/django-storages, Next.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-12-page-images-design.md`

## Global Constraints
- WebP, sifat 70, enlar 480 va 1200.
- `Cache-Control: public, max-age=31536000, immutable`, URL'da versiya (`uuid4().hex`).
- Worker `pages` navbati, `--concurrency=1`.
- `allow_download=False` — ommaviy bucket'ga hech narsa yozilmaydi.
- O'qish oynasi UI/funksiyalari o'zgarmaydi; Framer Motion va blur yo'q; DOM'da ≤ 5 bet rasmi.
- Matn JSON'i bet ko'rinishini kutdirmaydi.
- `schema.ts` qo'lda yozilmaydi; UI matni faqat i18n (uz, uz-Cyrl, ru, en).
- Commit faqat foydalanuvchi so'rasa (branch `feat/page-images`).
- Qolgan kitoblarni aylantirish foydalanuvchi ruxsatisiz ishga tushirilmaydi.

## Review Focus
1. Aylantirilgan / CropBox'li sahifa: matn qatlami rasm ustiga to'g'ri tushadi (test: Task 1).
2. Render davomida fayl almashdi yoki yuklab olish o'chirildi: eski/yopiq rasmlar e'lon qilinmaydi (Task 2).
3. Worker o'rtada to'xtadi: qayta ishga tushganda bor betlar o'tkazib yuboriladi (Task 2).
4. Rasm yuklanmadi (CORS, tarmoq): skelet qotmaydi, mavjud «Qayta urinish» chiqadi (Task 5).
5. Oflayn PDF oldin saqlangan kitob aylantirildi: internetsiz baribir ochiladi (Task 5).

### Task 0: Boshlang'ich o'lchov (frontend o'zgarishidan OLDIN)
**Files:** Create: scratchpad `measure.mjs` (repo'ga kirmaydi)
- [ ] Lokal stack (compose) va production build (`next build && next start`), bitta haqiqiy 240 betli kitob.
- [ ] CDP: Slow 4G (400 ms RTT, 400 kbit/s yuklab olish — Lighthouse «slow 4G»: 1.6 Mbit/s, 150 ms),
  CPU 6x, bo'sh kesh; o'lchov: navigatsiyadan birinchi bet piksellari ko'ringuncha (ms) va uzatilgan bayt.
  Profil: 150 ms RTT, 1.6 Mbit/s. 3 marta, mediana.

### Task 1: Render va matn (`backend/apps/content/page_render.py`)
**Files:** Create: `page_render.py`, `tests/test_page_render.py`
**Produces:**
- `WIDTHS = (480, 1200)`, `QUALITY = 70`
- `render_page(document: pypdfium2.PdfDocument, index: int) -> tuple[dict[int, bytes], list, float]`
  (eni→WebP, matn `items`, aspect = bo'yi/eni)
- `text_items(page) -> list[list]` — `[str, x, y, w, h]`, 0..1, yuqori chapdan, `/Rotate` va CropBox bilan.
- [ ] Testlar: `test_render_sizes_and_format` (WebP, eni 480/1200), `test_text_items_position`
  (yuqori chapdagi matn: x<0.5, y<0.2), `test_text_items_rotated_page` (`/Rotate 90`: barcha qiymat 0..1,
  matn ko'rinadigan burchakda), `test_scanned_page_has_no_items`.
- [ ] FAIL → implement → `uv run pytest apps/content/tests/test_page_render.py` PASS.

### Task 2: Model, xizmat, vazifa, buyruq
**Files:** Modify: `models.py`, `tasks.py`, `pdf_services.py`, `signals.py`, `config/settings/base.py`,
`docker-compose.yml`; Create: `page_images.py`, `management/commands/render_pages.py`, migratsiya,
`tests/test_page_images.py`
**Produces:**
- Maydonlar: `pages_version`, `pages_pending_version` (CharField 32), `pages_status` (`PagesStatus`
  none|queued|processing|done|failed), `pages_done` (PositiveInteger), `pages_error` (64),
  `page_aspects` (JSONField, list), `pages_updated_at`.
- `page_images.eligible(book) -> bool`; `request(book, *, force=False) -> bool`;
  `run_batch(book_id, limit=BATCH) -> bool` (True — yana ish bor), `BATCH = 40`;
  `discard(book) -> None`; `public_info(book) -> dict | None` = `{"base_url", "aspects"}`
  (`base_url` `/` bilan tugaydi).
- `tasks.render_pdf_pages(book_id: str)` — navbat `pages`, `acks_late`, `time_limit=1800`;
  `run_batch` True bo'lsa `.delay` qayta.
- `python manage.py render_pages [--book <slug>] [--force]` — sinxron; `--book`siz barcha mos, tayyor emas.
- [ ] Testlar (lokal `covers` storage, `tmp_path` MEDIA_ROOT):
  `test_run_writes_all_pages_and_publishes_version`, `test_resume_skips_existing_pages`
  (2-chaqiruvda `render_page` faqat qolganlar uchun), `test_download_disabled_is_not_converted`,
  `test_disabling_download_deletes_images`, `test_file_replaced_mid_run_publishes_nothing`,
  `test_force_uses_new_version_and_removes_old_after_done`, `test_remote_without_public_bucket_fails`
  (`pages_error == "no_public_storage"`), `test_prepare_task_queues_render`.
- [ ] FAIL → implement → PASS. `activate()` `discard` chaqiradi; `prepare_pdf_files` oxirida `request`.

### Task 3: API (ochiq va admin), shartnoma
**Files:** Modify: `pdf_serializers.py`, `pdf_admin_views.py`, `openapi.yaml`, `frontend/src/lib/api/schema.ts`;
Test: `tests/test_page_images_api.py`
**Produces:** `PdfBookDetail.page_images: {base_url: string, aspects: number[]} | null`;
`PdfBookAdmin.{pages_status, pages_done, pages_error, pages_eligible}`;
`POST admin/pdf-books/{id}/render-pages/` → 202 kitob (mos emas → 409 `pages_not_eligible`);
`POST admin/pdf-books/render-pages-all/` → 202 `{"queued": int}` (faqat admin).
- [ ] Testlar: `test_detail_has_page_images_when_done`, `test_detail_null_when_download_disabled`,
  `test_admin_render_pages_queues`, `test_render_all_admin_only_and_skips_done`.
- [ ] FAIL → implement → PASS; `make schema` va `make types` ekvivalenti; `ruff check`.

### Task 4: Admin UI
**Files:** Create: `components/admin/PagesStatus.tsx` (+ test); Modify: `PdfBooksView.tsx`,
`textbook/TextbookAside.tsx`, `lib/admin/api.ts`, `lib/admin/queries.ts`, `messages/*.json`
**Produces:** `api.renderPdfPages(id)`, `api.renderAllPdfPages()`;
`<PagesStatus book={AdminPdfBook} />` — holat matni (`done/total`), «Qayta aylantirish».
«Hammasini aylantirish» — ro'yxat sarlavhasida, `ConfirmDialog` bilan. queued/processing da 5 s polling.
- [ ] Testlar: holat matnlari; yopiq kitobda tugma yo'q; bosilganda API chaqiriladi.

### Task 5: Frontend rasm yo'li
**Files:** Create: `lib/pdf/image-document.ts`, `lib/pdf/page-load.ts`, `components/pdf/PageImage.tsx`
(+ testlar); Modify: `PdfReader.tsx`, `reader/BookView.tsx`, `reader/ThumbnailStrip.tsx`,
`usePdfDocument.ts`, `globals.css`
**Produces:**
- `createImageDocument(images: PageImages): ImageDocument` — `kind: "images"`, `numPages`,
  `url(page, width: 480 | 1200)`, `getPage(n)` → `{getViewport({scale}), getTextContent(), textItems(), cleanup()}`;
  birlik eni 1000. Matn JSON'i so'rov bo'yicha, keshlanadi, xatoda keshda qolmaydi.
- `imagePages(current: number, visible: number[], total: number): Set<number>` — ko'rinayotganlar +
  keyingi 2 + oldingi 1, ≤ 5.
- `<PageImage …PdfPageCanvas bilan bir xil ko'rinish props… load: boolean onFull?: () => void />` —
  bitta `<img crossOrigin="anonymous" data-testid="pdf-canvas" data-page>`; 480 → 1200 `decode` keyin;
  matn qatlami `.textLayer` va `matchRects` belgilari 1200 ko'ringach.
- [ ] Testlar: `imagePages` (bitta bet, yoyma, boshi/oxiri, ≤5); `ImageDocument` viewport va qidiruv
  (`searchDocument` natijasi); `PageImage`: preview keyin full, `load=false` da img yo'q, xatoda `onError`;
  `PdfReader`: `page_images` bor → pdf.js yuklanmaydi; oflayn PDF bor → pdf.js.
- [ ] FAIL → implement → `npm test` PASS.

### Task 6: Yengillashtirish (Framer Motion, blur, dynamic import)
**Files:** Create: `lib/pdf/view-transform.ts` (+ test); Modify: `useBookZoom.ts`, `BookView.tsx`,
`ReaderFloatingNav.tsx`, `DrawToolbar.tsx`, `PdfReader.tsx`, `globals.css` va reader import zanjiridagi
framer-motion foydalanuvchilari.
**Produces:** `createView(): {el(node), get(), set(patch), animate(to, ms), stop()}` — `{x, y, scale}`
rAF bilan `style.transform`.
- [ ] `PdfTocDrawer`, `TopicPanel`, `PdfSlidesViewer`, `DrawToolbar`, `PdfFindDialog`, `AnnotationDialog`,
  `ThumbnailStrip`, `ReaderShortcutsDialog`, `OfflineButton` — `next/dynamic`.
- [ ] Mavjud zoom/BookView testlari PASS; build chiqishida o'qish sahifasi bo'laklarida `framer-motion` yo'q.

### Task 7: Service Worker va oflayn
**Files:** Modify: `public/sw.js`, `lib/offline/pdf-cache.ts`, `OfflineButton.tsx`, `OfflineManager.tsx`
**Produces:** `OFFLINE_PAGES_CACHE = "maktab365-offline-pages-v1"`, SW `m365-page-images-v1` (≤ 300);
`savePagesOffline({book, document, onProgress, signal}): Promise<OfflineBook>` — mavjudlarini o'tkazib
yuboradi; `OfflineBook.imageBase?: string`; `removeOffline` ikkalasini tozalaydi.
- [ ] Testlar: progress 0→1, qayta chaqiruvda saqlanganlar qayta yuklanmaydi, o'chirish.

### Task 8: Bitta kitob, o'lchov, hujjatlar
- [ ] `manage.py render_pages --book <slug>`; hajmlar jadvali; 5 betda matn o'qilishini ko'zdan kechirish.
- [ ] Task 0 o'lchovini takrorlash («keyin»); brauzerda qidiruv, belgilash, zoom, chizish, oflayn.
- [ ] `ruff`, `pytest`, `typecheck`, `lint`, `test`, `build`; README, DEPLOY_BOOKS (worker xizmati,
  R2 CORS), `frontend/CLAUDE.md`.
