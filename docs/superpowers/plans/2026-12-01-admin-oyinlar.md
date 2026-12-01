# Admin «O'yinlar» va taymersiz o'yinlar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O'yin testlari uchun alohida admin bo'limi (darslik mavzusi yoki erkin mavzu), Xulosa/Konspekt admin tablari olib tashlanishi, o'yinlarda savol taymerisiz modal savollar va rasm modali.

**Architecture:** Backend'da yangi `GameTopic` modeli savollar va sessiyalarning yagona egasi bo'ladi; darslik mavzusida `GameTopic.pk == PdfBookChapter.pk` (havolalar buzilmaydi). Frontend admin'da `/admin/oyinlar` ro'yxati va `/admin/oyinlar/<id>` sahifasi mavjud `QuestionsEditor`ni qayta ishlatadi. O'yinlarda `useQuestionRound` taymersiz bo'ladi, Omad charxi savoli `GameDialog`ga ko'chadi, yangi `QuestionImage` lightbox uchala o'yinda.

**Tech Stack:** Django 5 + DRF + drf-spectacular, pytest; Next.js App Router, TanStack Query, next-intl, Tailwind, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-admin-oyinlar-design.md`

## Global Constraints

- `backend/openapi.yaml` yagona manba; API o'zgargach `make schema && make types`, natija commit qilinadi.
- Prefiks `/api/v1`, JSON `snake_case`, xato formati `{code, message, details?}`.
- `LocalizedText` faqat `getLocalized` bilan tanlanadi; erkin mavzu `title` — oddiy matn (bo'lim nomi kabi, tarjimasiz).
- Sinf 1–11. Erkin mavzuda `grade` majburiy, `subject` ixtiyoriy.
- O'ynaladigan mavzu: faol savollar ≥ `settings.GAMES_MIN_QUESTIONS` (8).
- Arqon tortishda `ROPE_SECONDS = 180` qoladi.
- Yangi UI matnlari 4 tilda: `uz`, `uz-Cyrl`, `ru`, `en`.
- Dizayn: mavjud tokenlar va admin komponentlari; yorug'/qorong'i, 360px va desktop; bo'sh/yuklanish/xato holatlari; klaviatura bilan to'liq boshqaruv.
- Jarayonlarni faqat PID bo'yicha to'xtatish (CLAUDE.md).
- DoD: `ruff`, `pytest`, frontend `typecheck/lint/test/build` yashil; README yangilangan.

## Review Focus

1. Migratsiyadan keyin mavjud `/games/<eski-slug>/...` havolasi va o'quvchi panelidagi `TopicGamesBlock` (`gameTopicSlug(chapterId)`) ishlashda davom etadi — Task 2 testi.
2. Admin mavzu muharriri savoli hali `GameTopic`i yo'q bo'lim id'si bilan chaqirilganda (eski oqim) savol qo'shiladi va mavzu avtomatik yaratiladi — Task 3 testi.
3. `?qaytish=https://evil.com` yoki `//evil.com` — e'tiborsiz qoldiriladi, `/admin/oyinlar` ga qaytadi — Task 4 testi.
4. Nashr qilinmagan kitob bo'limi yoki `is_active=False` erkin mavzu ommaviy ro'yxatda ham, slug bo'yicha ham ko'rinmaydi — Task 2 testi.
5. Rasm modali ochiq paytda 1–4 tugmasi javob bermaydi va Arqonda 3:00 kamaymaydi — Task 9 testi.

---

### Task 1: `GameTopic` modeli va ma'lumotni saqlovchi migratsiya

**Files:**
- Modify: `backend/apps/games/models.py`
- Create: `backend/apps/games/migrations/0003_gametopic.py`
- Modify: `backend/apps/games/admin.py` (Django admin'da `GameTopic` ro'yxati)
- Modify: `backend/apps/games/tests/conftest.py` (`make_question(topic)` endi `GameTopic` oladi; `Topics.chapter(...)` yoniga `Topics.game_topic(chapter=None, **free)` helper)
- Test: `backend/apps/games/tests/test_models.py`, `backend/apps/games/tests/test_migrations.py`

**Interfaces:**
- Produces:
  - `class GameTopic(UUIDModel, TimeStampedModel)`: `chapter: OneToOne[PdfBookChapter] | None (CASCADE, related_name="game_topic")`, `title: CharField(200, blank=True)`, `grade: PositiveSmallIntegerField(null=True, validators 1..11)`, `subject: FK[Subject] | None (SET_NULL, related_name="game_topics")`, `is_active: bool = True`.
  - `GameTopic.for_chapter(chapter) -> GameTopic` — classmethod, `get_or_create(pk=chapter.pk, defaults={"chapter": chapter})`.
  - Property'lar: `kind -> "textbook" | "free"`, `display_title -> str`, `display_grade -> int`, `display_subject -> Subject | None`, `book -> PdfBook | None`.
  - `Question.topic: FK[GameTopic] (CASCADE, related_name="questions")`, `GameSession.topic: FK[GameTopic] | None (SET_NULL, related_name="game_sessions")`.
  - CheckConstraint `games_topic_kind`: `(chapter IS NOT NULL AND title='' AND grade IS NULL AND subject IS NULL) OR (chapter IS NULL AND title<>'' AND grade IS NOT NULL)`.

