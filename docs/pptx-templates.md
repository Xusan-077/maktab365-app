# PPTX shablonlar

Admin PowerPoint'da bezalgan `.pptx` shablonni yuklaydi. Taqdimotning JSON matnlari shu shablonga
joylanadi, natija `.pptx` fayl bo'ladi va saytda PDF ko'rinishida ochiladi. JSON taqdimot uchun
PPTX shablon yagona ko'rinish: kod shablonlari (`presentation-templates/`, `template_id`) va brauzerdagi
JSON renderer olib tashlangan (migratsiya `presentations 0008`). Shablonsiz qolgan eski JSON
taqdimotlar saytda ko'rinmaydi — admin ularga PPTX shablon tanlaydi yoki o'chiradi.

## Nomlash qoidasi

- **Maket (layout) nomi** slayd turi bilan bir xil: `title`, `plan`, `definition`, `points`,
  `facts`, `table`, `quiz`, `summary`. PowerPoint'da: View → Slide Master, maketni o'ng tugma →
  Rename Layout.
- **Matn joyi (placeholder) nomi** Selection Pane'da (Home → Select → Selection Pane, Alt+F10)
  ko'rinadigan nom.
- Nomlar katta-kichik harf va chetdagi bo'shliqlarsiz solishtiriladi (`Item_1 ` = `item_1`).
- Bir nomli bir nechta maket bo'lsa, birinchisi olinadi. Boshqa maketlar e'tiborsiz qoladi.

| Maket        | Majburiy joylar                                                | Ixtiyoriy  |
| ------------ | -------------------------------------------------------------- | ---------- |
| `title`      | `title`                                                        | `subtitle` |
| `plan`       | `item_1` … `item_4`                                            | `title`    |
| `definition` | `term`, `text`                                                 | —          |
| `points`     | `title`, `item_1` … `item_4`                                   | —          |
| `facts`      | `title`, `stat_1_value` … `stat_4_value`, `stat_1_label` … `stat_4_label` | — |
| `table`      | `title`, `table` (jadval yoki istalgan joy — uning o'rni va o'lchami olinadi) | — |
| `quiz`       | `question`, `option_1` … `option_4`                            | `answer`   |
| `summary`    | `item_1` … `item_4`                                            | `title`    |

Yagona manba: `backend/apps/presentations/pptx_rules.py` `LAYOUT_RULES`. Frontend
`lib/template-decks/pptx.ts` bilan bir xilligini `contracts/fixtures/pptx-template-rules.json`
kontrakti ikkala tomonda tekshiradi.

## Joylash qoidalari (`pptx_render.py`)

- Har JSON slayd uchun mos maketdan yangi slayd qo'shiladi. Shablondagi mavjud slaydlar olib
  tashlanadi.
- Avtomatik bo'lish (`deck_split.py`, kontrakt `template-deck-split.json`): 4 tadan ortiq band yoki 6 tadan ortiq qator keyingi sahifaga
  o'tadi. Bo'lak sarlavhasiga `(1/2)` qo'shiladi.
- `plan` va `summary` sarlavhasi JSON'da yo'q, shuning uchun «Dars rejasi» va «Xulosa» yoziladi.
- `quiz` variantlari `A) …` ko'rinishida. To'g'ri javob doim slayd izohiga (Notes) yoziladi,
  `answer` joyi bo'lsa slaydda ham chiqadi.
