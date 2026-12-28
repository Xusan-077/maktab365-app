# Maktab365

1–11-sinf darsliklari (PDF) onlayn, bepul, o'quvchi va o'qituvchi uchun platforma.

## Struktura

- [`frontend/`](frontend/README.md) — Next.js ilovasi.
- [`backend/`](backend/README.md) — Django + DRF API (poydevor tayyor: `apps/core`, health, OpenAPI).
- [`brand/`](brand/README.md) — logo to'plami.
- [`CLAUDE.md`](CLAUDE.md) — monorepo qoidalari va Definition of Done.

## Ishga tushirish

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev        # http://localhost:3000
```

Yoki ildizdan: `make dev`. Boshqa buyruqlar: `make test`, `make lint`, `make schema`, `make types`, `make e2e`; `make migrate` — migratsiyalar. `make dev` Docker (postgres, redis, backend, worker) va frontend'ni ko'taradi; tekshiruv: http://localhost:3000/uz/dev/api-status backend "ok" ko'rsatadi, `make smoke` shuni avtomatik tekshiradi; `make e2e` — Playwright (auth oqimi).

## Bet rasmlari (tez o'qish)

PDF yuklangach `pages` navbati (`docker compose up -d pages-worker`, `--concurrency=1`) har betni 480 va 1200px WebP + matn JSON'iga aylantiradi. Rasmi tayyor darslik o'qish oynasida rasm bilan ochiladi (avval 480px, keyin 1200px; matn JSON'i undan keyin, fonda), qolganlari — avvalgidek pdf.js bilan. Yuklab olish o'chirilgan kitoblar aylantirilmaydi. Mavjud kitoblar: `docker compose exec backend python manage.py render_pages --book <slug>`; admin panelda «Qayta aylantirish» va «Hammasini aylantirish». Sozlash: [`DEPLOY_BOOKS.md`](DEPLOY_BOOKS.md).

## Kitob xaritasi

O'quvchi paneli «Darsliklar» (`/kabinet/darsliklar`, faqat login bilan): sinf va fan tanlanadi (standart — o'z sinfi); darslik mundarijasi xarita bo'lib ochiladi, mavzular yo'l bo'ylab — «O'qish», «Taqdimot» (bor bo'lsa), «Test» (5+ savol). Holatlar: boshlanmagan, o'qilgan, o'tilgan (1+ yulduz); hech biri qulflanmaydi. Test: 10 savol, 3 jon, yulduz (0/1/2 xato — 3/2/1), XP (10/15/20; avval xato — 5; oldin yechilgan — 0), javobni server tekshiradi. XP bo'yicha 33 darajali unvon (Bronza I … Afsona III, n-daraja — `50·n·(n−1)` XP). Ochiq saytda xarita yo'q: katalog kartasi to'g'ridan-to'g'ri o'qish oynasini ochadi. Admin kitob tahririda har mavzuga fon rasmi yuklaydi (bo'sh — standart SVG); mundarijani «Ommaviy kiritish» orqali JSON bilan ham kiritsa bo'ladi: `[{"title": "…", "page": 5, "children": […]}]`.

## O'qituvchiga ochiq bo'limlar

O'yinlar (`/games`, o'yin va so'z API'lari) va reader'dagi «Test» tabi faqat o'qituvchi akkauntiga ochiq (backend `IsGamePlayer`: `teacher`, shuningdek ustoz panelida ishlaydigan `editor`/`admin`). Mehmon 401, o'quvchi 403 oladi. O'quvchining xaritadagi mavzu testi (`me/quiz/`) ochiq qoladi.

## Mening xatolarim

`/kabinet/xatolar`: xato javob berilgan savollar fan va mavzu bo'yicha. «Xatolar ustida ishlash» — ko'pi bilan 10 ta, jonsiz; to'g'ri topilsa ro'yxatdan chiqadi (oldin yechilmagan — +5 XP, yechilgan — 0).

## Ro'yxatdan o'tish va maktablar

Google/Telegram'dan keyin: rol, ism-familiya, viloyat/shahar → tuman → maktab; o'quvchi yana sinf va harfi (A–G, boshqa). Eski foydalanuvchilar keyingi kirishda to'ldiradi. Maktab va sinfni 30 kunda bir marta o'zgartirish mumkin (birinchi to'ldirish va admin rad etgan raqamni qayta yozish hisoblanmaydi).

Emailni tasdiqlash shart emas (panelda eslatma banneri yo'q). Sozlamalar → «Aloqa ma'lumotlari»da foydalanuvchi xohlasa telefon raqami va/yoki emailini yozib qo'yadi (`Profile.contact_phone`, `contact_email`). Bu maydonlar tasdiqlanmaydi va kirish yoki hisob bog'lashda ishlatilmaydi — begona raqam/email yozib birovning hisobiga kirib bo'lmasligi uchun.

- **Viloyat va tumanlar** — `backend/apps/schools/seeds/regions.json` (14 hudud, 206 tuman/shahar). Manba: Davlat statistika qo'mitasi, ma'muriy-hududiy tuzilmalarni belgilash tizimi (MHOBT/SOATO), <https://stat.uz/img/news/soato-20_04_2022_p90343.xlsx> ([klassifikatorlar sahifasi](https://stat.uz/uz/interaktiv-xizmatlar/statistik-klassifikasiyalar)), 2022-04-20 tahriri, 2026-12-14 da olingan. Shu sanadan keyin tuzilgan tumanlar (masalan, Namangan shahrining yangi tumanlari) faylda yo'q.
- **Maktablar** ro'yxati bo'sh boshlanadi: `/admin/schools` da (har maktab ostida uning foydalanuvchilari ham ko'rinadi — faqat admin'ga) qo'shiladi yoki import qilinadi (`tuman_kodi;raqam;nom`, yoki `manage.py import_schools <fayl> [--dry-run]`; tuman kodi — MHOBT kodi). Ro'yxatda yo'q raqamni o'quvchi o'zi yozadi, admin tasdiqlaydi yoki rad etadi.

## Reyting

`/kabinet/reyting`, `/ustoz/reyting` (faqat login), «Shu oy» va «Umumiy», uchta tab:

- **Global** — o'quvchilar O'zbekiston, o'z viloyati (yoki shahri) va o'z tumani bo'yicha (`GET /rating/leaders/?scope=country|region|district`).
- **Maktabim** — o'z maktabi va o'z sinfi (`scope=school|class`; ustozda faqat maktab).
- **Bellashuv** — maktablar va hududlar bellashuvi: viloyat → tuman → maktab → sinf → o'quvchilar (`GET /rating/`).

Global va Maktabimda: o'z o'rni va oldingi o'ringa qancha XP qolgani, eng yaxshi uchtalik (faqat XP to'plaganlar) va ro'yxatdan o'tgan barcha o'quvchilar, 0 XP bo'lsa ham (100 tadan, «Yana ko'rsatish»). Tumani ko'rsatilmagan o'quvchi faqat O'zbekiston ro'yxatida. Profilda viloyat/tuman, maktab yoki sinf bo'lmasa, tushuntirish va «Profilni to'ldirish» (`/sozlamalar?tahrir=profil` — profil oynasi ochiq) chiqadi.

Bellashuvda: Maktab va sinf balli — eng yaxshi 20 o'quvchi XP yig'indisi, tuman va viloyat — 100 tasi. O'quvchi «Ism F.» va unvon nishoni bilan chiqadi (ism-familiyaga o'xshamagan qiymat — «O'quvchi»). Tasdiq kutayotgan maktab o'quvchisi viloyat va tumanda hisoblanadi, maktab va sinfda emas. Natija 5 daqiqa keshlanadi.

## So'z o'yini

Ingliz va rus tili uchun so'z o'yini: `/games` da ikki til kartasi → «O'ynash» modalida tur va sozlamalar → `/games/soz-oyini/oynash` (so'zlar ekranning o'zida ketma-ket chiqadi). Admin: `/admin/soz-bazasi`.

- To'plamlar: `/games/soz-oyini` (til va daraja) → `/games/soz-oyini/<en|ru>/<a1…c2>`. Har to'plam 30 ta faol so'z, qo'shilgan tartibda (`created_at`) avtomatik hisoblanadi — bazada saqlanmaydi; so'z o'chirilsa, nofaol qilinsa yoki darajasi o'zgarsa, keyingi to'plamlar siljiydi. 2 tagacha to'plam birlashtiriladi. Modalda rejim (aralash harflar / tushib qolgan harf / aralash), taymer (yo'q/15/30/60), jamoalar, tarjima yordami va so'zlar jadvali. O'ynalganlar belgisi brauzerda (`localStorage`). API: `vocabulary/sets/`, `vocabulary/sets/{n}/`, `vocabulary/round/?sets=`.
- `/games` dagi tasodifiy o'yin. Turlar: so'z yig'ish (aralash harflar) va tushib qolgan harf (variantdan tanlash). Tarjima faqat javobdan keyin ko'rinadi. 10/20/30 so'z, har biriga 30 soniya, yakka yoki 2–4 jamoa.
- Ball: to'g'ri javob 10, tez javobga +5. Natijalar serverga saqlanmaydi.
- So'zlar: qo'lda yoki CSV/XLSX import (`word,translation,level,part_of_speech,hint`). Qo'shish, tahrirlash va import — muharrir; o'chirish — faqat admin.
- Test so'zlari (har til va daraja uchun 10 tadan): `docker compose exec backend python manage.py seed_vocabulary`.
- Yangi bog'liqlik (`openpyxl`) tufayli eski dev stack'da bir marta: `docker compose up -d --build -V backend worker`.

## Mavsumiy dizayn

Ochiq sayt ranglari, manzarasi va bosh sahifadagi effekt mavsumga moslashadi. Admin → «Dizayn mavsumi» (`/admin/season`):
Avto (Toshkent oyi bo'yicha), Qish, Bahor, Yoz, Kuz va effekt tugmasi. Sahifani faqat asosiy admin (`ADMIN_EMAIL` akkaunti)
ko'radi va o'zgartiradi; boshqa adminlarga API 403 beradi. API: `GET|PATCH /api/v1/site-settings/`.

## Telegram Mini App

Botda `/start` → «🚀 Darslik365 ni ochish» → sayt Telegram ichida ochiladi va roliga qarab panelga kiradi (student, teacher, admin — admin domenida). Mavjud `Identity(provider=telegram)` qayta ishlatilgan, yangi migratsiya yo'q. Oqim, himoya va **qo'lda sozlash qadamlari** (Railway `MINI_APP_URL`, `set_telegram_webhook`): [`docs/telegram-mini-app.md`](docs/telegram-mini-app.md). Env: `MINI_APP_URL` (majburiy, https), ixtiyoriy `TELEGRAM_WEBAPP_AUTH_MAX_AGE_SECONDS` (3600), `TELEGRAM_WEBAPP_THROTTLE_RATE` (60/min), `TELEGRAM_LINK_CODE_TTL_SECONDS` (300).

## Deploy

Sahifa manzillari inglizcha (`/student`, `/teacher`, `/textbooks`, `…/read`, `/library`). Eski o'zbekcha havolalar `frontend/src/lib/utils/legacy-paths.ts` orqali 308 bilan yo'naltiriladi. Quyidagi matnda eski nomlar uchrasa, yangisi shu jadvalda.

- **To'liq qo'llanma: [`DEPLOY.md`](DEPLOY.md)** — oqim (main = prod, PR → preview), tartib (backend → frontend), env ro'yxati, qo'lda sozlamalar va zaxira.
- **Cloudflare Workers:** `main` ga push'da Workers Builds (`darslik365`) `frontend/` ni o'zi build va deploy qiladi (`npm run cf:build`, sozlama — `frontend/wrangler.jsonc`).
- **Railway:** servis Root Directory = `backend`; `backend/railway.json` (web: pre-deploy `migrate` + `seed_subjects`, health-check `/api/v1/health/`) va `backend/railway.worker.json` (Celery).
- **Tekshiruv:** `GET /api/v1/health/` (backend) va `GET /api/health` (frontend) commit va `api_revision` ni ko'rsatadi; `make deploy-check`.
- Muhit o'zgaruvchilari `frontend/.env.example` da keltirilgan.
- **Google Analytics 4:** `NEXT_PUBLIC_GA_ID` (`frontend/wrangler.jsonc`), faqat production domenida; eventlar va cheklovlar — `frontend/src/lib/analytics/`.

**M2 (foydalanuvchi va profil):** backend `/api/v1/me/*` (profil, onboarding, rol, o'chirish, eksport) va frontend `HttpApi` metodlari tayyor. Auth.js (Google) hali backend tokenlariga ulanmagan — http rejimidagi profil oqimi M3 (JWT) dan keyin to'liq ishlaydi; hozir u backend testlari (`cd backend && uv run pytest`) va mock rejimi bilan qoplangan.

**M3 (email + parol autentifikatsiya):** backend `/api/v1/auth/*` (SimpleJWT: access 15 daq, refresh 30 kun, rotation + blacklist; email tasdiqlash, parol tiklash/almashtirish, throttle va bloklash, xatlar Celery orqali uz/ru/en). Frontend: `/kirish` (Kirish / Ro'yxatdan o'tish tablari), `/parolni-unutdim`, `/parolni-tiklash`, `/email-tasdiqlash`, Sozlamalar → Xavfsizlik (panel banneri keyinroq olib tashlangan — email tasdiqlash ixtiyoriy). Brauzer backend'ga `/api/backend` (BFF) orqali murojaat qiladi — tokenlar brauzerga chiqmaydi.

**M4 (Google, Telegram, email kodi):** `POST /api/v1/auth/google|telegram|otp/request|otp/verify/` — hammasi bir User'ga `Identity` orqali bog'lanadi va bir xil `{access, refresh, user, is_new}` qaytaradi; `GET/POST/DELETE /me/identities/…`, `POST /me/password/set/`. Provayderlar `backend/apps/accounts/providers/` da (umumiy interfeys `verify(payload) -> ProviderIdentity`; SMS/Eskiz uchun interfeys tayyor). Bog'lash qoidalari va xavfsizlik qarorlari — `backend/README.md`. Frontend: Google `id_token` Auth.js `signIn` callback'ida backend'ga almashtiriladi (Google'ning o'z sessiyasi ishlatilmaydi), Telegram va email kodi — Credentials provayderlar; `/kirish` (Google / Telegram / «Email'ga kod yuborish»), `/kod` (6 katak, qayta yuborish taymeri), Sozlamalar → Xavfsizlik (ulangan usullar, parol o'rnatish). Eski oqim (`NEXT_PUBLIC_BACKEND_AUTH`, rol cookie'si) olib tashlangan.

- Lokal ishga tushirish: `frontend/.env.local` ga `AUTH_SECRET` (va ixtiyoriy `GOOGLE_CLIENT_ID/SECRET`, `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`); backend `.env` ga `GOOGLE_CLIENT_ID`, `TELEGRAM_BOT_TOKEN`; `docker compose up -d` (xatlar `docker compose logs worker` da ko'rinadi — dev'da konsol backend; dev'da email kodini `GET /api/v1/dev/otp/?email=…` ham qaytaradi, faqat `OTP_DEV_INBOX`, prod'da yo'q).
- Telegram: @BotFather da bot oching, `/setdomain` bilan sayt domenini bog'lang (lokal `localhost` widget'da ishlamaydi — tunnel/ngrok domeni kerak); bot username → `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`, token → backend `TELEGRAM_BOT_TOKEN`.

**Telegram bot orqali kirish (deep-link, Login Widget emas):** "Kirish" tugmasi yagona `AuthModal` ni ochadi (Google, keyin "Telegram bilan kirish"; mobilda bottom-sheet, desktopda 420px karta). Oqim: brauzer `POST /api/auth/telegram/start` (Next route) → backend `POST /api/v1/auth/telegram/start/` (32 baytli bir martalik token, Redis'da 300 s, IP bo'yicha 10/daq) → Next nonce'ni o'z domenidagi httpOnly `tg_nonce` cookie'siga yozadi → panel ochilishi bilan ikki yo'l ko'rinadi (bitta token): QR kod (5:00 sanoq bilan) va "Telegram bilan kirish" — `t.me/<bot>?start=<token>` ni yangi oynada/ilovada ochadi → foydalanuvchi botda Start bosadi → Telegram `POST /api/v1/auth/telegram/webhook/` (`X-Telegram-Bot-Api-Secret-Token` tekshiriladi, javob xabari webhook javobida) → frontend `GET /api/auth/telegram/status` ni 2 s da so'raydi (tab yashirin bo'lsa to'xtaydi; nonce mos kelmasa 403) → `confirmed` bo'lgach `signIn("telegram-bot", {token})` → backend `POST /auth/telegram/complete/` tokenni bir martalik o'chirib `{access, refresh, user, is_new, profile_completed}` beradi (tokenlar faqat Auth.js shifrlangan cookie'sida). Foydalanuvchi `Identity(provider="telegram", uid=<telegram id>)` bo'yicha — widget bilan bir xil akkaunt. Yangi/profilsiz foydalanuvchi `/onboarding` ga (ism, rol, sinf 1–11 chiplari). Mehmon o'qishi login'siz; `useRequireAuth` oynani faqat saqlash kerak bo'lganda ochadi (hozir: qayd qo'shish).

- Sozlash: backend `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` (ixtiyoriy `TELEGRAM_LOGIN_TTL_SECONDS`, `TELEGRAM_START_THROTTLE_RATE`, `TELEGRAM_STATUS_THROTTLE_RATE`), so'ng `uv run python manage.py set_telegram_webhook https://<backend domeni>` (`--delete`, `--drop-pending`). Railway'da webhook har deploy'da `scripts/predeploy.sh` dagi `set_telegram_webhook --auto` bilan qayta o'rnatiladi (manzil `TELEGRAM_WEBHOOK_BASE_URL` yoki `RAILWAY_PUBLIC_DOMAIN`; sozlanmagan bo'lsa o'tkaziladi, Telegram xatosi deploy'ni to'xtatmaydi) — webhook o'chib qolsa sayt orqali Telegram bilan kirish ishlamaydi. Lokal `telegram-poll` shu botni ishlatsa prod webhook bilan to'qnashadi (409): lokal sinov uchun alohida dev-bot ishlating. Webhook va `getUpdates` polling bir vaqtda ishlamaydi — shu token bilan boshqa bot jarayoni polling qilayotgan bo'lsa to'xtating.
- Telefon bilan kirish (SMS'siz): frontend `NEXT_PUBLIC_TELEGRAM_REQUIRE_PHONE=1` → `start` ga `with_phone: true`; bot `/start` dan keyin «📱 Raqamni yuborish» (`request_contact`) tugmasini beradi, `contact.user_id == from.id` bo'lmasa rad etadi, raqamni `+998XXXXXXXXX` ga keltiradi va `Profile.phone` ga yozadi (shu raqamli profil bor bo'lsa telegram identity unga bog'lanadi). Migratsiya `accounts/0008_auth_phone`. Tafsilot — `BACKEND_CHANGES.md`.
- Chiqish va sessiya: yagona `useSignOut`, tablar orasida `session-sync` (BroadcastChannel), brauzerda 401 da jim refresh + qayta urinish (`session-recovery`), ruxsatsiz (403) uchun alohida sahifa holati — qarang `frontend/CLAUDE.md`.
- Lokal (localhost): Telegram webhook'ni localhost'ga yubora olmaydi — botda Start bosilsa hech narsa bo'lmaydi. Buning o'rniga `docker compose --profile telegram up -d` (`telegram-poll` servisi, `manage.py telegram_poll` — getUpdates long polling, webhook bilan bir xil `handle_update`; bir martalik: `--once`). Webhook ulangan bo'lsa avval `set_telegram_webhook --delete`.
- Google: Cloud Console'da bitta OAuth client; redirect URI `…/api/auth/callback/google`, "Authorized JavaScript origins" ga sayt manzili (Sozlamalar'dagi Google'ni ulash tugmasi uchun). Client ID frontend va backend'da bir xil.
- E2E: `make e2e` (yoki `cd frontend && npx playwright test`; birinchi marta `npx playwright install chromium`).
- Ma'lum cheklovlar: parol almashtirilgach boshqa qurilmalardagi access token o'z muddatigacha (≤15 daq) ishlaydi; refresh single-flight bitta jarayon ichida — bir nechta server instansiyasida bir vaqtdagi refresh'da sessiya kamdan-kam yo'qolishi mumkin. Mijoz IP (throttle/audit): backend `X-Forwarded-For` ga faqat Next serveridan umumiy sir bilan kelganda ishonadi (`FORWARDED_IP_SECRET` = frontend `BACKEND_FORWARD_SECRET`); prod'da ikkalasiga kuchli qiymat bering, proxy ortida bo'lsa `TRUSTED_PROXY_HOPS` ni sozlang.

**Docker portlari:** host'da 5432/6379 band bo'lsa (masalan, lokal Postgres), ildizdagi `.env` ga `POSTGRES_PORT=54329` (yoki `REDIS_PORT`) yozing va `backend/.env` dagi `DATABASE_URL` portini mos qiling. Windows'da 55432 kabi portlar Hyper-V band oralig'iga tushishi mumkin (`netsh interface ipv4 show excludedportrange protocol=tcp`); 54329 unga kirmaydi. Konteynerlar ichida portlar o'zgarmaydi.

**M9 (yordam va aloqa):** backend `apps/support` — `POST /api/v1/support/` (mehmon ham yuboradi; IP bo'yicha 5/soat, honeypot, uzunlik limiti, oddiy spam filtri, yangi xabar staff'ga Celery orqali `SUPPORT_NOTIFY_EMAILS` ga yuboriladi) va `GET /api/v1/me/support/` (o'z murojaatlari va holati). Admin'da `SupportMessage` holati (`new/in_progress/resolved/spam`) va `staff_note` boshqariladi. Frontend: marketing `/yordam` ("Yordam va aloqa" — FAQ + forma), panel `/kabinet/yordam` va `/ustoz/yordam` (forma + "Mening xabarlarim"), mavzu sahifasida "Xato topdingizmi?" dialogi (mavzu va sahifa manzili avtomatik qo'shiladi). Murojaat metodlari (`sendSupport`, `getMySupport`) `NEXT_PUBLIC_BACKEND_AUTH=true` da mock rejimida ham haqiqiy backend'ga boradi. E2E: `frontend/e2e/support.spec.ts`.

**Yuklab olishdan himoya:** Kutubxona bo'limi (`/kutubxona`, `/admin/kutubxona`, `apps/books`) olib tashlangan; ochiq saytda faqat `/textbooks` (maktab darsliklari). Admin panelda bitta «Kitoblar» sahifasi (`/admin/books`), ikki tab: «Maktab darsliklari» va «Analitika» (`?bolim=analitika`). Analitika (`GET /admin/stats/dashboard/?days=7|30|90`): darsliklar soni va holati, betlar, ochilish/yuklab olish/bet ko'rishlari (anonim sanagich), o'quvchilar, tugatilgan kitoblar va xatcho'plar, kunlik grafik, fanlar va sinflar kesimi, eng ko'p o'qilgan darsliklar va betlar, kamchiliklar (PDF, mundarija, matn qatlami, tavsif yo'q, qoralama), sinf × fan qamrovi (qaysi fanda darslik yo'q). Ro'yxatlarning o'z filtrlari (URL'da): «Maktab darsliklari» (`?q=&sinf=&fan=&holat=&til=`; backend `GET /admin/pdf-books/?language=`) Tahrir sahifalari bir xil: chapda bitta forma (asosiy ma'lumot, muqova, tavsif va mundarija) va pastda yopishqoq «N ta o'zgarish saqlanmagan · Bekor qilish · Saqlash» paneli (Ctrl/⌘+S); o'ngda darhol bajariladigan amallar (nashr — saqlanmagan o'zgarish bo'lsa o'chiq, PDF fayl/OCR, yuklab olish, «Xavfli zona»). Saqlanmagan o'zgarish bilan sahifadan chiqishda tasdiq so'raladi; muqova saqlanmasa ma'lumot baribir saqlanadi va muqova o'zgarishi qayta yuborish uchun qoladi. Foydalanuvchi uchun PDF yuklab olish yo'q (o'qish URL'i qisqa muddatli, `inline`, tezlik cheklovi va Origin tekshiruvi; o'qish oynasida nusxa/kontekst menyu/Ctrl+S/P o'chirilgan; eksport faqat o'quvchining o'z yozuvlari, sahifa rasmisiz); PDF va asl muqovani faqat admin yuklab oladi. Batafsil, env va migratsiya: `DEPLOY_BOOKS.md`.

**O'qish oynasi va chizish:** darslik ham, Kutubxona kitobi ham yagona `PdfReader` da ochiladi (eski `BookReader`, matematika/test rejimlari va yon daftar olib tashlangan; `AnswerKeyItem`/`AnswerAttempt` jadvallari bazada qoldi). Sarlavhadagi «Chizish rejimi»: qalam, marker (yarim shaffof, qalin), o'chirgich, undo/redo, 6 rang, 3 qalinlik. Chiziqlar vektor (`drawing`: `{ tool: "pen"|"marker", color, width, points: [[x, y, bosim]] }`, 0..1), **Yozuvlar (chizmalar, belgilar, eslatmalar) faqat foydalanuvchi qurilmasida** (IndexedDB / localStorage), kirgan foydalanuvchida ham serverga yuborilmaydi; backend'da ularni saqlovchi jadval va endpoint yo'q (`books 0009`, `learning 0007` — qaytarilmaydi), «Mening yozuvlarim» sahifasi olib tashlangan. Zoom 50–400%, har kitob uchun qurilmada eslab qolinadi.

**SEO:** har sahifa `generateMetadata` da `lib/seo/metadata.ts` `buildMetadata` orqali (sarlavha shablon bilan ≤ 60, tavsif ≤ 155 belgi, canonical + hreflang uz/uz-Cyrl/ru/en + x-default, Open Graph/Twitter, `og:locale`, keywords; OG rasm — kitob muqovasi yoki umumiy 1200×630). Sarlavha shabloni `%s | darslik365`. Asosiy til — o'zbekcha: `routing.ts` da `localeDetection: false`, `/` doim `/uz` ga (brauzer tili hisobga olinmaydi; foydalanuvchi tanlagan til — `NEXT_LOCALE` cookie). JSON-LD (`lib/seo/jsonld.ts`): Organization, WebSite (+ qidiruv oynasi), BreadcrumbList, Book (darslik va kutubxona kitobi; darslikda `learningResourceType`, `audience`, `publisher`), LearningResource (o'yin mavzusi). O'yin sahifalari o'qituvchiga ochiq va `noindex`. `app/sitemap.ts` — barcha ommaviy sahifalar, darsliklar va kutubxona kitoblari 4 tilda `alternates` (+ `x-default`) bilan (bitta fayl 50 000 URL gacha; kitoblar ~12 000 dan oshsa `generateSitemaps` bilan bo'lish kerak). `app/robots.ts` — yopiq yo'llar `lib/seo/private-paths.ts` da (admin, kabinet, ustoz, kirish, `/oqish`…); shu sahifalar o'zi ham `noindex,nofollow` beradi. Bloklangan AI botlar (`meta-externalagent`) ro'yxati `lib/seo/blocked-bots.ts` da: robots.txt'da `Disallow: /`, `proxy.ts` da 403. `www`siz domen 301 bilan `www`ga o'tadi (`next.config.ts`, domen `NEXT_PUBLIC_SITE_URL` dan). Search Console/Yandex tasdiqlash: `GOOGLE_SITE_VERIFICATION`, `YANDEX_VERIFICATION` (build vaqtida o'qiladi).

**PPTX shablonlar (taqdimotlar):** admin «Taqdimotlar → Shablonlar» tabida (`/admin/taqdimotlar?bolim=shablonlar`; eski `/admin/shablonlar` shu yerga yo'naltiriladi) PowerPoint'da bezalgan `.pptx` shablon yuklaydi (maket nomi = slayd turi, matn joylari Selection Pane nomlari bilan; tekshiruv aniq xato beradi, masalan «points maketida item_3 topilmadi»), «Taqdimot qo'shish»da shablon sifatida faqat yuklangan PPTX shablonlar tanlanadi (kod shablonlari va brauzerdagi JSON renderer olib tashlangan; shablonsiz eski JSON taqdimotlar saytda ko'rinmaydi). Admin «Taqdimotlar» (`/admin/taqdimotlar`) — yagona sahifa, uch tab: «Taqdimotlar» (filtrlar URL'da `?q=&tur=pptx|pdf|html|kod&holat=nashr|qoralama&sinf=&fan=&sahifa=`; ikkala tur uchun bir xil amallar — ko'rish oynasi (sahifa eskizlari + to'liq ekran ko'rgich), PDF/PPTX yuklab olish, tahrirlash, saytda ko'rsatish/yashirish, o'chirish), «Shablonlar» va «Analitika» (`?bolim=analitika`: ko'rsatkichlar, kunlik ochilishlar — anonim sanagich, turlar/fanlar/sinflar, eng ko'p ochilganlar, e'tibor talab qiladiganlar, darsliklar mundarijasi qamrovi). Barcha taqdimotlar (darslik mavzusi va erkin mavzu; `template`, PPTX shablonli `json`, `pdf`, `html`) bitta `admin/presentations/` API'sida va ro'yxatida (forma faqat PPTX/PDF'ni tahrirlaydi, qolganlari — ko'rish, nashr, o'chirish). Ochiq katalog ham bitta: `GET presentations/` → `/taqdimotlar` (`/taqdimot` unga yo'naltiriladi), taqdimot sahifasi `GET presentations/{id}/` → `/taqdimot/<id>`; eski `/decks/` API'si olib tashlangan, «Taqdimot qo'shish» modalida avval tur tanlanadi — Shablon yoki PDF fayl. Darslik mavzusiga bog'langan interaktiv taqdimotlar admin'dan olib tashlangan (`/admin/taqdimot` va eski muharrir `/admin/taqdimotlar/<id>` shu ro'yxatga yo'naltiriladi; eski muharrir kodi olib tashlangan). PPTX shablonli taqdimotning JSON matnlari serverda shablonga joylanadi (python-pptx), Celery worker LibreOffice bilan PDF qiladi va saytda PDF ko'rgichida ochiladi, `.pptx` ham yuklab olinadi. Shablon sozlamasida (kartadagi «Sozlamalar») admin sarlavha va matn shriftini (serverda bor shriftlardan), titul va oddiy slayd uchun sarlavha, matn, karta foni, karta matni va karta chegarasi ranglarini hamda chegara qalinligini tanlaydi — bo'sh qolgan rang shablondan, shrift esa standartdan olinadi. Slaydlar yagona dizaynda chiziladi: standart shriftlar — sarlavhada Playfair Display (backend image'iga o'rnatiladi), matnda Inter; tipografika shkalasi 20 × 11.25" slaydda sarlavha 54pt, karta sarlavhasi 32pt, matn 26–30pt va hech qayerda 22pt dan kichik emas (faqat schema chegarasidagi juda uzun matn kartadan chiqmasligi uchun 16pt gacha kichrayadi); kartalarda accent chiziq, statistika raqamlari va sanalar katta va accent rangda, jadval birinchi ustuni qalin. «Shablonlar» tabidagi «Namuna JSON va limitlar» panelida har slayd type'i namunasi oddiy React/CSS bilan 16:9 slayd ko'rinishida chiziladi (`SlideSample`; sxematik — fon va shriftlar shablondan keladi), JSON esa karta ostida ochiladi. LibreOffice backend image'ida (`backend/Dockerfile`). **HTML renderer (sinov, 1-bosqich):** shablon yuklanganda (va sozlamasi o'zgarganda) backend titul va oddiy slayd fonini matnsiz slayd sifatida LibreOffice'da 1920 × 1080 WebP qilib chiqaradi va PPTX renderer bilan bir xil hisoblangan uslubni (ranglar, shriftlar, xavfsiz hudud, fonning o'rtacha rangi) `PptxTemplate.html_theme` ga yozadi; API'da `html_theme` (`background_url` bilan). Mavjud shablonlar uchun `manage.py template_themes --missing-only` (predeploy'da bir marta). Frontend `SlideRenderer` (`components/presentations/slide-renderer/`) slayd JSON'ini (sxema o'zgarmagan) brauzerda chizadi: `title`, `plan`, `cards_4`, `timeline`, `summary`; `FitText` sig'maguncha shriftni kichraytiradi (eng kami 24px), ranglar WCAG bo'yicha tekshiriladi (matn 4.5, katta matn 3) va yetmasa to'q yoki oqqa almashadi. «Shablon ko'rigi» `/admin/shablon-korigi`: shablon tanlanadi, renderer biladigan barcha type namunasi shu shablonda bitta ro'yxatda; hudud, rang va shrift o'zgarishi saqlanmasdan darhol hamma slaydda ko'rinadi (`POST admin/presentations/templates/{id}/theme-preview/`, LibreOffice'siz), sig'magan yoki kontrasti past slayd qizil; «Saqlash» — shablonga (fon slaydi o'zgarmasa tema darhol qayta hisoblanadi). Sinov sahifasi `/admin/html-taqdimot` («Shablonlar» tabidan havola); PPTX oqimi o'zgarmagan, PDF eksport va qolgan type'lar keyingi bosqichda. Saqlash so'rovi tayyorlashni kutmaydi: javob darrov `queued` holati bilan qaytadi, admin ro'yxati holatni 3 s da so'rab turadi (worker'siz rejimda — `PPTX_RENDER_ASYNC=false` — ish shu jarayonning fon oqimida, `PPTX_RENDER_IN_THREAD`; shablon kartasidagi rasm ham shunday). Batafsil: [`docs/pptx-templates.md`](docs/pptx-templates.md). Lokal sinov (LibreOffice'li worker, fayllar R2 emas `backend/media/` ga): `docker compose -f docker-compose.yml -f docker-compose.pptx.yml up -d --build backend worker`; oddiy holatga — `docker compose up -d --build backend worker`.

**Slayd turi foni (`/admin/shablon-maketi`, «Fon» bo'limi):** har slayd turi uchun fon alohida sozlanadi — shablonning o'z fonlaridan (titul/oddiy) biri, o'z rasm (brauzerda 1920 × 1080 ichiga sig'diriladi va WebP ga siqiladi, mavjud `admin/uploads/` orqali saqlanadi, JPG/PNG/WebP ≤ 15 MB), bir xil rang yoki gradient (ikki rang + yo'nalish); qo'shimcha — rasm `cover/contain` va qoraytirish qatlami (rang + zichlik %). Saqlash: `PptxTemplate.slide_backgrounds` (`{tur: {mode: template|image|color|gradient, …, overlay}}`; migratsiya 0015) — `slide_layouts` dan alohida, lekin shu `PUT …/templates/{id}/layouts/` so'rovi bilan birga (bitta tranzaksiya; `slide_backgrounds` berilmasa fonlar o'zgarmaydi). Fon yo'q turlar avvalgidek shablon fonini chizadi. `SlideRenderer` (`backgrounds` prop) fonni chizadi va matn ranglarini fon yorqinligiga moslaydi (`adaptKind`); maketdagi aniq matn ranglari kontrasti 4.5 dan past bo'lsa sariq banner chiqadi va «Matn rangini fonga moslash» tugmasi ularni tuzatadi. «Qaytadan to'ldirish» (avto) shablon foni/rang/gradientni ko'chiradi (matn ranglari yangi fonga moslanadi); «Boshqa shablondan nusxalash» o'z rasmni ham ko'chiradi — rasm nusxalanmaydi, ikkala shablon bitta faylga havola qiladi (ogohlantiriladi).

**M11 (PDF darsliklar):** admin `/admin/kitoblar` — sinf → fan → nom va PDF (progress bilan yuklash, muqova 1-sahifadan adminning brauzerida pdf.js bilan), tahrirlash, faylni almashtirish, nashr/yashirish (yashirish va o'chirish faqat admin), audit. Ochiq: `/darsliklar` (sinf → fan → kitoblar) va `/darsliklar/<id>?page=N` (sahifa-sahifa o'qish: ◀ ▶, "12 / 240" maydoni, ←/→, mobilda swipe). Backend: `PdfBook` (`apps/content`), `PdfReadProgress` (`apps/learning`); admin `/api/v1/admin/pdf-books/…`, ochiq `/api/v1/pdf-books/…`, `me/pdf-progress/`; mehmon pozitsiyasi `merge-guest-data/` (`pdf_progress`) orqali birlashadi (qoida: `contracts/fixtures/merge-pdf-progress.json`).

- **Saqlash:** prod'da S3-mos (Cloudflare R2): brauzer faylni multipart bilan **to'g'ridan-to'g'ri** R2'ga yuklaydi va imzolangan URL (`PDF_SIGNED_URL_SECONDS`, default 15 daq) bilan Range orqali o'qiydi — baytlar BFF'dan o'tmaydi. Dev'da (`AWS_STORAGE_BUCKET_NAME` bo'sh) fayl backend orqali (`media/`, Range qo'llab-quvvatlanadi, BFF orqali).
- **Admin:** `python manage.py create_admin` (`ADMIN_EMAIL`/`ADMIN_PASSWORD` env'dan; bo'sh bo'lsa xato; idempotent). Qiymatlar kodda/Git'da yo'q. Shu juftlik bilan login formasidan ham kiriladi (M13).
- **Env/R2 CORS:** `backend/.env.example` (PDF_* kalitlari) va `backend/README.md`.

**M13 (env admin, foydalanuvchilar boshqaruvi, tavsif va mundarija):**

- **Env admin:** Railway'dagi `ADMIN_EMAIL`/`ADMIN_PASSWORD` bilan oddiy login formasidan kirilsa, admin akkaunt bazada
  bo'lmasa avtomatik yaratiladi (`role=admin`, `is_env_admin`) va foydalanuvchi to'g'ridan-to'g'ri `/admin` ga tushadi.
  Email kichik harfga keltiriladi, parol `hmac.compare_digest` bilan solishtiriladi; env bo'sh bo'lsa bu yo'l butunlay o'chiq.
  Bu email uchun faqat env paroli o'tadi: Railway'da parol almashsa, keyingi kirishda xesh yangilanadi, eskisi ishlamaydi.
  Mavjud 429 bloklash va throttle shu yo'lga ham ishlaydi; xato doim bir xil (`invalid_credentials`). Env admin emailiga
  ro'yxatdan o'tib bo'lmaydi. Parol hech qayerga (log, `AuthEvent`, `AuditLog`, javob) yozilmaydi.
- **Admin faqat admin panelda:** `src/proxy.ts` (`lib/auth/redirects.ts`) admin rolidagi foydalanuvchini `/darsliklar`,
  `/kabinet`, `/ustoz` va boshqa hamma sahifadan `/admin` ga qaytaradi; yon panelda «saytga o'tish» yo'q, faqat «Chiqish».
  Backend ham o'quvchi API'larida (`/me/library/`, `pdf-progress`, `goals`…) admin uchun 403 beradi (`IsLearner`).
- **Foydalanuvchilar** (`/admin/users`, `/api/v1/admin/users/`, faqat admin): jadval (ism, aloqa, rol, o'qish joyi, oxirgi faollik, sana, holat),
  qidiruv (telefon ham), rol/holat filtri, tartib, sahifalash; «Analitika» (`?bolim=analitika`, `/api/v1/admin/dashboard/users/`); qo'shish (parol yoki bir martalik vaqtinchalik parol), rolni o'zgartirish,
  bloklash/blokdan chiqarish (sessiyalar tugatiladi), o'chirish — har amal tasdiqlanadi. Himoyalar backend'da:
  `env_admin_protected`, `self_action_forbidden`, `last_admin`. Hammasi `AuditLog` ga yoziladi (parolsiz).
- **Tavsif va mundarija:** `PdfBook.description` (≤ 2000) va `PdfBookChapter` (sarlavha, PDF beti ≥ 1, tartib, 2 darajali).
  Wizard'da nom + PDF dan keyin ixtiyoriy «Tavsif va mundarija» qadami (qator qo'shish/o'chirish/surish, «Ommaviy kiritish»:
  `1. Kirish ... 5`); tahrirlash sahifasida ham. Bet PDF betlaridan oshsa `chapter_page_exceeds`. Ochiq
  `GET /pdf-books/{id}/` `description` va `chapters` beradi; o'qish oynasida «Mundarija» paneli (`?page=N`, joriy bo'lim
  ajratiladi) va qisqa tavsif («Batafsil»). E2E: `frontend/e2e/admin-users.spec.ts`, `pdf-books.spec.ts`.

**M12 (faqat PDF darsliklar):** mavzu tizimi (kitob/bob/mavzu, mashqlar, progress, natijalar, maqsadlar,
`import_content`) olib tashlandi; platformada admin yuklagan PDF darsliklar (`PdfBook`) qoladi.

- **Ochiq:** `/darsliklar` — sinf → fan → kitoblar (muqova, nom bo'yicha qidiruv, faqat nashr qilinganlar);
  o'qish `/darsliklar/{id}?page=N`. Bosh sahifa va Ctrl+K qidiruvi shu katalogdan foydalanadi.
  API: `GET /api/v1/pdf-books/`, `pdf-books/subjects/`, `pdf-books/{id}/`, `file-url/`.
- **Kabinet (o'quvchi) va ustoz paneli:** bosh sahifada "Davom ettirish" (oxirgi ochilgan kitob va bet) va
  oxirgi ochilganlar (`GET /me/library/`), "Saqlanganlar" (`GET|PUT|DELETE /me/pdf-bookmarks/{id}/`),
  oxirgi sahifa (`/me/pdf-progress/`). Mehmonning sahifalari va saqlangan kitoblari brauzerda turadi va
  kirgach `POST /me/merge-guest-data/` bilan akkauntga qo'shiladi (eski `maktab365-guest*` kalitlari bir marta tozalanadi).
- **Admin:** `/admin/kitoblar` (PDF kitoblar), `/admin/fanlar` (fanlar: qo'shish, nom, o'tiladigan sinflar (1–11), o'chirish — PDF kitobi bor fan
  o'chmaydi), `/admin/foydalanuvchilar`. Fanlar: `python manage.py seed_subjects` (19 ta asosiy fan; idempotent,
  mavjudiga tegmaydi).
- **Eski manzillar** 308 bilan yo'naltiriladi (`frontend/next.config.ts`): `/pdf-kitoblar*` → `/darsliklar*`,
  `/fanlar*`, `/darsliklar/{slug}[/{mavzu}]`, panel ichidagi eski bo'limlar → `/darsliklar`, `/admin/pdf-kitoblar*` →
  `/admin/kitoblar*`.
- **Migratsiyalar qaytarilmaydi:** `content 0004` va `learning 0004` mavzu tizimi jadvallarini (Book, Chapter, Topic,
  TopicRevision, TopicProgress, eski Bookmark, StudyGoal, RecentView) o'chiradi. Prod'da `migrate` dan oldin Postgres
  zaxirasini oling.
- E2E lokal backend bilan: `E2E_MANAGE_CWD=<backend papkasi> E2E_API_URL=http://localhost:8001 npx playwright test`;
  backend `config.settings.dev`, `CELERY_TASK_ALWAYS_EAGER=true`, `FORWARDED_IP_SECRET=dev-forward-secret` va
  yuqoriroq `AUTH_THROTTLE_RATE` / `SUPPORT_THROTTLE_RATE` / `SUPPORT_BURST_THROTTLE_RATE` bilan (alohida baza, masalan `maktab365_e2e`). Global
  setup `seed_subjects` ni o'zi bajaradi (`E2E_SKIP_SEED=1` — o'tkazib yuborish).

**M14 (sinf va kitob sahifalari, muqova, o'qish qulayliklari, PWA):**

- **Manzillar:** `/darsliklar` (katalog), `/darsliklar/{sinf}` (1–11; sarlavha, ko'rsatkichlar, fan guruhi tablari,
  qidiruv, `?guruh=aniq|tabiiy|tillar|ijtimoiy|sanat&q=`), `/darsliklar/{sinf}/{slug}` (kitob sahifasi: pasport, mundarija,
  namuna, o'xshash kitoblar, yuklab olish, ulashish) va `/darsliklar/{sinf}/{slug}/oqish?page=N` (o'qish oynasi). Eski
  `?grade=N` va `/darsliklar/<uuid>[?page=N]` havolalari `src/proxy.ts` da 308 bilan yangi manzilga o'tadi. SEO:
  `generateMetadata`, OpenGraph, JSON-LD (BreadcrumbList, ItemList, Book), `sitemap.xml`, `robots.txt`.
- **Muqova:** admin kitob qo'shish/tahrirlashda `Avtomatik | PDF ning 1-beti | O'z rasmi` (`cover_mode`); rasm ~600px WebP/JPEG
  ga siqiladi, almashtirilgan eski rasm R2 dan tozalanadi, audit yoziladi; rasm yuklanmasa generativ muqova zaxirada.
- **Backend:** `PdfBook.slug/language/allow_download/download_count`, `Subject.group`; `GET pdf-books/by-slug/{slug}/`,
  `GET pdf-books/{id}/download/` (imzolangan `attachment`, kitobda o'chirib qo'yish mumkin), `GET pdf-books/search/`
  (mundarija bo'limlari), anonim sanagich `POST pdf-books/{id}/stats/` va admin `GET /admin/stats/` (faqat son),
  `POST /admin/pdf-books/{id}/duplicate/`, Telegram bot API `GET /bot/books/`
  (`BOT_API_TOKEN` bilan yoqiladi, `backend/README.md`). Migratsiyalar faqat qo'shuvchi (`content 0008–0011`,
  `analytics 0001`, `learning 0006`); predeploy da `migrate` avtomatik.
- **O'qish oynasi:** fokus rejimi (ingichka sarlavha + 3px progress, «Aa» sozlamalari, suzuvchi pastki navigatsiya bo'lim
  belgilari bilan, belgilangan matn menyusi, «Mavzu» paneli: Xulosa/Taqdimot/Konspekt/Test). Ikki rejim (`?mode=b|v`, standart
  — «Kitob», tanlov eslab qolinadi; eski `?mode=h` — «Kitob»): «Kitob» — ochiq kitob, varaq ag'darish (qarang «Kitob rejimi»
  pastda) va «Uzluksiz» — vertikal scroll (virtualizatsiya: faqat ko'rinayotgan bet ±2 chiziladi); «Sahifalar» thumbnail
  paneli, tanlanadigan matn qatlami, sahifa foni (oddiy/sepiya/qorong'i), zoom 50–300% (10% qadam: sarlavhadagi guruh, Aa,
  `+`/`−`/`0`, ikki marta bosish, pinch, Ctrl+g'ildirak; bitta saqlanadigan holat), to'liq ekran (F), klaviatura yorliqlari (`?`), kitob ichida qidiruv (Ctrl+F; matn qatlami yo'q skaner PDF uchun aniq xabar),
  3 rangli belgilar va qisqa eslatma (mehmonda brauzerda, kirganda serverda; kirgach birlashadi).
- **Kitob rejimi** (`components/pdf/reader/BookView.tsx`, sof mantiq `lib/pdf/book.ts`, `lib/pdf/page-curl.ts`, zoom —
  `hooks/useBookZoom.ts`):
  - **Kutubxona:** o'z curl dvigatelimiz (2D buklanish: clip-path + affin transform + harakatdagi soya), `page-flip` emas — uning
    `getMousePos` i CSS scale'ni hisobga olmaydi (zoom ostida sudrash koordinatalari siljiydi) va HTML rejimi DOM tugunlarini
    o'zi ko'chirib/klonlaydi (React va chizilgan canvas'lar bilan to'qnashadi).
  - **Qanday ishlaydi:** ≥1024px da ikki bet (muqova va juft sonli kitobning oxirgi beti yolg'iz, juft bet chapda), kichigida
    bitta bet. Ag'darish: burchak/chekkani sudrash yoki bosish, ←/→/PgUp/PgDn/Space, pastki navigatsiya, swipe; uzoq sakrash
    (raqam, slider, mundarija) — bitta tez varaq + crossfade. Kitob joylashuvi bir marta hisoblanadi (PDF nisbati, stage dan
    28px ichkarida), keyin oyna yoki Mavzu paneli o'zgarsa faqat «Moslash» masshtabi animatsiya bilan o'zgaradi (CLS 0). Zoom/pan
    — faqat GPU transform (Framer Motion `animate`, prujina ~300ms), fokus nuqtasi joyida; 200ms tinchigach betlar
    `devicePixelRatio × zoom` da (tomoni ≤ 4096px) qayta chiziladi. Zoom > 105% da sudrash — pan (chegarali), ag'darish —
    tugma/klaviatura. Canvas faqat joriy yoyma ±2 betda; `lib/pdf/render-pool.ts` — chizish navbati (2 parallel, keraksizi
    bekor), LRU kesh (12 bet, chiqarilgan canvas 0×0), har chizishdan keyin `page.cleanup()`. URL `?page=` —
    `history.replaceState` (yoymada chap bet). `prefers-reduced-motion` yoki sust qurilma (≤ 2 yadro / ≤ 2 GB) — curl o'rniga
    crossfade, zoom animatsiyasiz. Kitob konteyneri `role="group"`, «77–78-betlar» `aria-live` bilan e'lon qilinadi.
  - **Ma'lum cheklovlar:** toq sonli kitobning oxirgi beti juftlikda (juft/toq tartib buzilmasligi uchun); ag'darish paytida
    matn belgilanmaydi (tinch holatda ishlaydi), zoom > 105% da sichqoncha sudrashi pan bo'lgani uchun matnni belgilab
    bo'lmaydi; bitta bet rejimida varaqning orqasi toza qog'oz; kitob joylashuvi birinchi o'lchamdan — oyna juda
    kattalashtirilsa sifatni `renderScale` ushlab turadi, lekin canvas tomoni 4096px bilan cheklangan.
- **Mavzu materiallari:** Xulosa va slaydli Taqdimot shartnomasi — `docs/api-mavzu-materiallari.md` (hali yozilmagan).
- **Boshqa:** bosh sahifada «Davom ettirish» va «Oxirgi ko'rilganlar» (mehmon ham), global qidiruv (Ctrl+K: kitob, sinf, fan,
  mundarija bo'limi) sayt sarlavhasida ham, admin: statistika («Kitoblar → Analitika», `/admin/kitoblar?bolim=analitika`), ommaviy yuklash
  (`/admin/kitoblar/ommaviy`), nusxalash va qoralamani o'quvchi ko'rinishida ko'rish (`/admin/kitoblar/{id}/korish`).
- **PWA:** `public/sw.js` (faqat production): o'tgan sahifalar va ochiq kitob ma'lumoti keshi, `offline.html`;
  «Oflayn saqlash» butun PDF ni Cache Storage ga yozadi (hajm/xotira ogohlantirishi), boshqaruv `/oflayn`.

**M8 (o'qish jarayoni, PDF darsliklar uchun):** mavzu tizimi olib tashlangani uchun M8 matni (mavzu/mashq progressi)
PDF kitoblarga moslab bajarildi. Backend `apps/learning` (hammasi login talab qiladi, `/api/v1/me/`):

- **O'qilgan holati:** `PdfReadProgress.read_status` (`in_progress|read`, monoton — bir marta `read` bo'lsa pasaymaydi),
  `first_opened_at`, `read_at`. Kitobning oxirgi betiga yetish (PUT yoki mehmon merge'i) yoki `book_read` hodisasi "o'qilgan" qiladi.
  `PUT pdf-progress/{id}/` sahifa uchun idempotent ("qat'iy yangiroq mijoz vaqti yutadi"), holat sahifadan mustaqil.
- **Hodisalar:** `POST events/` (`book_opened` — kitobni "oxirgi ochilganlar"ga qo'yadi, `book_read`), `GET recent/` (oxirgi 20 ta).
- **Rejalar:** `StudyGoal` — `GET|POST goals/`, `GET|PATCH|DELETE goals/{id}/` (`done` idempotent; kitob va muddat ixtiyoriy; 100 tagacha).
- **Bosh sahifa/natijalar:** `GET dashboard/` (davom ettirish, fanlarim, takrorlash kerak, haftalik natija, saqlanganlar, ochiq rejalar),
  `GET results/` (o'qilgan / jarayondagi / takrorlash kerak), `GET teacher/dashboard/` (faqat `teacher`: dashboard + dars beradigan sinflar
  bo'yicha qamrov). "Takrorlash kerak" qoidasi `services/review.py`: boshlangan, tugatilmagan kitob 7 kun ochilmasa.
- **Merge:** `POST merge-guest-data/` o'zgarmadi (idempotent, 500 limit); "o'qilgan" qoidasi ham umumiy kontraktda
  (`contracts/fixtures/merge-pdf-read-status.json`, backend va frontend testlari).
- Mashq/"mashqdan o'tdim" va `last_block_id` PDF'da yo'q (mashq yo'q; "davom ettirish" oxirgi betga — `?page=N` — olib boradi).

Frontend: kabinet `/kabinet` (dashboard), `/kabinet/darsliklar`, `/kabinet/taqdimotlar` (saytdagi taqdimotlar — faqat o'quvchining sinfi); Fanlarim, Natijalar va Saqlanganlar sahifalari olib tashlangan (eski yo'llar panel bosh sahifasiga); ustoz `/ustoz`
(teacher dashboard). Katalog/saqlanganlardagi "O'qilgan" belgisi serverdan (mehmonda oxirgi betga yetilganidan).
Yozuvlar (sahifa, xatcho'p, hodisa) `lib/offline/write-queue.ts` orqali: TanStack Query optimistic update, internet yo'q/sekin bo'lsa
brauzerda (`maktab365-writes:<user>`) navbatga tushadi va internet qaytganda/taymerda qayta yuboriladi, 4xx bo'lsa o'zgarish qaytariladi.
Mehmon ma'lumoti kirgach merge qilinadi; xatoda saqlanadi va oshib boruvchi oraliq bilan qayta uriniladi. E2E: `frontend/e2e/learning.spec.ts`.
Rejalar (goals) navbatsiz: optimistic + rollback, offline'da xato ko'rsatiladi.

**Interaktiv o'yinlar (2-bosqich, frontend):** `/games` — mavzu qidiruvi (300 ms debounce) va chapdagi filtr paneli (fan qatorlari, 1–11 sinf raqamlari — sonlari
`GET games/topics/facets/` dan) URL'da (`?q=&grade=&subject=`), o'yinga tayyor mavzular fan kartalarida (backend
`GET games/topics/?per_subject=4` — har fandan boshidagi 4 ta mavzu, sinf tanlansa shu sinf darsliklaridan; kartadagi «Yana N ta mavzu»
shu fan mavzularini 10 tadan ochadi). Karta 2 qadamli kirish modalini ochadi:
o'yin (Sirli quti, Omad charhi, Arqon tortish — faqat 2 jamoa), jamoalar soni va nomlari, savollar soni (8/12/16/24; mavzuda
yetmaydigani o'chiq). «O'yinni boshlash» savollarni oladi; kirganda statistika uchun server sessiyasi ochiladi (hech narsa sarflamaydi, o'yinni
bloklamaydi). O'yinlar o'qituvchilar uchun. Holat `stores/game.store.ts`
(sessionStorage — sahifa yangilansa tiklanadi). O'yin ekrani `/games/<mavzu>/<o'yin>` va natija `/games/<mavzu>/natija`:
javob serverda `answer_token` bilan tekshiriladi, klaviatura 1–4/A–D. Mavzu panelining «Test» tabida «Interaktiv o'yinlar» bloki
(mavzu ma'lumoti `GET games/topics/<slug>/`). E2E: `frontend/e2e/games.spec.ts` (o'yin API'si mock qilinadi).

**Interaktiv o'yinlar (3-bosqich, o'yin sahnalari):** Sirli quti va Omad charhida to'g'ri javob savol qiyinligiga qarab
10 / 15 / 20 ball (oson / o'rta / qiyin, `lib/games/scoring.ts` `difficultyPoints`), Arqon tortishda +1. Bonus, Bomba va «×2» yo'q —
faqat savollar o'ynaladi.

- _Sirli quti_ — 4 ustunli raqamli qutilar, har quti — bitta savol (qutilar soni = kelgan savollar soni); savol modali (vaqt
  cheklanmagan, ball belgisi bilan); bannerda «Ochilgan: N/M» hisoblagichi; hamma quti ochilsa natija.
- _Omad charhi_ — sektorlar = hali o'ynalmagan savollar (8–24, yozuvi — savol raqami), 4 s aylanish; javobdan keyin tushgan
  sektor charxdan uzilib tushadi va charx qolganlarga bo'linadi (`game.store` `played`, `wheel.ts` `remainingQuestions`);
  ballar tepadagi bannerda (Sirli qutidagi bilan bir xil, `ScoreBanner`); o'ng panelda barcha savollar xaritasi va jarayon;
  savol oynasi Sirli qutidagi bilan bir xil (`QuestionCard.tsx`), vaqt
  cheklanmagan, javobgacha yopilsa savol charxda qoladi; navbat 1→2→3; charxda savol qolmasa natija.
- _Natija sahifasi_ — podium balandligi o'rin bo'yicha (teng ball — bir xil o'rin va balandlik, kubok har bir g'olibda;
  durangda g'oliblar nomi bilan); podium ustuni yoki ro'yxat qatori bosilganda jamoaning batafsil natijasi (o'rin, ball,
  to'g'ri/xato, aniqlik, yetakchidan farq).
- _Arqon tortish_ — ikki jamoa bir vaqtda, har biriga o'z savoli (juft/toq), chap 1–4, o'ng 6–9 klavishlari; xato — 1.5 s blok;
  5 qadam yoki 3:00 tugaganda oldindagi jamoa yutadi (teng — durang), g'olib modali. Bolalar rasmi — vaqtinchalik SVG
  (`components/games/RopeScene.tsx`, rasm bilan almashtiriladi).

**Savol rasmi.** Savolda rasm bo'lsa uchala o'yinda kichik ko'rinishda chiqadi; bosilganda butun ekranda ochiladi
(`components/games/QuestionImage.tsx`, native `<dialog>`; Esc/fon/«Yopish»). Ochiq paytda 1–4/A–D javob bermaydi
(`ImageZoomContext`), Arqonda umumiy 3:00 taymer to'xtaydi (`game.store` `pauseRope`/`resumeRope`).

**Admin «O'yinlar» (`/admin/oyinlar`).** Ikki tab: «Dashboard» (standart) va «Mavzular» (`?bolim=mavzular` yoki filtrlar bilan). Dashboard (`GET /api/v1/admin/games/dashboard/?days=7|30|90`, editor+admin): o'yinlar soni, o'yinchilar, o'rtacha davomiylik, o'ynaladigan mavzular, savollar va «to'liq emas» savollar (variantlar 4 emas, to'g'ri javob 1 emas yoki matn bo'sh); kunlik faollik, o'yin turlari, fanlar va sinflar bo'yicha, eng ko'p o'ynalgan mavzular; «Savollar qamrovi» — sinf → darslik (yoki erkin mavzular) → mavzu: mundarijasi bor har bir darslik ko'rsatiladi (o'yini bo'lmasa ham), darslikda nechta mavzu bor va nechtasida o'yin savollari bor; darslik ochilganda mundarijadagi **barcha** mavzular (boblar va ularning bo'limlari) — savollar, faol, chala, o'yinlar soni va holati; o'yini yo'q (qo'shilmagan yoki savolsiz) mavzu kulrang, qo'shilmagan mavzuni bosish o'yin mavzusini yaratib, uning sahifasini ochadi; har mavzuni «Darslikda ochish» mumkin — modalda faqat shu mavzuning betlari (pdf.js) («Faqat muammolilar» filtri — savoli bor, lekin o'ynalmaydigan yoki chala mavzular). Statistika faqat kirgan foydalanuvchilar o'yinidan (`GameSession`; mehmon o'yini yozilmaydi). O'yin testlari faqat shu bo'limda tahrirlanadi. Mavzu ikki xil:
_darslik mavzusi_ (mundarija bo'limi; `GameTopic.pk == bo'lim id`, eski havolalar ishlaydi) va _erkin mavzu_ (darslikka
bog'lanmagan: nom, sinf, ixtiyoriy fan, «O'yinlarda ko'rsatish»). Ro'yxat filtrlari URL'da (`?q=&sinf=&tur=darslik|erkin&sahifa=`),
har qatorda o'yinga tayyorlik (kamida 8 faol savol). «Yangi mavzu» — tur → darslik uchun sinf → kitob → bo'lim (o'yin mavzusi
bor bo'limlar belgilangan), erkin uchun forma. Mavzu sahifasi (`/admin/oyinlar/<id>?qaytish=<admin yo'li>`): savollar
(`QuestionsEditor` — rasm, import), tayyorlik, sozlamalar yoki darslik ma'lumoti, «O'yinni sinab ko'rish», o'chirish (admin).
«Orqaga» kelgan joyga qaytaradi (faqat `/admin…` yo'llari qabul qilinadi). Darslik mavzu muharriri endi faqat
Asosiy | Taqdimot | O'yin testlari (Xulosa va Konspekt olib tashlandi); «O'yin testlari» tabidan O'yinlar sahifasiga o'tiladi
va qaytiladi. O'quvchi Mavzu panelida Xulosa yo'q (Taqdimot | Konspekt | Test). API: `GET/POST /api/v1/admin/game-topics/`,
`GET/PATCH/DELETE /api/v1/admin/game-topics/<id>/` (ro'yxat filtrlari `?q=&grade=&subject=&kind=&status=&book=`,
admin URL'ida `?q=&sinf=&fan=&tur=&holat=&sahifa=`); ochiq `/games` erkin mavzularni ham ko'rsatadi.

**Interaktiv o'yinlar: dizayn va ovoz.** Tekis ranglar (gradient, nuqtali naqsh, rangli glow yo'q; charx sektorlari — keskin chegarali `conic-gradient`, `lib/games/wheel.ts` `wheelGradient`). Animatsiyalar `globals.css` da (`game-*`), `prefers-reduced-motion` da o'chadi, ovoz qoladi. Ovoz — `hooks/useSound.ts` (WebAudio, fayllarsiz): tugma har o'yin ekranida, holat `localStorage` `d365-sound`, `AudioContext` birinchi bosishda ochiladi, balandlik 0.35.

| Hodisa                                       | Ovoz                       |
| -------------------------------------------- | -------------------------- |
| karta/tile tanlash, modal qadami             | `tap`                      |
| modal yoki quti ochilishi                    | `open`                     |
| to'g'ri / xato javob                         | `correct` / `wrong`        |
| charx ko'rsatkichi urilishi / charx to'xtadi | `tick` / `land`            |
| arqon tortildi                               | `pull`                     |
| oxirgi 10 s (arqon)                          | `beep`                     |
| g'alaba, o'yin tugadi, natija sahifasi       | `win`                      |
| Sirli quti: quti ochildi / to'g'ri / xato    | `reveal` / `okay` / `oops` |
| Sirli quti: bonus / jarima kartasi           | `powerGood` / `powerBad`   |
| Sirli quti: navbat o'tdi / o'yin tugadi      | `next` / `tada`            |

**Sirli quti — maxsus qutilar** (`lib/games/power-ups.ts`). Savolli qutilardan tashqari ~har 3 savolga bitta savolsiz quti (4 tadan kam savolda yo'q), to'rda tasodifiy joyda. Karta quti ochilgan paytda tanlanadi va saqlanadi (yangilansa o'zgarmaydi): yetakchi jamoaga 75% jarima, oxirgisiga 75% bonus, aks holda 50/50; befoyda karta (masalan, 0 ballda bomba) tushmaydi. Bonuslar: Xazina +50, Sovg'a +15, Raketa (yetakchi bilan ball almashish), Bo'ron (boshqalar −15), Magnit (tanlangan jamoadan 5–25 ball olish). Jarimalar: Bomba −10, Banan po'chog'i (oxirgi bilan almashish), Almashuv (tanlangan jamoa bilan), Saxiylik (5–25 ball berish), Bo'sh quti. Ball 0 dan pastga tushmaydi; karta yopilmaydi — albatta qo'llanadi, so'ng navbat o'tadi.

**Prezentatsiyalar (1-bosqich, backend: `apps/presentations`).** Mavzu (mundarija bo'limi) uchun interaktiv slaydlar to'plami:
shablon (12–14 slayd, qo'lda yoki JSON import) yoki PDF (5-bosqich). Hech qanday AI/LLM integratsiyasi yo'q — kontent qo'lda yoki
odam tayyorlagan JSON bilan kiritiladi. Slayd turlari (Pydantic discriminated union, `schemas.py`): `title`, `bullets`, `glossary`,
`steps`, `quiz`, `recap`, `goodbye`, `image`, `compare`; interaktiv — `graph`, `formulaLab`, `hotspots`, `timeline`, `flipcards`,
`match`. Nashr qoidalari: 1-slayd `title`, oxirgisi `goodbye`, kamida bitta interaktiv va bitta `quiz`, slaydda ≤ 120 so'z; matnda faqat
`**qalin**`, `*kursiv*`, `$LaTeX$` (HTML yozishda olib tashlanadi). Xatolar `details` da yo'l bo'yicha (`slides.3.questions.0.answer`).
API: `GET topics/{bo'lim id}/presentation/`, `GET|PUT me/presentation-progress/{id}/`, admin `admin/presentations/` (CRUD, `import/` —
saqlamasdan tekshirish, `{id}/export/`, `{id}/publish|unpublish/`, `samples/{math|bio|tarix|geo}/`). Namunalar (13 slayddan):
`backend/apps/presentations/seeds/*.json`; dev bazaga: `uv run python manage.py seed_presentations` (demo kitoblarga, avval
`seed_demo_books`). Umumiy kontraktlar: `contracts/fixtures/presentation-{expr,rules}.json`.

**Prezentatsiyalar: tayyor HTML taqdimot.** Admin «Yangi taqdimot» oynasida «Tayyor HTML fayl» turini tanlaydi, so'ng
muharrirda (`HtmlDeckEditor`) o'z-o'zidan ishlaydigan `.html` faylni (≤ 10 MB, slaydlar `<section class="slide">`) va muqovani
yuklaydi va nashr qiladi (`POST admin/presentations/{id}/html/`). Fayl ommaviy saqlashda (taxmin qilinmaydigan nom) turadi,
o'quvchi uni `DeckPlayer` ichida `HtmlDeckViewer` (`components/presentations/html-viewer/`) bilan `sandbox="allow-scripts"`
iframe'da ko'radi (cookie/saqlashga kirish yo'q); boshqaruv `postMessage` protokoli bilan (`src/lib/presentations/html-embed.ts`;
xabar manbasi tekshiriladi). Katalog kartasida muqova rasmi. Lokal demo taqdimotlar (`/presentation-demo/<slug>`,
`public/presentations/*/`, `docs/prototype/gen_*.py`) olib tashlangan — HTML taqdimot faqat backend orqali keladi.

**Prezentatsiyalar: PDF taqdimot (to'g'ridan-to'g'ri PDF).** Server PDF'ni rasmga aylantirmaydi, Celery vazifasi yo'q.
PDF yuklangach (`pdf/upload-init` → `upload-complete`) fayl tekshiriladi (sahifalar soni) va `books.pdfmeta.optimize` (qpdf,
object streams) bilan qayta yoziladi: asl fayllarda pdf.js ochishning o'zida butun faylni o'qirdi (240 bet / 24 MB — 92 so'rov),
qayta yozilgani 1–3 Range so'rovida ochiladi. Ochiq javobda `pdf_url` (ommaviy CDN, Range + CORS) va `slide_count`;
pleer `PdfDeckViewer` (pdf.js, canvas, ±2 qo'shni sahifa oldindan, LRU kesh, eskizlar paneli) darrov ochadi — «tayyorlanmoqda»
holati va polling yo'q. Nashr uchun faqat PDF shart. Muqova: admin o'z rasmini yuklashi mumkin
(`POST|DELETE admin/presentations/{id}/cover/`), aks holda admin sahifasi 1-sahifani brauzerda chizib
`POST admin/presentations/{id}/page-cover/` ga yuboradi. Eski PDF'lar: `uv run python manage.py optimize_presentation_pdfs`
(standart — faqat ro'yxat; `--apply` almashtiradi, eski fayl o'chadi, qayta ishga tushirish xavfsiz). Eskirgan ustunlar
(`page_images`, `conversion_*`) bazada qoldi — keyingi bosqichda R2 WebP tozalash va migratsiya.
Admin muharriri: «Tayyorlik» ro'yxati va keyingi qadam, slayd eskizlari (bosilsa shu slayd ochiladi), muqova, sozlamalar.

**Prezentatsiyalar (2-bosqich, frontend).** O'quvchi pleeri `/darsliklar/<sinf>/<kitob>/taqdimot/<bo'lim id>` (`DeckPlayer`,
`frontend/src/components/presentations/`): fan temasi (math/bio/tarix/geo/default), 15 slayd turi — jonli grafik (slayderlar,
ildiz/cho'qqi), formula laboratoriyasi, rasmdagi maydonlar, vaqt chizig'i, ag'dariladigan kartalar, juftlash, bosqichma-bosqich
yechim va izohli test. Matnda `**qalin**`, `*kursiv*`, `$LaTeX$` (KaTeX). Navigatsiya: ←/→/Space, Home/End, F — to'liq ekran, Esc —
o'qish oynasiga, swipe; joriy slayd `?slayd=N`. Kirgan foydalanuvchi jarayoni (`me/presentation-progress/`) saqlanadi va oxirgi
slayddan davom etadi; mehmonda saqlanmaydi. O'qish oynasidagi Mavzu paneli → «Taqdimot» tabida «Interaktiv taqdimot» kartasi.
Ifoda grammatikasi frontend'da ham (`src/lib/presentations/expr.ts`) — umumiy kontrakt testi bilan. Seed rasmlari
`frontend/public/presentations/seed/`.

**Prezentatsiyalar (3-bosqich, admin muharriri).** `/admin/taqdimotlar` — ro'yxat (filtrlar URL'da
`?q=&sinf=&fan=&tema=&holat=&sahifa=`; «Yangi taqdimot» — sinf → darslik → mavzu tanlab shablon qoralama yaratadi, taqdimoti
bor mavzular belgilangan), `/admin/taqdimotlar/<id>` —
muharrir: slaydlar ro'yxati (qo'shish — 15 turdan tanlab, tartib, nusxa, o'chirish), har tur uchun forma va jonli ko'rinish
(o'quvchi pleerining o'zi), saqlash (`PATCH`, xatolar slayd va maydon bo'yicha belgilanadi), «Tekshirish» (nashr qoidalari,
saqlamasdan), JSON import (avval sintaksis va backend tekshiruvi, xatolar slayd/maydon bo'yicha; faqat xatosiz natija qoralamaga
qo'llanadi), JSON eksport (saqlanmagan qoralama ham, format backend eksporti bilan bir xil), fan namunasini yuklash, nashr
(o'zgarishlar saqlangandan keyin) va nashrdan olish/o'chirish (faqat admin). Import va namuna slaydlarni (va fanni) almashtiradi,
nom mavzuniki qoladi. Yangi taqdimot kitob mavzusi sahifasining «Taqdimot» tabidan yaratiladi («Interaktiv taqdimot» kartasi).

**Taqdimotlar katalogi (ochiq).** `/taqdimotlar` — nashr qilingan darsliklardagi barcha nashr qilingan taqdimotlar (sarlavhada
«Taqdimotlar», bosh sahifada «Interaktiv taqdimotlar» bo'limi — 3 ta karta). Filtrlar URL'da (`?q=&sinf=&fan=`): qidiruv (mavzu,
darslik, fan; kirill so'rov ham), sinf va fan chiplari — faqat taqdimoti borlari, soni bilan, biri tanlansa ikkinchisi shunga
qisqaradi. Karta fan temasidagi «mini slayd» (interaktiv turlar va test belgilari), slayd/interaktiv/savol soni; bosilsa pleer.
Backend: `GET /api/v1/presentations/?q=&grade=&subject=&page=` (sinf → fan → darslik → mundarija beti tartibida, slaydlarsiz
karta) va `GET /api/v1/presentations/facets/` (`{total, grades, subjects}`); ikkalasi `AllowAny`, `Cache-Control: public, max-age=60`.
