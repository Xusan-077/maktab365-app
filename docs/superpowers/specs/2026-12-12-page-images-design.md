# Darslik betlarini WebP orqali ochish

## Maqsad
Eski elektron doska va sekin Wi-Fi'da darslik tez ochilsin. O'qish oynasining UI va funksiyalari o'zgarmaydi.

**Doirada:** maktab darsliklari (`PdfBook`). **Doiradan tashqarida:** Kutubxona kitoblari (`apps/books`),
bo'lim slaydlari, Chrome 111'dan eski brauzerlar uchun yengil variant (doska versiyasi kelgach gaplashiladi).

## Yondashuvlar
1. **Betlar WebP + har betga matn JSON (tanlandi).** Qidiruv, belgilash va konspekt saqlanadi.
2. Betlar WebP, qidiruvda pdf.js'ni kechiktirib yuklash: belgilash yo'qoladi.
3. Faqat skaner kitoblarni aylantirish: matnli kitoblar tezlashmaydi.

## Qaysi kitob aylanadi
- `allow_download=True` va fayli bor kitob. Qoralama ham aylanadi: URL'dagi versiya tasodifiy, API uni faqat
  kitobni ko'ra oladiganga beradi.
- `allow_download=False` — aylantirilmaydi, hozirgidek yopiq PDF + pdf.js. Keyin o'chirilsa rasmlar R2'dan
  o'chiriladi (CDN/brauzer keshidagi nusxa purge qilinmaguncha qolishi mumkin).

## Saqlash
`covers` (ommaviy) bucket: `pages/<kitob id>/<versiya>/<n>-480.webp`, `<n>-1200.webp`, `<n>.json`.
Versiya — `uuid4().hex`; `Cache-Control: public, max-age=31536000, immutable` (bucket sozlamasida bor).
Prod'da ommaviy bucket sozlanmagan bo'lsa konvertatsiya `no_public_storage` bilan to'xtaydi.
Bucket CORS: sayt origin'lariga `GET` (SW keshi va matn JSON'i uchun) — qo'lda sozlanadi.

JSON: `{"items": [[matn, x, y, eni, bo'yi], ...]}`, koordinatalar 0..1, yuqori chapdan.

## Backend
- `PdfBook`: `pages_version` (tayyor to'plam), `pages_pending_version`, `pages_status`
  (none/queued/processing/done/failed), `pages_done`, `pages_error`, `page_aspects` (bo'yi/eni ro'yxati),
  `pages_updated_at`.
- Render: `pypdfium2`, 1200px → 480px (Pillow), WebP sifat 70. Manba — ekran nusxasi `file`.
- Celery `pages` navbati, alohida worker `--concurrency=1`. Vazifa 40 betdan ishlaydi va o'zini qayta
  navbatga qo'yadi; saqlashda bor betlar o'tkazib yuboriladi (to'xtasa davom etadi).
- Ishga tushishi: yuklashdan keyin `prepare_pdf_files` tugagach; admin tugmalari; `manage.py render_pages`.
- Fayl almashsa eski rasmlar darhol bekor qilinadi (yangisi tayyor bo'lguncha pdf.js).
- «Qayta aylantirish» — doim yangi versiya; yangisi tayyor bo'lguncha eskisi ko'rsatiladi.
- Ochiq API: kitob tafsilotida `page_images: {base_url, aspects} | null` (qo'shimcha so'rov yo'q).
- Admin API: holat maydonlari, `POST {id}/render-pages/`, `POST render-pages-all/` (faqat admin;
  tayyor bo'lmagan barcha mos kitoblar).

## Frontend
- `page_images` bor va oflayn PDF saqlanmagan bo'lsa — rasm; aks holda hozirgi pdf.js yo'li.
- Rasm hujjati pdf.js hujjatining kerakli qismini (`numPages`, `getPage().getViewport/getTextContent`)
  takrorlaydi, shuning uchun `BookView`, `VerticalView`, qidiruv o'zgarmaydi; `PdfPageCanvas` o'rnida
  `PageImage`.
- Har bet bitta `<img>`: avval 480, 1200 yuklangach almashadi. DOM'da ≤ 5 bet rasmi: ko'rinayotganlar,
  keyingi 2 ta, bitta oldingi. Qo'shnilar joriy bet tayyor bo'lgach yuklanadi.
- Matn JSON'i rasmdan keyin, fonda; bet ko'rinishini kutdirmaydi.
- O'qish sahifasida Framer Motion va blur yo'q; ikkilamchi oynalar dynamic import.
- SW: ko'rilgan betlar keshlanadi (cheklangan); «Offline yuklab olish» alohida keshga, progress bilan,
  to'xtasa davom etadi.
- Sahifalar lentasi 480px rasmlardan, faqat ko'ringanlari DOM'da (bu lenta 5 talik chegaraga kirmaydi).

## Qabul mezoni
Bitta kitobda Slow 4G + 6x CPU: birinchi bet vaqti va yuklangan hajm (oldin/keyin), fayl hajmlari.
Ruxsatdan keyingina qolgan kitoblar aylantiriladi.
