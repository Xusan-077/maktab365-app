# Admin panel UI/UX audit

Sana: 2026-12-10 · Qamrov: `/admin/**` (18 ta sahifa + ichki sahifalar) · Usul: lokal serverda brauzerda
ko'rildi (desktop 1440×900, mobil 390×844, qorong'i rejim), so'ng kod tahlil qilindi. Kod o'zgartirilmagan.

Komponent yo'llari `frontend/src/components/admin/` ga nisbatan.

## Umumiy holat

Yaxshi tomonlar (saqlab qolinadi): yagona qobiq (sidebar + topbar), `PageHeader`, `QueryError`, `Skeleton`,
`EmptyState`, `ConfirmDialog`, toast deyarli hamma ro'yxatlarda bor; fokus halqasi ko'rinadi; qorong'i rejim
to'g'ri; desktop'da gorizontal skroll yo'q; `window.confirm`/`alert` ishlatilmaydi; xom Tailwind ranglari
(`bg-red-500` va h.k.) yo'q.

Asosiy muammolar: **mobil navigatsiya**, **mobil jadvallar**, **nomlarning chalkashligi**, **qatordagi amallar
ko'pligi**, **orqaga qaytish havolalarining 5 xil ko'rinishi** va **tarjima qilinmagan texnik kodlar**.

## 1. Muammolar ro'yxati

Muhimlik: **Y** — yuqori, **O** — o'rta, **P** — past.

### 1.1 Qobiq va navigatsiya (barcha sahifalar)

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 1 | Mobil, hamma | Pastki menyuda 8 band, gorizontal skroll (Xabarlar sahifasida skrollbar ko'rinadi), Xabarlar/Fanlar/Foydalanuvchilar ekrandan tashqarida, nomlar kesilgan («So'zlar baz…») | Pastki menyuda 4 ta asosiy band + «Yana» (qolganlari sheet/dialog ichida, xabar belgisi bilan) | Y |
| 2 | Mobil, hamma | Topbar'da profil (kim kirgan, roli) yo'q; til tanlash `sm` dan kichikda yashirin | «Yana» sheet'iga profil, til, saytni ochish, chiqishni joylash; topbar'da faqat logo, qidiruv, mavzu | O |
| 3 | Hamma | Topbar qidiruvi «Kitob qidirish» — faqat darsliklarni qidiradi, lekin hamma sahifada turadi (So'zlar, Fanlar'da ham), o'sha sahifaning o'z qidiruvi bilan chalkashadi | Placeholder'ni «Darsliklardan qidirish» qilish (yoki faqat Kitoblar bo'limida ko'rsatish) | O |
| 4 | Sidebar | Bo'lim ichida bir xil nom: «Taqdimotlar → Taqdimotlar»; «Kitoblar → Maktab darsliklari», lekin sahifa sarlavhasi «Kitoblar (PDF)» | 2-bo'limdagi nomlash jadvali bo'yicha | Y |
| 5 | Sidebar | Tahlil bo'limlari uch xil atalgan: «Analitika» (Kitoblar), «Analitika» (Taqdimotlar), «Dashboard» (O'yinlar, inglizcha) | Hammasi «Analitika»; O'yinlar sahifa tartibi ham boshqalar bilan bir xil: ro'yxat birinchi, analitika keyin | Y |
| 6 | Bosh sahifa | Tab sarlavhasida brend ikki marta: «Boshqaruv paneli · darslik365 \| darslik365» | `title.absolute` ishlatish | P |
| 7 | Sidebar | «Chiqish» tugmasi qolgan bandlardan farqli (avatar bloki ostida yopishgan); pastdagi bo'sh joy katta | Profil + chiqishni bitta `UserMenu`-uslubidagi blokka yig'ish | P |

