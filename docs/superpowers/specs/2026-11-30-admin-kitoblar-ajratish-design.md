# Admin: darsliklar va Kutubxonani ajratish, tahrirlash UX'i

Sana: 2026-11-30 · Holat: tasdiq kutilmoqda

## Nima uchun

Admin panelda maktab darsliklari (`PdfBook`) va Kutubxona kitoblari (`Book`) bitta «Kutubxona»
ro'yxatida aralashgan, filtrlari kam. Tahrirlash sahifalarida (ayniqsa darslik) ma'lumot
o'zgartirish chalkash: bir nechta «Saqlash», saqlanmagan o'zgarishlar jimgina yo'qoladi.
Maqsad — har tur o'z sahifasida, o'z filtrlari bilan; tahrirlash esa bitta aniq oqim.

## Maqsadlar

1. Admin menyusida ikki band: **«Maktab darsliklari»** (`/admin/kitoblar`) va **«Kutubxona»** (`/admin/kutubxona`).
2. Har ro'yxatning o'z filtrlari, URL'da saqlanadi (sahifa yangilansa/ulashilsa filtr qoladi).
3. Ikkala tahrir sahifasi bir xil tuzilish: chapda bitta forma + bitta «Saqlash», o'ngda darhol bajariladigan amallar.
4. Saqlanmagan o'zgarish hech qachon jimgina yo'qolmaydi.

## Maqsad emas

