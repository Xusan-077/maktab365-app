# Telegram Mini App

Foydalanuvchi botda `/start` → «🚀 Darslik365 ni ochish» → sayt Telegram ichida ochiladi va roliga qarab
panelga kiradi (student → `/student`, teacher → `/teacher`, admin → admin domenidagi `/admin`).

## Oqim

1. `/tg` (frontend) `telegram-web-app.js` ni yuklaydi, `initData` ni Auth.js `telegram-webapp` provayderiga beradi.
2. Backend `POST /api/v1/auth/telegram/webapp/` imzoni (`HMAC("WebAppData", BOT_TOKEN)`), `auth_date` ni
   (`TELEGRAM_WEBAPP_AUTH_MAX_AGE_SECONDS`, standart 1 soat) tekshiradi. Rol **faqat bazadan**.
3. Telegram ID — mavjud `Identity(provider=telegram)`. Ulangan bo'lsa — sessiya; aks holda `needs_link`:
   - «Akkauntim bor»: saytdagi **Sozlamalar → Xavfsizlik → «Telegram Mini App» → «Kod olish»** (8 belgi, 5 daqiqa, bir marta)
     yoki email+parol (`webapp/link/`);
   - «Yangi akkaunt ochish» (`webapp/signup/`).
     Keyingi safar so'ralmaydi. Uzish: Sozlamalar → kirish usullari (oxirgisini o'chirib bo'lmaydi) yoki chiqish.
4. Admin: sessiya cookie'si domenga bog'liq, shuning uchun xodim `ADMIN_URL` domenidagi `/tg` da kiradi
   (asosiy domen initData'ni hash orqali admin domeniga uzatadi). Admin domenida faqat Telegrami bog'langan
   xodim kiradi — avval o'quvchi domenida kod bilan ulang (xodim 403 `staff_use_admin_panel` olsa ham ulanadi).

## Himoya

- Backend: `IsRole` / `IsLearner` o'zgarmagan; o'quvchi tokeni admin API'da 403. Frontend: proxy + `AccountGate`.
- Throttle: `AuthRateThrottle` (IP), parol yo'li `AuthEmailThrottle` + lockout.
- Cookie va ramka sarlavhalari **o'zgartirilmagan** (sayt `X-Frame-Options`/CSP bermaydi). Mobil va desktop
  Telegram'da cookie birinchi tomon. Telegram Web (iframe) uchun Auth.js cookie'lari `SameSite=None; Secure; Partitioned`
  bo'lishi kerak — hozircha qilinmagan (qaror: faqat mobil/desktop).

## Qo'lda sozlash (BotFather, Railway, Cloudflare)

1. **BotFather**: mavjud bot (`TELEGRAM_BOT_USERNAME`) bilan ishlaydi. Ixtiyoriy: `/setdomain` Login Widget uchun
   (Sozlamalarda ulash) — Mini App'ga kerak emas. `/mybots → Bot Settings → Menu Button` ni qo'lda emas,
   quyidagi buyruq o'rnatadi.
2. **Railway (backend) env**: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` (mavjud),
   **yangi**: `MINI_APP_URL=https://darslik365.uz/uz/tg` (https majburiy; kanonik domen + til, qo'shimcha yo'naltirishsiz). Ixtiyoriy: `TELEGRAM_WEBAPP_AUTH_MAX_AGE_SECONDS`,
   `TELEGRAM_LINK_CODE_TTL_SECONDS`, `TELEGRAM_WEBAPP_THROTTLE_RATE` (standart 60/daq; `/tg` har ochilganda kiradi).
3. **Cloudflare (frontend) env**: o'zgarish kerak emas (`ADMIN_URL` mavjud bo'lsa shu ishlatiladi).
4. Deploy'dan keyin webhook va menu tugmasini o'rnating (predeploy `--auto` buni o'zi ham qiladi):
   `python manage.py set_telegram_webhook https://<backend-domen>` — `setWebhook` + `setChatMenuButton`.
5. Tekshiruv: botda `/start` → tugma → Mini App ochiladi; ulanmagan akkaunt uchun kod oling va kiriting.
