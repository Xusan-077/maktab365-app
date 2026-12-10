# Ochiq sayt UI/UX audit: Kitoblar va O'yinlar

Sana: 2026-12-10 · Qamrov: ochiq saytdagi kitoblar va o'yinlar bo'limlari (admin va kabinetlar kirmaydi) ·
Usul: lokal serverda (`next dev` + Django) Playwright bilan 360×740 (touch), 1366×657, 1366×768,
1440×900 (qorong'i), 1920×1080; so'ng kodni qisman tekshirish. Kod o'zgartirilmagan.

Komponent yo'llari `frontend/src/components/` ga nisbatan. Muhimlik: **K** kritik (funksiya ishlamaydi),
**Y** yuqori, **O** o'rta, **P** past.

## Umumiy holat

Saqlab qolinadi: bosh sahifada sinf tanlash, kartalar va fan ranglari, kitob sahifasidagi pastki
«Onlayn o'qish» tugmasi, o'qish oynasidagi mundarija paneli, o'yin boshlash oynasi (2 qadam), savol
oynasi (proyektorda yirik va tiniq), qorong'i rejim (ko'rilgan ro'yxat va kitob sahifalarida), API
ishlamaganda o'yinlar ro'yxatidagi xato holati («Qayta urinish»).

Asosiy muammolar: **telefonda o'qish oynasi sarlavhasi**, **kitob sahifasida gorizontal skroll**,
**proyektorda «Arqon tortish» shrifti**, **telefonda qidiruv va sahifaga o'tish yashirin**.

## 1. Kitoblar

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| K1 | O'qish oynasi, 360–430px | Sarlavha sig'maydi: 360px da «Mavzu», «Saqlash», «⋯» ekrandan tashqarida (430px da «⋯»). «⋯» ichidagi hamma amal (sahifa eskizlari, oflayn, ulashish) yetib bo'lmaydi. Kitob nomi va bo'lim 16px ga siqilgan, ko'rinmaydi | `<640px` sarlavhada faqat: orqaga, nom (mundarija), Saqlash, «⋯». Zoom guruhini olib tashlash (pinch va ikki marta bosish bor, qolgani «Aa» ichida), chizish va «Mavzu» ni pastki panel yoki «⋯» ga ko'chirish. `pdf/PdfReader.tsx:803`, `pdf/reader/BookZoomControls.tsx` | K |
| K2 | Kitob sahifasi, 360px | Butun sahifa gorizontal suriladi (kontent 593px). Sabab: «Mavzular bo'yicha o'yinlar» to'rida uzun mavzu nomi `truncate` bo'lsa ham ustunni cho'zadi | `pdf/book/BookGames.tsx` `ul` ga `grid-cols-1` yoki `li` ga `min-w-0`; nomni `line-clamp-2` | K |
| K3 | O'qish oynasi, telefon | Betga raqam bilan o'tib bo'lmaydi: `PageNumberInput` `max-sm:hidden`. 240 betli kitobda faqat ~180px slayder («32-betni oching» degan topshiriq uchun yaramaydi) | Pastki panelda «32 / 240» tugmasi, bosilsa raqam kiritish (`inputMode="numeric"`) | Y |
| K4 | Katalog, telefon | Qidiruv maydoni ko'rinmaydi, faqat «Filtrlar» sheet'i ichida | Natijalar ustida doimiy qidiruv; yonida «Filtrlar (N)» | Y |
| K5 | Katalog, telefon | Sinf tanlash uchun 3 bosish (Filtrlar → sinf → Ko'rsatish) | Qidiruv ostida gorizontal sinf chiplari (1–11), darhol qo'llanadi; fan va yo'nalish sheet'da qoladi | Y |
| K6 | Katalog, sheet | «Filtrlar» sarlavhasi ikki marta (dialog + forma ichi) | `catalog/CatalogFilters.tsx:99` sarlavhasini sheet rejimida yashirish | P |
| K7 | Katalog | «Sinf bo'yicha» saralashda qismlar aralash: 2, 4, 3, 1-qism | Ikkinchi tartib: fan, so'ng nom (backend `ordering`) | O |
| K8 | O'qish oynasi, sekin internet | PDF kelguncha bo'm-bo'sh och to'rtburchak: matn, foiz, hajm yo'q. 30 s da umumiy timeout, yuklanish davom etayotgan bo'lsa ham xato chiqadi | «Darslik yuklanmoqda… (8.4 MB)» + pdf.js `onProgress`; timeout'ni oxirgi progressdan hisoblash. `pdf/usePdfDocument.ts` | Y |
| K9 | Kitob sahifasi, telefon | Mundarijagacha muqova, 6 ta fakt va tugmalar: 2 ekrandan ko'p | Faktlarni bitta qatorga yig'ish («9-sinf · 240 bet · 8.4 MB»), to'liq jadval «Batafsil» ostida | O |
| K10 | Qidiruv, bo'sh natija | Faqat «Filtrlarni tozalash» | Qidirilgan so'zni ko'rsatish, sinflarga tez havolalar | P |

## 2. O'yinlar

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| O1 | Arqon tortish, proyektor 1920×1080 | Savol 20px, javoblar 15px, jamoa nomi 12–15px; yon panellar tor, o'rtada katta bo'sh joy. Orqa partadan o'qilmaydi | `min-width`/`min-height` bo'yicha `clamp()`: savol 32–40px, javob 24–28px, panellar eni ~32%; sahna kichrayadi. `games/RopeGame.tsx` | Y |
| O2 | Arqon tortish, telefon | Ikki jamoa paneli ustma-ust (sahifa ~1290px): ikkinchi jamoa savolini va arqonni bir vaqtda ko'rib bo'lmaydi, 3 daqiqalik taymer esa ishlaydi | Telefonda yonma-yon ixcham panellar (gorizontal holatda) yoki «ekranni yoniga buring / katta ekranda o'ynang» ogohlantirishi. Qaysi biri ma'qulligini siz hal qilasiz | Y |
| O3 | Omad charhi, proyektor | 1920×1080 da ham, 1366×657 da ham vertikal skroll; yon panel matni 12–14px | Sahnani `100dvh − banner` ga sig'dirish; yon panel shriftini 18px+ | O |
| O4 | Banner (Quti, Charx) | «Navbat» 18px, maslahat 14px, hisoblagich 16px — jamoa nomi (38px) oldida yo'qoladi | Katta ekranda «Navbat» 24px+ | O |
| O5 | O'yin ekrani, boshqaruv | Ovoz, to'liq ekran, chiqish telefonda 32×32px, desktop'da 40×40px; savol oynasi «✕» 38px | 44px (doskada 48px). `games/GameShell.tsx` `control` | Y |
| O6 | O'yin ekrani, chiqish | «✕» tasdiqsiz chiqaradi; doskada tasodifan bosilsa o'yin ketadi (kod bo'yicha) | O'yin davom etayotganda tasdiqlash oynasi | O |
| O7 | `/games`, telefon | Birinchi mavzu ~1450px pastda: sarlavha, «So'z o'yini» kartalari, filtrlar | «So'z o'yini» kartalarini bitta ixcham qatorga; sinf tanlashni tepaga | Y |
| O8 | `/games` ro'yxati | «Darslik» havolasi 57×16px, har kartada | `min-h-11` bosish maydoni | O |
| O9 | `/games` va qoidalar | Qoidalar faqat mavzu sahifasida; ro'yxatdagi boshlash oynasida kesilgan tavsif («To'g'ri…», «shu…») | Oynada tavsifni to'liq ko'rsatish; sozlash qadamida «Qanday o'ynaladi» | O |
| O10 | Mavzu sahifasi «O'ynash» | `next dev` da oyna darhol yopiladi (ochilmaydi). Ehtimoliy sabab: `GameTopicPlay` dagi `key={game}` + StrictMode `close` hodisasi. **Production'da tekshirilmagan** | `key` ni olib tashlash yoki yopilishni `dialog.open` bo'yicha tekshirish; production build'da tasdiqlash | O |
| O11 | Natija, 0 ball | Hech kim ball olmasa ham ikkala jamoaga «1-o'rin», konfetti va «Tabriklashni qayta ko'rsatish» | Ball 0 bo'lsa podium va tabriksiz «Qayta o'ynang» holati | P |
| O12 | Charx, telefon | Markazdagi «Aylantirish» yozuvi 9px | Kamida 12px yoki ikonka | P |

## 3. Umumiy

| # | Qayerda | Muammo | Yechim | M |
|---|---|---|---|---|
| U1 | Bosh sahifa, ru / uz-Cyrl, 360px | O'yin namunasi tab'larida matn kesiladi («Арқон тортиш», «Перетягивание каната») | Ikki qatorga o'tish yoki telefonda faqat ikonka + faol nom | P |
| U2 | Backend, fayl yo'q | PDF fayli topilmasa 500 qaytadi, foydalanuvchiga «vaqtinchalik nosozlik» deyiladi | 404 qaytarish → mavjud `notFound` matni chiqadi | O |
| U3 | `games/RopeGame.tsx:343` | `transition-all` | Aniq xossalarni yozish | P |
| U4 | `home/HeroPlayground.tsx:253` | Fokus faqat tagchiziq bilan (`outline-none`) | Umumiy fokus halqasi | P |
| U5 | `app/[locale]/layout.tsx:80` | `themeColor` qorong'i rejimda ham ko'k | `media: prefers-color-scheme` yoki mavzuga qarab yangilash | P |
| U6 | Breadcrumbs, «O'yinlar» orqaga havolasi | Bosish balandligi 17–20px | `min-h-11` | P |

360px da bosh sahifa, katalog, kutubxona, o'yinlar va so'z o'yini sahifalarida (uz, uz-Cyrl, ru, en)
gorizontal skroll yo'q; yagona istisno — K2 (to'rt tilda ham).

## 4. Tuzatish tartibi

| Bosqich | Bandlar | Nima uchun |
|---|---|---|
| 1. Buzilganlar | K2, K1, K3 | Telefonda funksiya ishlamayapti; o'zgarish kichik |
| 2. Sinfdagi o'yin | O1, O5, O3, O4, O6 | O'qituvchi proyektorda dars o'tadi |
| 3. Topish | K4, K5, O7, K7 | O'quvchi darslik va mavzuni tez topsin |
| 4. Kutish va xato | K8, U2, O10 | Sekin internet |
| 5. Telefonda arqon | O2 | Yechim bo'yicha qaroringiz kerak |
| 6. Sayqal | K6, K9, K10, O8, O9, O11, O12, U1, U3–U6 | |

Yangi matnlar 4 tilga qo'shiladi (`lib/i18n/messages/*.json`). Rang, shrift, kutubxona qo'shilmaydi.

## 5. Tekshirilmaganlar va cheklovlar

- Lokal bazadagi kitoblarning PDF fayllari diskda yo'q. O'qish oynasi fayl so'rovi boshqa test PDF'ga
  almashtirib tekshirildi: haqiqiy skanerlangan darslikda render tezligi, matn tiniqligi va pinch-zoom
  ko'rilmagan. Zoom'ni haqiqiy telefonda sinash kerak.
- Sekin internet faqat PDF so'rovini 15 s kechiktirish bilan taqlid qilindi.
- «Davom ettirish»: kitob sahifasida mehmon uchun oxirgi bet ko'rsatildi. Bosh sahifadagi bloki
  ko'rinishi tasdiqlanmadi.
- Qorong'i rejim: o'qish oynasi va o'yin ekranlari ko'rilmagan.
- So'z o'yini raundi, kitob ichida qidiruv, kutubxona o'qish oynasi, `/oflayn` bilan ishlash o'ynalmadi.
- uz-Cyrl, ru, en da o'yin ekranlari va o'qish oynasi ko'rilmagan.
- Haqiqiy proyektor/doska ishlatilmadi; o'qilishi o'lchamlar bo'yicha baholandi.
- Natija sahifasida dev indikatori «1 Issue» ko'rsatdi; mazmuni tekshirilmadi (sun'iy soat bilan
  o'ynalgani sababli bo'lishi mumkin).