- [ ] **Step 1: Write failing model tests** (`test_models.py`)

```python
def test_free_topic_requires_title_and_grade(db):
    with pytest.raises(IntegrityError):
        GameTopic.objects.create(title="", grade=5)
def test_free_topic_requires_grade(db):
    with pytest.raises(IntegrityError):
        GameTopic.objects.create(title="Poytaxtlar")
def test_textbook_topic_cannot_have_title(db, topics):
    with pytest.raises(IntegrityError):
        GameTopic.objects.create(chapter=topics.chapter(), title="x")
def test_for_chapter_reuses_chapter_id(db, topics):
    chapter = topics.chapter()
    topic = GameTopic.for_chapter(chapter)
    assert topic.pk == chapter.pk and GameTopic.for_chapter(chapter) == topic
    assert topic.kind == "textbook" and topic.display_title == chapter.title
    assert topic.display_grade == chapter.book.grade
def test_free_topic_display(db, catalog):
    topic = GameTopic.objects.create(title="Poytaxtlar", grade=6)
    assert topic.kind == "free" and topic.display_title == "Poytaxtlar" and topic.book is None
```

- [ ] **Step 2: Write failing migration test** (`test_migrations.py`, mavjud `MigrationExecutor` naqshi bilan): `0002` holatida bo'lim + 2 savol + 1 sessiya yaratiladi → `0003` ga migratsiya → `GameTopic.objects.get(pk=chapter.pk).chapter_id == chapter.pk`, savollar va sessiya `topic_id == chapter.pk`; savoli yo'q bo'lim uchun `GameTopic` yaratilmagan. Teskari migratsiya (`0003 → 0002`) xatosiz o'tadi va savollar bo'limga bog'liq qoladi.

- [ ] **Step 3: Run tests — FAIL**