### 1.2 Nomlar va matnlar

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 8 | Bosh sahifa → Oxirgi o'zgarishlar | Tarjimasiz texnik kodlar: «unpublish presentation», «deck_template», «vocabulary_word» (`DashboardView.tsx:506-510` kalit topilmasa xom qiymatni chiqaradi; `admin.audit.actions` da `publish/unpublish`, `targets` da `presentation`, `deck_template`, `vocabulary_word` yo'q) | Yetishmayotgan kalitlarni qo'shish (uz/ru/en); test bilan backend'dagi barcha kodlarni qamrash | Y |
| 9 | So'zlar bazasi | «So'z turkumi» ustunida inglizcha «verb», «noun», «adjective» | Turkumlarni i18n orqali ko'rsatish (`fe'l`, `ot`, `sifat`…) | O |
| 10 | Kitob tahriri, Ommaviy yuklash | «← ←» ikki marta strelka: ikonka + matndagi «←» (`uz.json` `backToList`, `back`, `backToBook`) | Matndan «←» ni olib tashlash, ikonka qoladi | Y |
| 11 | Kitoblar | Bir narsa 4 xil atalgan: «Kitoblar (PDF)», «Maktab darsliklari», «PDF kitob qo'shish», «Yangi PDF kitob», «PDF kitoblar ro'yxati» | Hamma joyda «Darslik»: «Darsliklar», «Darslik qo'shish», «Yangi darslik», «Darsliklarga qaytish» | Y |
| 12 | Taqdimotlar → Analitika | Sarlavha «Taqdimotlar» (Kitoblar'da esa «Kitoblar analitikasi») | «Taqdimotlar analitikasi», «O'yinlar analitikasi» | O |
| 13 | Formalar | Bir xil xato turli so'z bilan: «Nom kiriting» (Kutubxona), «Majburiy maydon» (Fan dialogi) | Bitta kalit: «Majburiy maydon» + maydonga xos maslahat faqat kerak bo'lsa | O |
| 14 | Xabarlar | Filtrdagi «Barcha holatlar (spam'siz)» — tushunarsiz | «Spamdan tashqari hammasi» | P |

### 1.3 Sahifa tuzilishi va takrorlar

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 15 | Hamma ichki sahifalar | «Orqaga» havolasi 5 xil: «Orqaga» (O'yin mavzusi), «← PDF kitoblar ro'yxati» matn ichida (Ommaviy yuklash, sarlavha ostida), «Kutubxonaga qaytish» sarlavha o'ngida tugma (Turlar), sarlavha ustida havola (Kutubxona/yangi), «Shablonlarga qaytish» sarlavha ostida; «Yangi PDF kitob» sahifasida umuman yo'q | `PageHeader` ga `back` prop: har doim sarlavha ustida, ikonka + aniq manzil nomi («Darsliklarga qaytish») | Y |
| 16 | Sarlavha amallari | Kitoblar'da tugmalar sarlavha ostida chapda, boshqa sahifalarda o'ngda | Hamma joyda `PageHeader action` (o'ngda, mobilda ostida) | O |
| 17 | Bosh sahifa | Tezkor amallar qatori (6 tugma) sidebar'ni takrorlaydi; mobilda 4 qator joy oladi | 2 ta haqiqiy amal qoldirish: «Darslik qo'shish», «Ommaviy yuklash»; qolganini olib tashlash | O |
| 18 | Ro'yxatlar | Bir turdagi ma'lumot turli ko'rinishda: Darsliklar — jadval, Kutubxona — kartalar, O'yin mavzulari — kartalar, Taqdimotlar — kartalar; sinf filtri bir joyda select, boshqa joyda 12 ta chip | Kontent ro'yxatlari uchun bitta naqsh (2-bo'lim, «Jadval»); sinf filtri hamma joyda select | O |
| 19 | Fanlar | Filtrning ko'rinadigan yorlig'i bor («Sinf bo'yicha»), boshqa sahifalarda yo'q; qidiruv yo'q | Filtr paneli bitta komponent (`FilterBar`): qidiruv + selectlar, yorliqlar `aria-label`/`sr-only` | P |
| 20 | Kutubxona turlari | Kontent kengligi ~760px, boshqa ro'yxatlar to'liq kenglikda | Ro'yxat sahifalari bir xil kenglik; faqat formalar `max-w-3xl` | P |
| 21 | Shablonlar | Sahifa juda uzun: kartalar ostida 5 qadamli qo'llanma, maslahatlar va katta AI prompt ochiq turibdi | Qo'llanma va promptni yig'iladigan (`Accordion`) blokka; karta ro'yxati birinchi | O |

### 1.4 Qatordagi amallar va tugmalar

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 22 | Taqdimotlar | Har qatorda 6 ta matnli amal (Ko'rish, PDF, PPTX, Tahrirlash, Saytda ko'rsatish, O'chirish); mobilda 3 qatorga o'raladi | 1 asosiy amal (Tahrirlash) + `OverflowMenu` (qolganlari, O'chirish oxirida qizil) | Y |
| 23 | Shablonlar | Har kartada 7 ta tugma, uchta turli uslubda | Asosiy: «Slayd maketi»; qolgani `OverflowMenu` | O |
| 24 | Kitob tahriri | «Yashirish» tugmasi uslubsiz (matnga o'xshaydi) | `Button variant="secondary"` (yoki holat `Switch`) | O |
| 25 | Fanlar, Turlar | O'chirib bo'lmaydigan qatorlarda o'chirish ikonkasi xira, sababini faqat `title` aytadi (mobilda ko'rinmaydi) | Ikonkani yashirish yoki qulf ikonkasi + `sr-only` sabab | P |
| 26 | Xavfli zona | Kitob tahririda tugma kichik, O'yin mavzusida to'liq kenglikda | Bitta `DangerZone` kartasi (`Card variant="danger"`) | P |

### 1.5 Formalar va xato xabarlari

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 27 | Kitob tahriri → PDF fayl | Fayl tanlash bloki tor ustunda buziladi: «PDF tanlanmagan / Faqat PDF fayl» matni tugma ostida qolib, bir-birini bosadi | `PdfFilePicker`: tor joyda vertikal joylashuv (`flex-col`, container query yoki `@container`) | Y |
| 28 | Fan dialogi | 900px balandlikda pastki tugmalar (Saqlash) ko'rinmaydi, dialog ichida skroll qilish kerak | Dialog footer'ini yopishqoq (`sticky bottom-0`) qilish | O |
| 29 | Kutubxona/yangi | Majburiy maydonlar belgilanmagan; «Turi» select bo'sh, placeholder yo'q | Majburiy belgisi (`*` + `aria-required`); select'da «Turni tanlang» | O |
| 30 | Formalar | Xato maydon ostida chiqadi va fokus birinchi xatoga o'tadi (Kutubxona'da tekshirildi — yaxshi); boshqa formalar bunga tekshirilishi kerak | Shu xatti-harakatni barcha formalarda bir xil qilish | P |
| 31 | Yangi darslik ustasi | «Davom etish» o'chirilgan, nima uchun — aytilmaydi | Tanlanmaganda bosilsa yonida xabar; yoki tugma faol, xato matni bilan | P |

### 1.6 Jadvallar va mobil ko'rinish

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 32 | Darsliklar (mobil) | Jadval ekrandan chiqib ketadi, butun sahifa gorizontal skroll bo'ladi; Holat/amallar ustunlari ko'rinmaydi | Mobilda kartali ko'rinish standart (`ViewToggle` bor — mobilda grid'ni default qilish) yoki jadval `overflow-x-auto` ichida | Y |
| 33 | Fanlar (mobil) | Sahifa gorizontal skroll bo'ladi | Jadval o'ramini to'g'rilash, Slug ustunini mobilda yashirish | Y |
| 34 | Foydalanuvchilar (mobil) | «Rol o'zgargan» ustuni kesilgan, sana ko'rinmaydi | Mobilda kartali qator (ism, email, rol, holat; amallar menyuda) | O |
| 35 | So'zlar bazasi (mobil) | Statistika jadvali (A1…C2) kesilgan; so'z jadvalida «Ingliz tili» ikki qatorga bo'linadi | Statistika — gorizontal skroll konteyneri; Til ustunini filtr tanlangan bo'lsa yashirish | O |
| 36 | Ro'yxatlar (mobil) | 3–4 ta select ustma-ust turadi, kontent birinchi ekranga sig'maydi | Mobilda qidiruv + «Filtrlar (n)» tugmasi, filtrlar sheet'da | O |
| 37 | Slayd maketi (mobil) | Muharrir mobilda amalda ishlatib bo'lmaydi | Kichik ekranda «Katta ekranda oching» ogohlantirishi, ko'rish rejimi qoladi | P |
| 38 | Jadvallar | Qator balandligi sahifadan sahifaga farq qiladi (Fanlar ~64px, So'zlar ~48px); sarlavha foni bor/yo'q | `AdminTable` uslubi: sarlavha `bg-subtle`, qator `py-3`, raqamlar o'ngda `tabular-nums` | P |

### 1.7 Bo'sh / yuklanish / xato holatlari

Holatlar ro'yxat sahifalarida deyarli to'liq: `QueryError` 22, `Skeleton` 23, `EmptyState` 15 faylda. Qolgan bo'shliqlar:

| # | Sahifa | Muammo | Yechim | M |
|---|---|---|---|---|
| 39 | Kutubxona turlari | Bo'sh holat yo'q | `EmptyState` + «Tur qo'shish» | P |
| 40 | Bosh sahifa | «Yangi xabarlar» bo'sh holati oddiy matn, boshqalarida ikonka bilan `EmptyState` | `EmptyState` | P |
| 41 | Admin route'lari | `loading.tsx` / `error.tsx` yo'q: sahifa chunk'i yuklanayotganda yoki render xatosida umumiy sahifa chiqadi | `(admin)/admin/loading.tsx` (skeleton) va `error.tsx` (`QueryError` uslubida) | O |

## 2. Yagona dizayn qoidalari (mavjud brend doirasida)

Yangi rang, shrift yoki kutubxona qo'shilmaydi — faqat bor tokenlar va `components/ui/*` qat'iy ishlatiladi.

**Nomlash.** Bo'lim nomi = sidebar bandi = sahifa sarlavhasi. «Darsliklar» (maktab PDF), «Kutubxona», «O'yinlar»,
«Taqdimotlar», «Analitika» (har bo'limda). Tugmalar: fe'l + ot («Darslik qo'shish», «Fan qo'shish»). Orqaga: «X ga
qaytish». Inglizcha so'z va backend kodlari UI'da ko'rinmaydi.

**Rang.** Faqat semantik tokenlar: `primary` — asosiy amal va faol band; `danger` — o'chirish va xatolar;
`success/warning` — holat badge'lari; `muted` — ikkinchi darajali matn. Bitta ekranda bitta `primary` tugma.

**Shrift.** `font-ui` (Manrope). Sarlavha — `PageHeader` (`text-title`); karta sarlavhasi `text-lg font-semibold`;
asosiy matn `text-sm`/`text-body`; izoh `text-caption text-muted`. `text-[…]` qiymatlar yo'q.

**Tugma.** `Button`: `primary` (sahifada bitta asosiy amal), `secondary` (boshqa amallar), `ghost` +
`size="icon"` (jadvaldagi ikonka, `aria-label` majburiy), `danger` (faqat tasdiqlash dialogida va xavfli zonada),
`danger-ghost` (menyudagi «O'chirish»). Qatorda ko'pi bilan 2 ta ko'rinadigan amal, qolgani `OverflowMenu`.

**Karta.** `Card` (`rounded-card`, `padding="md"`); xavfli zona — `Card variant="danger"`. Radiuslar: kartalar
`rounded-card`, tugma/input `rounded-lg` — boshqa `rounded-xl/2xl/md` aralashmasi olib tashlanadi.

**Sahifa.** `PageHeader` (back → sarlavha → tavsif, amallar o'ngda) → filtr paneli → kontent → sahifalash.
Ro'yxatlar to'liq kenglikda, formalar `max-w-3xl`, tahrir sahifalari 2 ustun (forma + 320px yon panel).

**Forma.** `Field` + yorliq doim ko'rinadi; majburiy `*`; yordamchi matn maydon ostida; xato maydon ostida qizil,
bitta lug'at; submit'da birinchi xatoga fokus; saqlash — `SaveBar` (tahrir sahifalari) yoki dialog footer'i
(yopishqoq).

**Jadval.** Bitta `AdminTable` uslubi: sarlavha `bg-subtle text-caption`, qator `py-3`, raqamlar o'ngda,
amallar oxirgi ustunda; `overflow-x-auto` o'rami; `md` dan kichikda kartali qatorlar.

**Holatlar.** Yuklanish — `Skeleton` (spinner faqat tugma ichida); bo'sh — `EmptyState` + asosiy amal; xato —
`QueryError` + «Qayta urinish»; muvaffaqiyat — toast.

**Mobil.** Pastki menyu ≤5 band (4 + «Yana»); filtrlar sheet'da; jadval → karta; teginish nishoni ≥44px
(`Button` o'lchamlari allaqachon shunday).

## 3. Tuzatish tartibi (2-bosqich taklifi)

Avval umumiy komponentlar:

1. `AdminShell` — mobil pastki menyu (4 + «Yana»), profil/til «Yana» ichida, tab sarlavhasi (#1, 2, 6, 7).
2. `admin-nav` + `uz/ru/en.json` — nomlar (#4, 5, 10–14).
3. `PageHeader` `back` prop (#15, 16).
4. `FilterBar` (mobil sheet bilan) va `AdminTable` uslubi + mobil karta (#18, 19, 32–36, 38).
5. `loading.tsx` / `error.tsx`, dialog yopishqoq footer'i (#28, 41).

Keyin sahifalar bittadan: Bosh sahifa → Darsliklar (ro'yxat, ustasi, tahrir, ommaviy) → Kutubxona (+turlar) →
O'yinlar → So'zlar bazasi → Taqdimotlar (+Shablonlar, Maket) → Xabarlar → Fanlar → Foydalanuvchilar.