- Ochiq saytdagi `/darsliklar` va `/kutubxona` (allaqachon alohida) — tegilmaydi.
- Yaratish oqimlari (`PdfBookWizard`, `LibraryCreateView`), ommaviy yuklash, mavzu materiallari sahifasi — o'zgarmaydi
  (faqat havolalar to'g'ri bo'limga olib borishi tekshiriladi).
- Yangi maydon/model qo'shilmaydi.

## Anti-maqsadlar (texnik ishlasa ham muvaffaqiyatsizlik)

- Bitta saqlashda yarim ma'lumot saqlanib, foydalanuvchi buni bilmay qolsa.
- Fayl yuklash/nashr kabi amal «Saqlash» bosilmaguncha kutib tursa (ular darhol bo'lishi kerak).
- Polling yoki boshqa amal (nashr, fayl almashtirish) yozilayotgan formani qayta o'rnatib yuborsa.

## Yondashuvlar

- **A. Bitta forma, bitta «Saqlash» + o'ng ustunda darhol amallar** — TANLANDI. Chalkashlikni butunlay yo'qotadi, ikki tahrir sahifasi bir xil bo'ladi.
- B. Tablar (Ma'lumot | Mundarija | Fayl va muqova | Sozlamalar), har tab o'zi saqlanadi — ixchamroq, lekin saqlash bo'lak-bo'lak qoladi.
- C. Minimal tuzatish (yo'qolish xatosi + ogohlantirish + tartib) — tez, lekin 3 ta «Saqlash» qoladi.

## Dizayn

### 1. Ro'yxatlar

**Admin menyusi** (`components/admin/admin-nav.ts`): `library` bandi ikkiga bo'linadi —
`textbooks` → `ADMIN_ROUTES.pdfBooks` (ikonka `BookOpen`), `library` → `ADMIN_ROUTES.library` (`BookMarked`).
`isActive` endi alohida: `/admin/kitoblar/**` — darsliklar, `/admin/kutubxona/**` — Kutubxona.

**Maktab darsliklari** (`PdfBooksView`, mavjud): qidiruv, sinf, fan, holat filtrlari bor. Qo'shiladi:
- til filtri (uz/ru/en): backend `pdf_admin_views.py` list'i hozir faqat `grade/subject/status` ni qabul qiladi — `language` qo'shiladi;
- filtrlar URL'da (`?q=&sinf=&fan=&holat=&til=&bet=`), `lib/admin/list-params.ts` uslubida;
- sarlavhada «Yangi darslik» va «Ommaviy yuklash».

**Kutubxona** (`LibraryView`): faqat `Book`. Manba `GET /api/v1/admin/books/` (`BookAdminViewSet`, bazada
sahifalash). Filtrlar: qidiruv (nom/muallif — mavjud `search_fields`), tur (`type`, tablar sifatida qoladi;
«Maktab darsliklari» tizim turi tablardan chiqariladi), sinf (`grade` — yangi, `grade_level`), til
(`language` — yangi), holat (`published=true|false`). URL'da (`?q=&tur=&sinf=&til=&holat=&bet=`).
Sarlavhada «Yangi kitob» va «Turlar».

**Backend:**
- `BookAdminViewSet.get_queryset` ga `grade` (1..11) va `language` (uz|ru|en) filtrlari, `@extend_schema` parametrlari bilan.
- `AdminLibraryView` (`admin_library.py`, `GET admin/library/`) va uning testlari olib tashlanadi; frontend `getAdminLibraryApi().list` `admin/books/` ga o'tadi.
- `make schema && make types`.

### 2. Tahrir sahifasi (ikkala tur uchun bir xil)

```
← Maktab darsliklari                                  [Qoralama]
Algebra 9-sinf
┌───────────────────────────────┐ ┌──────────────────────┐
│ Asosiy ma'lumot               │ │ Holat                │
│  nom (uz/ru/en), sinf, fan,   │ │  Qoralama · [Nashr]  │
│  til                          │ ├──────────────────────┤
├───────────────────────────────┤ │ PDF fayl             │
│ Muqova  (auto/1-bet/rasm)     │ │  240 bet · 12 MB     │
├───────────────────────────────┤ │  [Almashtirish]      │
│ Tavsif                        │ │  Matn qatlami / OCR  │
├───────────────────────────────┤ ├──────────────────────┤
│ Mundarija                     │ │ Yuklab olish · Nusxa │
│  ...                          │ │ Oldindan ko'rish     │
└───────────────────────────────┘ ├──────────────────────┤
                                  │ Xavfli zona          │
                                  │  [O'chirish]         │
                                  └──────────────────────┘
━━ 3 ta o'zgarish saqlanmagan      [Bekor qilish] [Saqlash] ━━
```

**Chap ustun — bitta forma** (react-hook-form, bitta `useForm`):
- Darslik: nom (LocalizedFields), sinf, fan (sinf o'zgarsa fan tekshiruvi — mavjud mantiq), til, muqova (`CoverPicker`), tavsif, mundarija (`BookDetailsFields`/`ChaptersEditor`).
- Kutubxona: nom, muallif, tur, o'qish rejimi, sinf, til, muqova, tavsif, mundarija (`LibraryDetailsForm` maydonlari).
- Muqova formaning bir qismi: tanlov formada turadi, saqlashda yuboriladi.

**Saqlash tartibi** (bitta `save` mutatsiyasi):
1. Mijoz tekshiruvi (yup + `chapterProblems`); xato bo'lsa birinchi xatoli maydonga scroll + fokus, hech narsa yuborilmaydi.
2. Maydonlar + mundarija — bitta `PATCH` (o'zgargan qismlar).
3. Muqova o'zgargan bo'lsa — keyin `applyCover` (darslik) / kitob muqova API'si.
4. Muvaffaqiyat: toast «Saqlandi», forma yangi server qiymatlariga `reset` qilinadi (dirty = 0).
5. 2-qadam xatosi: hech narsa saqlanmagan, maydon xatolari formaga (`details` → `setError`), umumiy xato panel ustida.
   3-qadam xatosi: ma'lumot saqlangan, muqova yo'q — aniq xabar «Ma'lumot saqlandi, muqova saqlanmadi: …», muqova tanlovi dirty qoladi (qayta «Saqlash» faqat muqovani yuboradi).

**Pastki yopishqoq panel** (`components/admin/SaveBar.tsx`, yangi): faqat dirty bo'lganda ko'rinadi;
«N ta o'zgarish saqlanmagan» (o'zgargan maydon guruhlari soni), «Bekor qilish» (forma boshlang'ich qiymatga),
«Saqlash» (yuklanishda `loading`). Ctrl/⌘+S — saqlash.

**O'ng ustun — darhol amallar** (formaga tegmaydi, o'z holati bilan):
- Holat: nashr qilish / qoralamaga qaytarish (mavjud `PublishActions` / `LibraryPublishCard`). Dirty bo'lsa nashr tugmasi yonida eslatma «Avval o'zgarishlarni saqlang» va tugma o'chiq.
- PDF fayl: ma'lumot, almashtirish (`ReplaceFile` / `LibraryFileCard`), darslikda OCR (`OcrSection`).
- Asboblar: yuklab olish (`DownloadButtons`), nusxa (darslik), oldindan ko'rish.
- Xavfli zona: «O'chirish» (faqat `canDelete`), tasdiq dialogi — mavjud.

**Saqlanmagan o'zgarishlarni himoya qilish:**
- Forma faqat kitob `id` bo'yicha o'rnatiladi (`key={book.id}`), `updated_at` bo'yicha EMAS. O'ng ustundagi amal yoki polling serverdan yangi ma'lumot olsa, forma qayta o'rnatilmaydi; dirty bo'lmagan maydonlar `resetField`/`reset(..., { keepDirtyValues: true })` bilan yangilanadi.
- `hooks/useUnsavedChangesGuard.ts` (yangi): dirty bo'lsa `beforeunload` va ilova ichidagi havolalarda (admin sidebar, «← orqaga», breadcrumb) tasdiq dialogi «Saqlanmagan o'zgarishlar yo'qoladi. Chiqasizmi?».

### 3. Matnlar

Barcha yangi matn `admin.*` ostida 4 tilda (`uz`, `ru`, `en`, `uz-Cyrl`): menyu bandlari, filtr yorliqlari,
SaveBar, chiqish dialogi, qisman saqlash xabari.

### 4. Testlar

- Backend: `admin/books/` `grade`, `language` filtrlari; `admin/library/` yo'qligi (404).
- Frontend: admin-nav (ikki band, faollik), ro'yxat filtrlari ↔ URL (sof funksiyalar), tahrir formasi:
  bitta saqlash payload'i, muqova qisman xatosi, polling/nashrdan keyin dirty qiymat saqlanishi, SaveBar ko'rinishi,
  guard dialogi. Mavjud `PdfBookEditView.test.tsx`, `LibraryDetailsForm.test.tsx` yangi tuzilishga moslanadi.
- DoD: `ruff`, `pytest`, `make schema && make types`, frontend `typecheck/lint/test/build`, README.

## Quruvchiga qoldirilgan

- Komponentlarni qanday bo'lish (umumiy `EditLayout` + ikkita forma tavsiya etiladi).
- «N ta o'zgarish» hisobi qaysi guruhlarda (maydon guruhi bo'yicha tavsiya: asosiy, muqova, tavsif, mundarija).

## Mening qarorlarim (tekshirib chiqing)

- Muqova formaning ichida va umumiy «Saqlash» bilan saqlanadi (darhol amal emas).
- Nashr qilish saqlanmagan o'zgarish bor paytda o'chiq.
- Eski `admin/library/` endpoint'i butunlay olib tashlanadi (faqat admin frontend ishlatadi).
- Kutubxona tablarida «Maktab darsliklari» tizim turi ko'rsatilmaydi.
- Darsliklar ro'yxatiga til filtri qo'shiladi.