Run: `cd backend && pytest apps/games/tests/test_models.py apps/games/tests/test_migrations.py -q`
Expected: FAIL (`GameTopic` yo'q).

- [ ] **Step 4: Implement model + migration**

Migratsiya tartibi: `CreateModel(GameTopic)` → `RunPython(create_topics, reverse=noop)` (savoli yoki sessiyasi bor har bir bo'lim uchun `GameTopic(id=chapter.id, chapter_id=chapter.id)`, `bulk_create`) → `AlterField(Question.topic → GameTopic)` → `AlterField(GameSession.topic → GameTopic)`. Teskari yo'lda `AlterField`lar avtomatik orqaga qaytadi (id'lar bir xil), keyin `DeleteModel`. `make_question` va `Topics` helperlarini moslang; mavjud testlar `topics.chapter()` natijasini `GameTopic.for_chapter(...)` orqali uzatadi.

- [ ] **Step 5: Run tests — PASS**

Run: `cd backend && pytest apps/games -q && ruff check apps/games`
Expected: PASS (boshqa games testlari Task 2–3 gacha qizil bo'lishi mumkin — faqat `test_models`, `test_migrations` majburiy yashil).

- [ ] **Step 6: Commit** — `feat(games): GameTopic modeli va savollarni ko'chiruvchi migratsiya`

---

### Task 2: Ommaviy o'yin API'si `GameTopic` bilan

**Files:**
- Modify: `backend/apps/games/services.py`, `serializers.py`, `views.py`
- Modify: `backend/apps/learning/...` faqat agar `export_user_data` / statistika `topic` ni `PdfBookChapter` deb kutsa (grep: `game_sessions`, `topic__book`)
- Test: `backend/apps/games/tests/test_public_api.py`, `test_sessions.py`

**Interfaces:**
- Consumes: Task 1 `GameTopic`, property'lar.
- Produces:
  - `services.topic_slug(topic: GameTopic) -> str` — `slugify(display_title)[:60]` + `-` + `topic.pk.hex[:12]` (darslik mavzusida natija avvalgisi bilan bir xil).
  - `services.playable_topics() -> QuerySet[GameTopic]` — annotatsiya `question_count`; shart: `(chapter__book__in=public_pdf_books()) | (chapter__isnull=True, is_active=True)`; `select_related("chapter__book__subject", "subject")`.
  - `services.search_topics(query, grade, subject)` — `grade`: `Q(chapter__book__grade=g) | Q(chapter__isnull=True, grade=g)`; `subject`: shunga o'xshash `subject__slug`; qidiruv erkin `title` da ham. Tartib: `Coalesce(chapter__book__grade, grade)`, keyin darslik mavzulari bo'lim tartibi, erkinlari `title`.
  - `GameTopicSerializer` maydonlari: `id, slug, kind, title, grade, subject (nullable GameSubjectSerializer), textbook (nullable GameTextbookSerializer), question_count`.
  - `TopicSlugField` / `start_session(user, game_type, topic: GameTopic | None)`.

- [ ] **Step 1: Write failing tests** (`test_public_api.py`)

```python
def test_old_chapter_slug_still_resolves(api, topics):   # Review Focus 1
    chapter = topics.chapter(title="Kvadrat tenglamalar")
    topic = GameTopic.for_chapter(chapter); [make_question(topic, n) for n in range(8)]
    slug = f"kvadrat-tenglamalar-{chapter.pk.hex[:12]}"
    assert api.get(f"/api/v1/games/topics/{slug}/").status_code == 200
def test_free_topic_listed_with_null_textbook(api, catalog):
    topic = GameTopic.objects.create(title="Poytaxtlar", grade=6); [make_question(topic, n) for n in range(8)]
    item = api.get("/api/v1/games/topics/?grade=6").json()["results"][0]  # pagination shakli mavjud testlardagidek
    assert item["kind"] == "free" and item["textbook"] is None and item["subject"] is None and item["grade"] == 6
def test_inactive_free_topic_hidden(api, catalog):        # Review Focus 4
    topic = GameTopic.objects.create(title="X", grade=6, is_active=False); [make_question(topic, n) for n in range(8)]
    assert api.get("/api/v1/games/topics/").json() == [] or count == 0
    assert api.get(f"/api/v1/games/topics/{services.topic_slug(topic)}/").status_code == 404
def test_draft_book_topic_hidden_by_slug(api, topics): ...  # status="draft" → 404
def test_free_topic_search_by_title(api, catalog): ...      # ?q=poytax → topiladi
```

`test_sessions.py`: sessiya erkin mavzu slug'i bilan boshlanadi va `session.topic` — `GameTopic`.

- [ ] **Step 2: Run — FAIL.** `cd backend && pytest apps/games/tests/test_public_api.py apps/games/tests/test_sessions.py -q`
- [ ] **Step 3: Implement** yuqoridagi interfeyslar. `get_playable_topic(slug)` — `playable_topics().filter(id__startswith=prefix).first()` (o'zgarmaydi, endi `GameTopic` id'si).
- [ ] **Step 4: Run — PASS.** `cd backend && pytest apps/games apps/learning -q && ruff check .`
- [ ] **Step 5: Commit** — `feat(games): ommaviy API erkin mavzularni qo'llaydi`

---

### Task 3: Admin `game-topics` API va savollar endpointlari

**Files:**
- Modify: `backend/apps/games/admin_views.py`, `admin_serializers.py`, `admin_urls.py`
- Modify: `backend/openapi.yaml` (generatsiya), `frontend/src/lib/api/schema.ts` (generatsiya)
- Test: `backend/apps/games/tests/test_admin_api.py`, yangi `backend/apps/games/tests/test_admin_topics.py`

**Interfaces:**
- Produces (hammasi `IsEditor`, audit `target="game_topic"`):
  - `GET  /api/v1/admin/game-topics/?q=&grade=&kind=textbook|free&page=` → paginated `GameTopicAdmin[]` (operation_id `admin_game_topics_list`).
  - `POST /api/v1/admin/game-topics/` body `{title, grade, subject?: slug}` yoki `{chapter_id}` → 201 (yangi) / 200 (bo'lim uchun mavjud) (`admin_game_topics_create`).
  - `GET|PATCH|DELETE /api/v1/admin/game-topics/<uuid:id>/` (`admin_game_topics_retrieve/partial_update/destroy`). Darslik mavzusida `PATCH` → 400 `code="textbook_topic_readonly"`.
  - `GameTopicAdmin`: `id, kind, title, grade, subject {slug,title}|null, textbook {id,title}|null, chapter_id|null, chapter_position|null ("2.1"), page|null, is_active, question_count, active_question_count, playable, created_at`.
  - `TopicMixin.get_topic()` → `GameTopic`: avval `GameTopic.objects.filter(pk=id)`; yo'q bo'lsa `PdfBookChapter` topilsa — `GET` bo'sh ro'yxat qaytaradi (yaratmaydi), `POST/import/reorder` esa `GameTopic.for_chapter(chapter)` bilan yaratadi; ikkalasi ham yo'q → 404.

- [ ] **Step 1: Failing tests** (`test_admin_topics.py`)

```python
def test_create_free_topic(editor, catalog):
    r = editor.post(URL, {"title": "Poytaxtlar", "grade": 6}, format="json")
    assert r.status_code == 201 and r.json()["kind"] == "free" and r.json()["playable"] is False
def test_free_topic_validation(editor):
    r = editor.post(URL, {"title": "", "grade": 12}, format="json")
    assert r.status_code == 400 and set(r.json()["details"]) == {"title", "grade"}
def test_create_from_chapter_is_idempotent(editor, topics):
    chapter = topics.chapter(status="draft")
    a = editor.post(URL, {"chapter_id": str(chapter.pk)}, format="json")
    b = editor.post(URL, {"chapter_id": str(chapter.pk)}, format="json")
    assert (a.status_code, b.status_code) == (201, 200) and a.json()["id"] == b.json()["id"] == str(chapter.pk)
def test_list_filters(editor, topics, catalog): ...  # grade=6 → faqat 6-sinf (ikkala tur); kind=free; q
def test_patch_textbook_topic_rejected(editor, topics): ...  # 400 textbook_topic_readonly
def test_delete_cascades_questions(editor, catalog): ...
def test_student_forbidden(student): ...  # 403
def test_question_create_autocreates_topic_for_chapter(editor, topics):   # Review Focus 2
    chapter = topics.chapter()
    r = editor.post(f"/api/v1/admin/topics/{chapter.pk}/questions/", question_payload(), format="json")
    assert r.status_code == 201 and GameTopic.objects.filter(pk=chapter.pk).exists()
def test_question_list_for_chapter_without_topic_is_empty(editor, topics): ...  # 200 [] , GameTopic yaratilmaydi
```

- [ ] **Step 2: Run — FAIL.** `cd backend && pytest apps/games/tests/test_admin_topics.py -q`
- [ ] **Step 3: Implement** — `AdminViewSet` naqshi (`apps.content.admin_views`), `kind` filtr, `question_count` annotatsiyasi `Count(..., filter=...)`.
- [ ] **Step 4: Run — PASS.** `cd backend && pytest -q && ruff check . && ruff format --check .`
- [ ] **Step 5: Schema va tiplar.** Run: `make schema && make types`; `git diff --stat backend/openapi.yaml frontend/src/lib/api/schema.ts` — `game-topics` yo'llari va `GameTopic.kind` ko'rinadi.
- [ ] **Step 6: Commit** — `feat(games/admin): game-topics CRUD API`

---

### Task 4: Frontend admin infratuzilma — API, so'rovlar, marshrutlar, menyu, filtr va qaytish yordamchilari

**Files:**
- Modify: `frontend/src/lib/admin/api.ts`, `queries.ts`, `types.ts`, `routes.ts`
- Modify: `frontend/src/components/admin/admin-nav.ts` (+ test)
- Create: `frontend/src/lib/admin/game-topics.ts` (+ `game-topics.test.ts`)
- Create: `frontend/src/lib/admin/return-to.ts` (+ `return-to.test.ts`)

**Interfaces:**
- Produces:
  - `type AdminGameTopic = components["schemas"]["GameTopicAdmin"]`; `type GameTopicKind = "textbook" | "free"`.
  - `getAdminApi()`: `gameTopics(params: GameTopicListParams)`, `gameTopic(id)`, `createGameTopic(body: {title, grade, subject?} | {chapter_id})`, `updateGameTopic(id, patch)`, `deleteGameTopic(id)`.
  - `adminKeys.gameTopics(params)`, `adminKeys.gameTopic(id)`; `adminQueries.gameTopics(params)` (`placeholderData: previous`), `adminQueries.gameTopic(id)`.
  - `ADMIN_ROUTES.games = "/admin/oyinlar"`; `adminGameTopicPath(id: string, returnTo?: string): string` → `/admin/oyinlar/<id>?qaytish=<encoded>`.
  - `game-topics.ts`: `type GameTopicListParams = {search?, grade?, kind?, page?}`; `parseGameTopicParams(raw) / serializeGameTopicParams(p) / withGameTopicFilter(p, patch)` — `list-params.ts` (kutubxona) bilan bir xil semantika, URL kalitlari `q, sinf, tur (darslik|erkin), sahifa`.
  - `return-to.ts`: `safeAdminReturn(raw: string | null, fallback: string): string` — faqat `/` bilan boshlanib `//` bilan boshlanmaydigan, til prefiksidan keyin `/admin` ichidagi yo'llar.
  - Menyu: `key: "games"`, ikon `Gamepad2`, `textbooks` va `library` orasida emas — **`library` dan keyin**, `allowed: () => true`.

- [ ] **Step 1: Failing tests**

```ts
// return-to.test.ts  (Review Focus 3)
expect(safeAdminReturn("/admin/oyinlar?sinf=5", "/admin/oyinlar")).toBe("/admin/oyinlar?sinf=5");
expect(safeAdminReturn("https://evil.com", "/admin/oyinlar")).toBe("/admin/oyinlar");
expect(safeAdminReturn("//evil.com/admin", "/admin/oyinlar")).toBe("/admin/oyinlar");
expect(safeAdminReturn("/games", "/admin/oyinlar")).toBe("/admin/oyinlar");
expect(safeAdminReturn(null, "/admin/oyinlar")).toBe("/admin/oyinlar");
// game-topics.test.ts
expect(parseGameTopicParams(new URLSearchParams("sinf=5&tur=erkin&sahifa=2"))).toEqual({grade: 5, kind: "free", page: 2, search: undefined});
expect(parseGameTopicParams(new URLSearchParams("sinf=14&tur=x"))).toEqual({grade: undefined, kind: undefined, page: undefined, search: undefined});
expect(serializeGameTopicParams({grade: 5, kind: "textbook", page: 1})).toBe("sinf=5&tur=darslik");
// admin-nav.test.ts: adminNavFor("editor").map(i => i.key) includes "games" right after "library"
```

- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/lib/admin src/components/admin/admin-nav.test.ts`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS** (+ `npm run typecheck`).
- [ ] **Step 5: Commit** — `feat(admin): o'yin mavzulari API mijozi, marshrutlar va menyu`

---

### Task 5: `/admin/oyinlar` — ro'yxat sahifasi va «Yangi mavzu» oynasi

**Files:**
- Create: `frontend/src/app/[locale]/(admin)/admin/oyinlar/page.tsx`
- Create: `frontend/src/components/admin/games/GameTopicsView.tsx` (+ `.test.tsx`)
- Create: `frontend/src/components/admin/games/NewGameTopicDialog.tsx` (+ `.test.tsx`)
- Create: `frontend/src/components/admin/games/ChapterPicker.tsx` (sinf → darslik → bo'lim)
- Modify: i18n `admin.games.*` (4 til)

**Interfaces:**
- Consumes: Task 4 hammasi; `adminQueries.pdfBooks({grade})`, `adminQueries.pdfBook(id)` (mundarija), `adminQueries.subjects()`, `GradePicker`, `Dialog`, `SegmentedControl`, `Pagination`, `useDebouncedSearch`, `EmptyState`, `Skeleton`, `QueryError`, `PageHeader`.
- Produces: `GameTopicsView()` (props yo'q, URL'dan o'qiydi); `NewGameTopicDialog({open, onOpenChange})` — muvaffaqiyatda `router.push(adminGameTopicPath(id, currentListUrl))`.

**Dizayn:**
- Sarlavha «O'yinlar» + izoh («Sirli quti, Omad charxi va Arqon tortish uchun testlar») + o'ngda asosiy tugma «+ Yangi mavzu».
- Filtr paneli: sinf chiplari (Barchasi, 1…11, gorizontal scroll mobil'da), `SegmentedControl` tur (Hammasi / Darslik / Erkin), qidiruv (debounce). Hammasi URL'da.
- Desktop: jadval qatorlari to'liq bosiladigan havola (`<Link>` butun qatorda): Mavzu (nom + kichik matnda `bob 2.1 · 45-bet`) · Sinf · Manba (darslik nomi yoki «Erkin» `Badge`) · Savollar `12` + kichik «10 faol» · Holat `Badge` (yashil «O'ynaladi», sariq «Yana N ta savol kerak», kulrang «Yashirilgan»). Mobil (<640px): kartalar.
- Bo'sh holat: hech narsa yo'q → illyustrativ `EmptyState` + «Birinchi mavzuni qo'shing» tugmasi; filtr natijasiz → «Filtrlarni tozalash».
- Oyna: 1-qadam — ikki katta tanlov kartasi (ikon `BookOpen` «Darslik mavzusi», ikon `Sparkles` «Erkin mavzu», har birida bir qator izoh). 2-qadam (Darslik): `ChapterPicker` — sinf chiplari → darsliklar ro'yxati (muqova miniatyurasi bilan) → mundarija daraxti, allaqachon mavzusi borlari `Badge` «Bor · 12 savol». «← Orqaga» qadamlar orasida. 2-qadam (Erkin): Nom (autofocus), Sinf (`GradePicker`), Fan (`Select`, ixtiyoriy). Saqlash tugmasi yuborish paytida spinner; maydon xatolari `details` dan.

- [ ] **Step 1: Failing tests** (`GameTopicsView.test.tsx`, MSW/mock naqshi `LibraryView` testlaridagidek):
  - URL `?sinf=5&tur=erkin` bilan ochilganda API `gameTopics({grade: 5, kind: "free"})` chaqiriladi va «5» chip `aria-pressed=true`.
  - Sinf chipi bosilganda URL `sinf=7` ga o'zgaradi, `sahifa` tushib qoladi.
  - Qator havolasi `href` = `/admin/oyinlar/<id>?qaytish=%2Fadmin%2Foyinlar%3Fsinf%3D5%26tur%3Derkin`.
  - `NewGameTopicDialog.test.tsx`: erkin yo'l — nom bo'sh bo'lsa yuborilmaydi; muvaffaqiyatda `createGameTopic({title, grade})` va `router.push` yangi id bilan; darslik yo'li — bo'lim tanlanganda `createGameTopic({chapter_id})`.
- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/components/admin/games`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS** + `npm run typecheck && npm run lint`.
- [ ] **Step 5: Commit** — `feat(admin): O'yinlar ro'yxati va yangi mavzu oynasi`

---

### Task 6: `/admin/oyinlar/<id>` — mavzu sahifasi

**Files:**
- Create: `frontend/src/app/[locale]/(admin)/admin/oyinlar/[id]/page.tsx`
- Create: `frontend/src/components/admin/games/GameTopicView.tsx` (+ `.test.tsx`)
- Create: `frontend/src/components/admin/games/FreeTopicSettings.tsx`
- Modify: `frontend/src/components/admin/topic/QuestionsEditor.tsx` — faqat agar mutatsiyalardan keyin `adminKeys.gameTopic(id)` va `gameTopics` ham invalidatsiya qilinishi kerak bo'lsa (savollar soni yangilansin).

**Interfaces:**
- Consumes: Task 4 (`adminQueries.gameTopic`, `updateGameTopic`, `deleteGameTopic`, `safeAdminReturn`), `QuestionsEditor({topicId})`, `EditLayout`, `SaveBar`, `useUnsavedChangesGuard`, `LeaveDialog`, `ConfirmDialog`, `readerPath`, `adminTopicPath`, `gamesTopicPath` (ommaviy o'yin yo'li, `lib/utils/routes.ts` dagi mavjud helper).
- Produces: `GameTopicView({id})`.

**Dizayn:**
- Yuqorida non-yo'l `O'yinlar › <nom>` (birinchisi havola) va «← Orqaga» — `safeAdminReturn(searchParams.get("qaytish"), ADMIN_ROUTES.games)`.
- Sarlavha qatori: nom, ostida meta-chiplar (`6-sinf`, fan/darslik, holat `Badge`) va o'ngda «O'yinni sinab ko'rish» (yangi tab; o'ynab bo'lmasa `disabled` + tooltip «Kamida 8 faol savol kerak»).
- Desktop ikki ustun: chapda savollar (`QuestionsEditor`), o'ngda yopishqoq yon karta — erkin mavzuda `FreeTopicSettings` (nom, sinf, fan, «O'yinlarda ko'rsatish» switch, `SaveBar`, unsaved guard), darslik mavzusida ma'lumot kartasi (darslik, bob, bet) + «Darslik mavzusini ochish» (`adminTopicPath`) va «O'quvchi ko'rinishida». Pastda «Xavfli zona»: o'chirish (`ConfirmDialog`, matnda savollar soni). O'chirgach — qaytish manziliga.
- Tayyorlik indikatori yon kartada: progress bar `aktiv / 8` va «O'ynash uchun yana N ta savol».
- 404 → `EmptyState` + «O'yinlar ro'yxatiga qaytish».

- [ ] **Step 1: Failing tests** (`GameTopicView.test.tsx`):
  - `?qaytish=/admin/kitoblar/b1/mavzu/c1` bilan ochilganda «Orqaga» `href` shu yo'l; `?qaytish=https://x.y` → `/admin/oyinlar`.
  - Erkin mavzuda nomni o'zgartirib «Saqlash» → `updateGameTopic(id, {title})`; saqlanmagan holatda «Orqaga» bosilsa `LeaveDialog` chiqadi.
  - Darslik mavzusida sozlamalar formasi yo'q, «Darslik mavzusini ochish» havolasi bor.
  - `active_question_count < 8` → «O'yinni sinab ko'rish» `disabled`.
- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/components/admin/games/GameTopicView.test.tsx`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS** + typecheck, lint.
- [ ] **Step 5: Commit** — `feat(admin): o'yin mavzusi sahifasi (savollar, sozlamalar, qaytish)`

---

### Task 7: Darslik mavzu muharriri — Xulosa/Konspekt olib tashlanadi; o'quvchi panelida Xulosa yashiriladi

**Files:**
- Modify: `frontend/src/components/admin/topic/TopicMaterialsView.tsx`
- Create: `frontend/src/components/admin/topic/GameTestsTab.tsx`
- Delete: `frontend/src/components/admin/topic/SummaryEditor.tsx`, `SummaryEditor.test.tsx`, `SummaryBlockCard.tsx` (va faqat ular ishlatadigan helperlar — `grep` bilan tekshiring; `lib/topic-materials/blocks.ts` o'quvchi tomonda ishlatilmasa ham o'chirilmaydi, agar boshqa joyda import bo'lsa)
- Modify: `frontend/src/components/topic/TopicPanel.tsx` (`TOPIC_TABS` dan `summary` olib tashlanadi; standart tab `slides`)
- Test: `frontend/src/components/admin/topic/TopicMaterialsView.test.tsx` (yangi), mavjud `TopicPanel` testlari

**Interfaces:**
- Consumes: `adminQueries.topicQuestions(topicId)` (soni uchun), `getAdminApi().createGameTopic({chapter_id})`, `adminGameTopicPath`.
- Produces: `TOPIC_EDITOR_TABS = ["main", "slides", "games"] as const`, standart `"slides"`.

**Dizayn:** «O'yin testlari» tabi — kenglikdagi karta: chapda katta raqam (savollar soni) va holat matni («O'ynaladi» / «Yana N ta savol kerak»), uchala o'yin ikonkalari (`GameIcon`) qatori, o'ngda asosiy tugma «O'yinlar sahifasida tahrirlash →». Tugma `createGameTopic({chapter_id: topicId})` (idempotent) kutadi, keyin `adminGameTopicPath(topicId, <joriy sahifa>)` ga o'tadi; kutish paytida spinner.

- [ ] **Step 1: Failing tests:** tablar ro'yxati aynan `Asosiy, Taqdimot, O'yin testlari`; «O'yinlar sahifasida tahrirlash» bosilganda `createGameTopic({chapter_id: "c1"})` va `router.push("/admin/oyinlar/c1?qaytish=%2Fadmin%2Fkitoblar%2Fb1%2Fmavzu%2Fc1")`. `TopicPanel`: «Xulosa» tabi yo'q.
- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/components/admin/topic src/components/topic`
- [ ] **Step 3: Implement**, o'chirishlar, ishlatilmay qolgan i18n kalitlarini olib tashlash (`admin.topic.tabs.summary`, `admin.topic.tabs.notes`, `admin.topic.soon.notes`, `admin.topic.summary.*`, `topic.tabs.summary`, `topic.summary.*` — o'quvchi «Xulosa» endi ko'rinmasa).
- [ ] **Step 4: Run — PASS** + `npm run typecheck && npm run lint`.
- [ ] **Step 5: Commit** — `feat(admin/topic): Xulosa va Konspekt tablari olib tashlandi, O'yin testlari havolasi`

---

### Task 8: O'yinlar — taymersiz savollar, Omad charxida savol modalda

**Files:**
- Modify: `frontend/src/components/games/useQuestionRound.ts`, `AnswerFeedback.tsx`, `BoxGame.tsx`, `WheelGame.tsx`, `RopeGame.tsx` (faqat `seconds` argumentini olib tashlash), `GameSetupStep.tsx`, `TimeBar.tsx` (faqat Arqonda ishlatiladigan `formatClock`, `useCountdownBeep` qoladi; `TimeBar` komponenti ishlatilmasa o'chiriladi)
- Modify: `frontend/src/lib/games/config.ts` (`SECONDS_PER_QUESTION`, `estimateMinutes`, `SECONDS_OVERHEAD` o'chiriladi)
- Modify: `frontend/src/lib/games/games-logic.test.ts`, `GameStartModal.test.tsx`, `frontend/e2e/games.spec.ts`
- Create: `frontend/src/components/games/useQuestionRound.test.tsx`

**Interfaces:**
- Produces: `useQuestionRound({question, onResolved, keyMap?, disabled?})` — `seconds` yo'q; `RoundOutcome = {kind: "answered"; correct; selected; correctOptionId}`; qaytaradi `{outcome, error, choose, stateOf, correctIndex, locked}` (`remaining` yo'q).
- `WheelGame`: charx to'xtagach `WheelQuestion` va `BonusCard` `GameDialog` ichida (`labelledBy`, Sirli quti savoli kabi `underBanner` rejimida — ovoz tugmasi va chiqish ishlaydi); yon panelda faqat «Charxni aylantiring» / «Aylanmoqda…» holati qoladi.

**Dizayn:** Charx modali Sirli quti modali bilan bir xil o'lcham va animatsiya (`game-anim-pop-in`), tepada jamoa rangidagi chiziq (taymer o'rnida statik `--team` rangli 5px chiziq), sektor va ball chiplari sarlavha ustida. Sozlash oynasida «~N daqiqa» o'rniga hech narsa — savollar soni chiplari qoladi.

- [ ] **Step 1: Failing tests**
  - `useQuestionRound.test.tsx`: `vi.useFakeTimers()`; 10 daqiqa `advanceTimersByTime` → `outcome === null`, `onResolved` chaqirilmagan; `choose(1)` (mock `check` → correct) → `outcome.kind === "answered"`.
  - `GameStartModal.test.tsx`: «daqiqa»/«soniya» matni yo'q.
  - e2e `games.spec.ts`: taymer kutishga tayangan qadamlar olib tashlanadi; Omad charxida aylantirgandan keyin `getByRole("dialog")` ichida `wheel-question` ko'rinadi.
- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/components/games src/lib/games`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS** + typecheck, lint.
- [ ] **Step 5: Commit** — `feat(games): savol taymeri olib tashlandi, Omad charxi savoli modalda`

---

### Task 9: Savol rasmi lightbox'i (uchala o'yin) va Arqonda pauza

**Files:**
- Create: `frontend/src/components/games/QuestionImage.tsx` (+ `.test.tsx`)
- Modify: `BoxGame.tsx`, `WheelGame.tsx`, `RopeGame.tsx` (inline `<img>` → `QuestionImage`)
- Modify: `frontend/src/stores/game.store.ts` — `pauseRope()`, `resumeRope()`; `RopeState` ga `pausedAt: number | null`
- Modify: `useQuestionRound.ts` — `disabled` allaqachon bor: rasm ochiq bo'lsa klaviatura o'chiriladi (yangi kontekst yoki prop orqali)
- Create: `frontend/src/components/games/ImageZoomContext.tsx` — `useImageZoomOpen(): boolean` (o'yin sahnasi bilishi uchun)

**Interfaces:**
- Produces:
  - `QuestionImage({src, className}: {src: string; className?: string})` — `<button aria-label={t("games.play.image.open")}>` ichida `<img>` + burchakda `Maximize2` ikon; bosilganda native `<dialog>` `showModal()` — rasm `max-h-[90vh] max-w-[92vw] object-contain`, qora 80% fon, yopish tugmasi (`X`, `aria-label` «Yopish»), Esc va fon bosilishi yopadi, yopilgach fokus tugmaga qaytadi. Ochilish animatsiyasi `prefers-reduced-motion` da o'chadi.
  - `ImageZoomProvider` / `useImageZoomOpen()`; `GameShell` provider bilan o'raladi.
  - `useGameStore.pauseRope()`: `pausedAt = Date.now()`; `resumeRope()`: `endsAt += Date.now() - pausedAt; pausedAt = null`. `RopeGame` `useRemaining(..., running: !finished && !rope.pausedAt)`; `QuestionImage` ochilganda/yopilganda Arqon sahnasida pause/resume chaqiriladi.
- `GameDialog` ichida ichma-ich `<dialog>` — `showModal()` top-layer'da yuqorida turadi (alohida z-index kerak emas).

- [ ] **Step 1: Failing tests** (Review Focus 5)
  - `QuestionImage.test.tsx`: tugma bosilsa `dialog[open]` va katta `<img src>`; Esc → yopiladi, fokus tugmaga qaytadi.
  - `game.store` testi (`games-logic.test.ts`): `pauseRope()` → 5 s o'tadi → `resumeRope()` → `endsAt` 5000 ms ga surilgan.
  - Box sahnasi testi (yoki `useQuestionRound` + kontekst): rasm ochiq paytda `keydown "1"` → `check` chaqirilmaydi.
- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/components/games src/lib/games`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS** + typecheck, lint.
- [ ] **Step 5: Commit** — `feat(games): savol rasmi modalda kattalashadi, Arqonda pauza`

---

### Task 10: Ommaviy `/games` — erkin mavzular kartasi

**Files:**
- Modify: `frontend/src/components/games/GameTopicCard.tsx`, `TopicGamesBlock.tsx` (tip o'zgarishi), `GamesView.tsx` (agar darslik bo'yicha guruhlasa)
- Test: `frontend/src/components/games/GameTopicCard.test.tsx` (yangi)

**Interfaces:**
- Consumes: Task 3 dan generatsiya qilingan `GameTopic` tipi (`kind`, nullable `textbook`, `subject`).

**Dizayn:** Erkin mavzu kartasida darslik qatori o'rniga `Sparkles` ikonli «Erkin mavzu» yorlig'i; fan bo'lsa fan chipi, bo'lmasa sinf chipi. Qolgan karta (o'yin tugmalari) o'zgarmaydi.

- [ ] **Step 1: Failing test:** `textbook: null, subject: null, kind: "free"` bilan karta xatosiz chiziladi va «Erkin mavzu» matni bor; darslik mavzusi kartasi avvalgidek darslik nomini ko'rsatadi.
- [ ] **Step 2: Run — FAIL.** `cd frontend && npx vitest run src/components/games/GameTopicCard.test.tsx`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS** + typecheck.
- [ ] **Step 5: Commit** — `feat(games): erkin mavzular ommaviy ro'yxatda`

---

### Task 11: i18n tekshiruvi, e2e, README, vizual ko'rik va DoD

**Files:**
- Modify: `frontend/src/lib/i18n/messages/{uz,uz-Cyrl,ru,en}.json` (kalitlar to'liqligi)
- Modify: `frontend/e2e/admin.spec.ts` (O'yinlar oqimi), `README.md`

- [ ] **Step 1: e2e ssenariy** (`admin.spec.ts`): admin → menyu «O'yinlar» → «Yangi mavzu» → Erkin → «Poytaxtlar», 6-sinf → mavzu sahifasi → 8 ta savol (import orqali) → «O'yinni sinab ko'rish» yoqiladi → «Orqaga» → ro'yxat `?sinf=6` filtri saqlangan.
- [ ] **Step 2: Vizual ko'rik:** dev server'da (`make dev`, PID yozib olinadi) Playwright MCP bilan skrinshotlar: `/admin/oyinlar` (yorug', qorong'i, 360px), yangi mavzu oynasining ikki yo'li, mavzu sahifasi (erkin va darslik), darslik mavzu muharriri «O'yin testlari» tabi, Omad charxi savol modali, rasm lightbox'i. Topilgan vizual nuqsonlar shu taskda tuzatiladi. Server PID bo'yicha to'xtatiladi.
- [ ] **Step 3: DoD:**

Run: `cd backend && ruff check . && ruff format --check . && pytest -q`
Run: `make schema && make types && git diff --exit-code backend/openapi.yaml frontend/src/lib/api/schema.ts`
Run: `cd frontend && npm install && npm run typecheck && npm run lint && npm test && npm run build`
Run: `make smoke`
Expected: hammasi yashil.

- [ ] **Step 4: README** — admin «O'yinlar» bo'limi, erkin mavzular va taymersiz o'yinlar haqida qisqa bo'lim.
- [ ] **Step 5: Commit** — `docs: O'yinlar bo'limi; e2e va i18n`
