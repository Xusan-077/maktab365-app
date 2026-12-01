# Admin «O'yinlar» sahifasi, erkin o'yin mavzulari va o'yinlarda taymersiz savollar

Sana: 2026-12-01 · Holat: tasdiqlangan

## Maqsad va sabab

O'yin testlari hozir faqat darslik mavzusi (mundarija bo'limi) ichida, mavzu muharririning
«Testlar» tabida tahrirlanadi. Admin o'yin testlarini **bitta joyda** boshqarishi, **sinf bo'yicha**
topishi va **darslikka bog'liq bo'lmagan** mavzular bo'yicha ham o'yin qo'sha olishi kerak
(masalan, «Poytaxtlar»). O'yinlarning o'zida esa savol bosim ostida emas, sinfda bemalol
muhokama qilinadigan bo'lishi kerak — shuning uchun savol taymeri olib tashlanadi.

## Maqsadlar

1. Admin menyusida yangi **«O'yinlar»** bo'limi (`/admin/oyinlar`): o'yin mavzulari ro'yxati,
   sinf / tur / qidiruv filtrlari.
2. Yangi o'yin mavzusi ikki turda:
   - **Darslik mavzusi** — sinf → darslik → mundarija bo'limi tanlanadi;
   - **Erkin mavzu** — admin nom, sinf va (ixtiyoriy) fanni o'zi kiritadi.
3. Har bir mavzu sahifasida savollar tahriri (hozirgi `QuestionsEditor`: 4 variant, 1 to'g'ri,
   rasm, qiyinlik, tartib, import) — rasm qo'shish shu yerda ham ishlaydi.
4. Darslik mavzu muharriri (`/admin/kitoblar/<id>/mavzu/<mavzuId>`): **Xulosa** va **Konspekt**
   tablari olib tashlanadi. Qoladi: **Asosiy | Taqdimot | O'yin testlari**, oxirgisi —
   savollar soni va «O'yinlar sahifasida tahrirlash →» havolasi (tahrir faqat bitta joyda).
5. O'yinlar (Sirli quti, Omad charxi, Arqon tortish):
   - Sirli quti va Omad charxida **savol taymeri yo'q** — savol javob berilguncha turadi;
   - Omad charxida savol charx to'xtagach **modalda** ochiladi (Sirli qutidagidek);
   - savol rasmini bosganda u **modalda katta** ochiladi (uchala o'yinda);
   - Arqon tortish: umumiy **3:00 taymer qoladi** (foydalanuvchi qarori), savol taymeri yo'q (hozirgidek).
6. Admin bo'limlari orasida o'tish va qaytish qulay: qaytganda filtrlar va joy saqlanadi,
   qayerdan kelgan bo'lsa (ro'yxat yoki darslik mavzusi) — o'sha yerga qaytadi.

## Maqsad emas

- Yangi o'yin turlari yoki o'yin qoidalarini o'zgartirish (taymerdan tashqari).
- Ustoz (`/ustoz`) viktorinalari (`apps/quizzes`) — tegilmaydi.
- Xulosa ma'lumotlarini bazadan o'chirish: backend xulosa API va jadvali joyida qoladi,
  faqat admin muharriri va o'quvchi ko'rinishidagi tab yashiriladi (qaytarish oson bo'lsin).
- O'quvchining shaxsiy «Konspekt» yozuvlari (o'quvchi panelidagi lokal yozuvlar) — tegilmaydi;
  olib tashlanadigani faqat admin'dagi bo'sh «Konspekt» tabi.

## Anti-maqsadlar (texnik ishlasa ham muvaffaqiyatsizlik)

- Mavjud o'yin havolalari (`/games/<slug>/...`) yoki mavzu ichidagi «O'yinlar» bloki buzilishi.
- Mavjud savollar yo'qolishi yoki boshqa mavzuga o'tib qolishi.
- Bitta savolni ikki joyda tahrirlash imkoni (chalkashlik).

## Cheklovlar

- `backend/openapi.yaml` — yagona manba; o'zgarishdan keyin `make schema && make types`.
- Xato formati, `snake_case`, `/api/v1` — loyiha konventsiyalari.
- Definition of Done: `ruff`, `pytest`, frontend `typecheck/lint/test/build`, README.

## Yondashuvlar