- `table` joyi o'rniga kerakli o'lchamdagi jadval qo'yiladi. Uning uslubi shablon temasidan
  olinadi (accent ranglari). Shrift qator balandligidan hisoblanadi (`table_font_size`: ~45%,
  12–24 pt, eng uzun katak 2 qatorga sig'adi), sarlavha qatori qalin.
- Ishlatilmagan joy (masalan 3 band bo'lsa `item_4`) slayddan o'chiriladi.
- **Karta foni matn joyining o'zida bo'lsin** (Shape Fill). Unda joy o'chirilganda karta ham
  yo'qoladi. Alohida shakl bo'lsa, bo'sh karta qoladi.
- **LibreOffice xususiyati:** u maketdagi ba'zi joylarni (masalan fonli `item_4` ni) slaydda
  oddiy shakl sifatida, namuna matni bilan chizadi. Shuning uchun natija faylida maket
  joylarining ko'rinishi (shakl, fon, chegara) har slayddagi joyga ko'chiriladi, maketdagi joy
  esa bo'sh va matnsiz qoldiriladi. PowerPoint'da ko'rinish o'zgarmaydi.
- **Matn sig'maslik:** har joyga «Shrink text on overflow» (`normAutofit`) yoqiladi:
  - LibreOffice (PDF) uni o'zi hisoblaydi.
  - PowerPoint esa kichraytirishni faqat matn tahrirlanganda hisoblaydi. Shuning uchun
    `fontScale` taxminan hisoblab yoziladi (`fit_scale`, eng kami 40%).
  - Asosiy himoya baribir sxema limitlari (sarlavha 60, band 120, ta'rif 300 belgi).

## Tekshiruv (yuklashda)

`inspect_template` quyidagilarni tekshiradi:
- 50 MB gacha (`PPTX_TEMPLATE_MAX_BYTES`);
- zip arxivi xavfsiz: 3000 tagacha fayl, ochilgan hajm chegaralangan;
- python-pptx faylni ocha oladi;
- 8 ta maket va har biridagi majburiy joylar bor.

Xatolar `details.file` da barqaror kodlar sifatida qaytadi:

| Kod                                   | Misol                                                 |
| ------------------------------------- | ----------------------------------------------------- |
| `layout_missing:<maket>`              | `layout_missing:quiz`                                 |
| `placeholder_missing:<maket>:<joy>`   | `placeholder_missing:points:item_3` («points maketida item_3 topilmadi») |
| `invalid_file`                        | fayl `.pptx` emas yoki buzilgan                       |
| `unsafe_archive`                      | arxiv chegaradan oshgan                               |
| `file_too_large`                      | fayl 50 MB dan katta                                  |

Shablondagi shriftlar ham tekshiriladi. Serverda yo'q shriftlar (`missing_fonts`) haqida
ogohlantiriladi: PDF'da o'xshash shrift bilan chiqadi. Serverdagi shriftlar ro'yxati
`SERVER_FONTS` da va `Dockerfile.worker` bilan mos bo'lishi kerak.

## Fonda tayyorlash

```
saqlash → render_status=queued (yangi render_token)
        → Celery render_pptx_deck
        → processing
        → .pptx → LibreOffice → PDF + 1-sahifa muqovasi (WebP)
        → ready | failed (render_error)
```

- Natija faqat `render_token` mos kelsa yoziladi. Oraliqda taqdimot yana saqlangan bo'lsa, eski
  task natijasi tashlab yuboriladi.
- Qayta tayyorlash faqat slaydlar yoki shablon o'zgarganda bo'ladi. Admin xato bo'lganda
  `POST admin/presentations/{id}/render/` ni chaqiradi.
- Saytda PPTX shablonli taqdimot PDF tayyor bo'lgach (`page_count > 0`) ko'rinadi. Qayta
  tayyorlash paytida eski PDF ko'rinib turadi.
- Xato kodlari: `converter_unavailable` (serverda LibreOffice yo'q), `convert_failed`,
  `convert_timeout` (`PPTX_CONVERT_TIMEOUT`, standart 120 s), `render_failed`,
  `invalid_template`. PDF chiqmasa ham `.pptx` saqlanadi va yuklab olinadi.

## LibreOffice va worker

LibreOffice faqat worker image'iga o'rnatiladi (`backend/Dockerfile.worker`).
`railway.worker.json` shu faylni ishlatadi, web servis eski `Dockerfile` bilan qoladi.

Lokal o'lchovlar (Debian 13, LibreOffice 26.8, `libreoffice-impress-nogui` + shriftlar):

| O'lcham              | Natija                                         |
| -------------------- | ---------------------------------------------- |
| Image hajmi          | web ~1.07 GB → worker ~1.69 GB (+~620 MB)       |
| 13–16 slayd → PDF    | ~1 s                                           |
| Xotira               | ~170 MB                                        |

- Har aylantirish alohida vaqtinchalik papka va LibreOffice profilida ishlaydi (parallel
  task'lar bir-birini qulflamaydi).
- Vaqt chegarasida butun jarayon guruhi o'ldiriladi.

Sozlamalar:

| Nomi                      | Standart   | Vazifasi                       |
| ------------------------- | ---------- | ------------------------------ |
| `SOFFICE_BIN`             | `soffice`  | LibreOffice buyrug'i           |
| `PPTX_CONVERT_TIMEOUT`    | 120        | aylantirish vaqt chegarasi (s) |
| `PPTX_TEMPLATE_MAX_BYTES` | 50 MB      | shablon fayli chegarasi        |

## Lokal sinov

```
docker compose -f docker-compose.yml -f docker-compose.pptx.yml up -d --build backend worker
```

- Worker `Dockerfile.worker` bilan (LibreOffice bor), aks holda tayyorlash `converter_unavailable`
  bilan tugaydi.
- `COVERS_BUCKET_NAME=""` — shablon, PPTX, PDF va muqovalar R2'ga emas, `backend/media/` ga
  yoziladi; `MEDIA_PUBLIC_URL=http://localhost:8000/media/` ularning URL'ini to'liq qiladi
  (frontend boshqa portda, nisbiy `/media/…` ochilmaydi).
- Bu rejimda R2'dagi eski muqovalar ko'rinadi, yangi yuklanganlari esa lokal diskka tushadi.
- Oddiy holatga qaytarish: `docker compose up -d --build backend worker`.

## API

Barcha taqdimotlar bitta API'da (`/api/v1/admin/presentations/…`, ochiq — `/api/v1/presentations/…`).

| So'rov                                         | Kim     | Vazifasi                                                  |
| ---------------------------------------------- | ------- | --------------------------------------------------------- |
| `GET admin/presentations/templates/`           | editor+ | shablonlar ro'yxati                                       |
| `POST admin/presentations/templates/`          | editor+ | yuklash (multipart `name`, `subject`, `file`)             |
| `DELETE admin/presentations/templates/{id}/`   | admin   | o'chirish; taqdimotlarda ishlatilsa 409 `template_in_use` |
| `GET admin/presentations/templates/sample/`    | editor+ | namuna shablon `.pptx`                                    |
| `POST admin/presentations/validate/`           | editor+ | JSON'ni saqlamasdan tekshirish                            |
| `POST admin/presentations/{id}/render/`        | editor+ | qayta tayyorlash                                          |

- JSON taqdimot yaratishda `pptx_template` (uuid) majburiy (`required`, noma'lum —
  `unknown_template`); tahrirlashda shablonni almashtirish mumkin (qayta tayyorlanadi).
- Javoblarda yangi maydonlar:
  - `pptx_template`, `pptx_url`;
  - `pdf_url` (PDF manba yoki tayyorlangan PDF);
  - `render_status`, `render_error` (faqat admin).
- Geografiya namuna shabloni:
  `uv run python manage.py make_pptx_template --palette geografiya -o geografiya.pptx`.

## Canva

Canva'da Slide Master (maketlar) yo'q. Canva'dan eksport qilingan `.pptx` maket va joy nomlarini
saqlaydimi — hali sinalmagan. Sinov fayli berilganda tekshiriladi. Kerak bo'lsa muqobil yo'l:
maket o'rniga 8 ta namuna slayd, shakl nomlari Selection Pane'dan.