1. **Yangi `GameTopic` modeli — barcha savollar shunga bog'lanadi.** *(Tanlandi)*
   Bitta turdagi mavzu bilan o'yinlar, admin va qidiruv ishlaydi. Migratsiya kattaroq.
2. Savolning ikki ixtiyoriy egasi (darslik bo'limi yoki erkin mavzu). Migratsiya kichik, lekin
   hamma joyda ikki tarmoqli kod — xatoga moyil. Rad etildi.
3. Erkin o'yinlar uchun «soxta darslik» — kutubxona va qidiruvni ifloslaydi. Rad etildi.

## Dizayn

### Backend (`apps/games`)

**Model `GameTopic(UUIDModel, TimeStampedModel)`:**

| Maydon     | Tur                                                         | Izoh                                 |
| ---------- | ----------------------------------------------------------- | ------------------------------------ |
| `chapter`  | OneToOne → `PdfBookChapter`, null, `CASCADE`                | bor bo'lsa — darslik mavzusi         |
| `title`    | CharField(200), blank                                       | erkin mavzu nomi                     |
| `grade`    | PositiveSmallInteger (1–11), null                           | erkin mavzu sinfi                    |
| `subject`  | FK → `Subject`, null, `SET_NULL`                            | erkin mavzu fani (ixtiyoriy)         |
| `is_active`| Bool, default True                                          | erkin mavzuni o'yinlardan yashirish  |

- Qoida (CheckConstraint + `clean`): yoki `chapter` bor (`title`, `grade`, `subject` bo'sh), yoki
  erkin mavzu — `title` bo'sh emas va `grade` majburiy.
- Darslik mavzusida nom, sinf, fan, darslik — **bo'limdan va kitobdan** olinadi (nusxa saqlanmaydi,
  bo'lim nomi o'zgarsa o'yinda ham o'zgaradi).
- **Id qoidasi:** darslik mavzusining `GameTopic.pk` = `chapter.pk`. Shu tufayli mavjud slug'lar
  (`<nom>-<id'ning 12 hex boshi>`), frontend `gameTopicSlug(chapterId)` va admin
  `topics/<topic_id>/questions/` yo'llari o'zgarishsiz ishlaydi.
- `Question.topic` → FK `GameTopic` (`CASCADE`). `GameSession.topic` → FK `GameTopic` (`SET_NULL`).

**Migratsiya (ma'lumotni saqlaydi):** savoli yoki sessiyasi bor har bir `PdfBookChapter` uchun
`GameTopic(id=chapter.id, chapter=chapter)` yaratiladi (RunPython, FK almashtirishdan **oldin**);
`Question.topic_id` va `GameSession.topic_id` qiymatlari o'zgarmaydi (id'lar bir xil), faqat FK
maqsadi almashtiriladi. Teskari migratsiya ham yoziladi. Migratsiya testi: eski savollar va sessiyalar yangi mavzuga bog'langanini tekshiradi.

**Ommaviy API (`/api/v1/games/...`):**
- O'ynaladigan mavzu: faol savollar ≥ `GAMES_MIN_QUESTIONS` **va**
  (darslik mavzusi bo'lsa — kitob nashr qilingan; erkin bo'lsa — `is_active`).
- `GameTopicSerializer`: `grade`, `subject`, `textbook` **nullable** bo'ladi (erkin mavzuda
  `textbook: null`, fan bo'lmasa `subject: null`). Qo'shiladi: `kind: "textbook" | "free"`.
- Filtrlar: `grade` va `subject` ikkala turga ham ishlaydi (erkin mavzuda o'z maydonlari),
  qidiruv erkin mavzu nomida ham.
- Tartib: sinf → fan → darslik → bo'lim tartibi; erkin mavzular o'z sinfi ichida, nom bo'yicha.

**Admin API (`/api/v1/admin/game-topics/`, `IsEditor`, audit yoziladi):**
- `GET` ro'yxat: `q`, `grade`, `kind`, `page`; har qatorda `question_count`,
  `active_question_count`, `playable` (bool), darslik mavzusi bo'lsa `textbook {id, title}` va
  `chapter_id`.
- `POST`: erkin — `{title, grade, subject?}`; darslik — `{chapter_id}` (shu bo'lim uchun mavzu
  allaqachon bo'lsa — mavjudini qaytaradi, 200).
- `GET/PATCH/DELETE /<id>/`: erkin mavzuda `title/grade/subject/is_active` tahrirlanadi;
  darslik mavzusida `PATCH` hech narsani o'zgartirmaydi (nomi va sinfi darslikda tahrirlanadi,
  ko'rinishi kitob nashri bilan boshqariladi). `DELETE` savollarni ham o'chiradi (tasdiq oynasi
  frontendda).
- Savollar endpointlari (`topics/<topic_id>/questions/...`, `questions/<id>/`) — o'zgarmaydi,
  faqat `topic_id` endi `GameTopic` id'si. Darslik bo'limi id'si bilan murojaat qilinganda va
  `GameTopic` hali yo'q bo'lsa, savol qo'shish (`POST`, `import`) uni avtomatik yaratadi
  (hozirgi xatti-harakat saqlanadi).

### Frontend — admin

- **Menyu:** «O'yinlar» (ikon `Gamepad2`), `textbooks` va `library` dan keyin.
  `ADMIN_ROUTES.games = /admin/oyinlar`, `adminGameTopicPath(id) = /admin/oyinlar/<id>`.
- **Ro'yxat sahifasi** `/admin/oyinlar`:
  - Filtrlar URL'da (`?sinf=5&tur=erkin&q=...&sahifa=2`) — orqaga qaytganda saqlanadi
    (kutubxonadagi `list-params` naqshi kabi).
  - Jadval: Mavzu · Sinf · Manba (darslik nomi yoki «Erkin mavzu» belgisi) · Savollar
    (`12 / faol 10`) · Holat («O'ynaladi» / «Kamida 8 savol kerak» / «Yashirilgan»).
  - «+ Yangi mavzu» → oyna, 1-qadam: tur tanlash (ikki katta karta).
    - Darslik: Sinf → Darslik (shu sinfdagilar) → Mundarija bo'limi (bob/bo'lim daraxti;
      allaqachon o'yin mavzusi borlari «bor» belgisi bilan, tanlansa — o'shanga o'tadi).
    - Erkin: Nom, Sinf, Fan (ixtiyoriy).
    - Saqlangach — darhol mavzu sahifasiga o'tadi.
- **Mavzu sahifasi** `/admin/oyinlar/<id>`:
  - Yuqorida non-yo'l: `O'yinlar › <mavzu>`; «← Orqaga» — kelgan joyga (pastda).
  - Erkin mavzu: sozlamalar kartasi (nom, sinf, fan, faol) — mavjud `SaveBar` va
    saqlanmagan o'zgarishlar ogohlantirishi (`useUnsavedChangesGuard`, `LeaveDialog`) bilan.
  - Darslik mavzusi: ma'lumot kartasi (darslik, bob, bet) + «Darslik mavzusini ochish» va
    «O'quvchi ko'rinishida ochish» havolalari.
  - Savollar: mavjud `QuestionsEditor` (rasm yuklash, import, tartib) — o'zgarishsiz qayta ishlatiladi.
  - «O'yinni sinab ko'rish» tugmasi (o'ynaladigan bo'lsa) — ommaviy o'yin sahifasini yangi tabda ochadi.
  - Xavfli zona: mavzuni o'chirish (tasdiq oynasi, savollar soni ko'rsatiladi).
- **Qaytish qoidasi:** havolalar `?qaytish=<yo'l>` parametrini uzatadi (faqat `/admin/...` ichidagi
  nisbiy yo'llar qabul qilinadi). Ro'yxatdan kelinsa — filtrlar bilan ro'yxatga, darslik mavzu
  muharriridan kelinsa — o'sha mavzuga qaytadi. Parametr bo'lmasa — `/admin/oyinlar`.
- **Darslik mavzu muharriri:** tablar `Asosiy | Taqdimot | O'yin testlari`; standart tab —
  `Taqdimot`. «O'yin testlari» tabi: savollar soni, o'ynaladimi, va «O'yinlar sahifasida
  tahrirlash →» tugmasi (`/admin/oyinlar/<bo'lim id>?qaytish=<shu sahifa>`; mavzu yo'q bo'lsa
  avval `POST {chapter_id}` bilan yaratiladi). `SummaryEditor`, `SummaryBlockCard` va ularning
  testlari, `soon.notes` matni o'chiriladi.

### Frontend — o'quvchi va o'yinlar

- O'quvchi mavzu paneli (`TopicPanel`): «Xulosa» tabi yashiriladi (admin endi tahrirlay olmaydi).
  «Taqdimot», «Konspekt» (shaxsiy yozuvlar), «Test» qoladi.
- `/games` ro'yxati: erkin mavzular ham chiqadi; kartada darslik nomi o'rniga «Erkin mavzu»
  (yoki fan nomi). Sinf filtri ikkala turga ishlaydi.
- **Taymer:** `useQuestionRound` dan savol taymeri va `timeout` natijasi olib tashlanadi
  (`seconds` parametri ham). Sirli quti va Omad charxidagi `TimeBar`, charxdagi soniya
  ko'rsatkichi va signal tovushi olib tashlanadi. O'yin sozlash oynasidagi «~N daqiqa» va
  «har savolga 30 soniya» matnlari olib tashlanadi. Arqon tortishning 3:00 taymeri — o'zgarishsiz.
- **Omad charxi:** charx to'xtagach savol `GameDialog` modalida (Sirli quti savoli kabi) ochiladi;
  javobdan keyin «Keyingisi» modalni yopadi va navbat o'tadi. Bonus sektori ham modalda.
- **Rasm modali:** yangi `QuestionImage` komponenti — rasm kichik ko'rinishda, «kattalashtirish»
  belgisi bilan; bosilganda yoki Enter/Space — to'liq ekranli modal (native `<dialog>`, Esc va fon
  bosilganda yopiladi, fokus rasm tugmasiga qaytadi). Uchala o'yinda ishlatiladi. Rasm modali
  ochiq paytda 1–4 / A–D klaviatura javoblari ishlamaydi. Arqon tortishda rasm modali butun
  ekranni yopadi (ikkinchi jamoa ham kutadi), shuning uchun 3:00 taymer modal ochiq paytda
  **pauza qilinadi** — hech bir jamoa vaqt yo'qotmaydi.

### Dizayn sifati (frontend)

Foydalanuvchi frontend dizayniga alohida e'tibor so'radi. Har bir yangi ekran mavjud dizayn
tokenlari (`globals.css`, `--color-game-*`, admin komponentlari) asosida, yorug' va qorong'i
rejimda, mobil (360px) va desktopda tekshiriladi. Bo'sh holatlar (savol yo'q, mavzu yo'q, filtr
natijasiz), yuklanish skeletlari, xato holatlari va fokus/klaviatura yo'llari har bir ekranda
loyihalanadi. Amalga oshirishda brauzerda skrinshot bilan ko'rib chiqiladi.

### i18n

Yangi matnlar `uz`, `uz-Cyrl`, `ru`, `en` fayllariga qo'shiladi; olib tashlangan kalitlar
(`admin.topic.tabs.summary/notes`, `soon.notes`, taymer matnlari) tozalanadi.

## Builder uchun qoldirilgan

- Jadval va oynaning aniq vizual tafsilotlari — mavjud admin komponentlari (`LibraryView`,
  `Tabs`, `Dialog`, `EditLayout`) uslubida.
- Admin ro'yxatining sahifalash hajmi — kutubxona ro'yxati bilan bir xil.
- Testlar: backend (model qoidasi, migratsiya, ommaviy filtrlar, admin CRUD, ruxsatlar),
  frontend (filtr ↔ URL, qaytish parametri xavfsizligi, rasm modali, taymersiz raund),
  e2e `games.spec.ts` taymer qadamlarini yangilash.

## Qarorlar (kim qildi)

- Foydalanuvchi: alohida «O'yinlar» sahifasi; erkin mavzular; Xulosa va Konspekt admin'dan
  olib tashlanadi; testlar faqat O'yinlar sahifasida tahrirlanadi (A); `GameTopic` modeli;
  Sirli quti va Omad charxida taymer yo'q; Omad charxida savol modalda; rasm modalda;
  Arqon tortishda 3:00 qoladi.
- Claude: darslik mavzusida `GameTopic.pk = chapter.pk` (havolalar buzilmasin); xulosa
  ma'lumotlari bazada qoladi; o'quvchi panelida «Xulosa» tabi yashiriladi, «Konspekt» qoladi;
  erkin mavzuda fan ixtiyoriy, sinf majburiy; `?qaytish=` orqali qaytish; Omad charxida
  bonus sektori ham modalda; Arqon tortishda rasm modali ochiq paytda 3:00 pauza qilinadi.
