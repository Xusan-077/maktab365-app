# Deploy: mavzu testi, XP va unvonlar

## 0. Zaxira (tasdiqlanmaguncha push yo'q)

Prod Postgres'da hozir zaxira ham, jadval ham yo'q.

- **Asosiy:** Railway → `respectful-love` → Postgres → **Backups** → Create backup.
- **Qo'shimcha nusxa (kompyuterga, OneDrive'dan tashqariga).** Git Bash; bu buyruq prod'da sinab ko'rilmagan:
  ```bash
  mkdir -p /c/Users/Acer_Predator-PC/maktab365-backups && cd /c/Users/Acer_Predator-PC/maktab365-backups
  railway ssh -p d31ac63c-f1f3-4473-bc32-46d5946f8090 -e production -s Postgres -- sh -c 'pg_dump -Fc "$DATABASE_URL" | base64' > prod.b64
  base64 -di prod.b64 > prod.dump
  docker run --rm -i postgres:18 pg_restore --list < prod.dump | grep -c "TABLE DATA"   # 0 dan katta bo'lsin
  ```

## 1. Migratsiyalar (`learning`)

| Migratsiya | Nima qiladi | Mavjud ma'lumot |
| --- | --- | --- |
| 0010 | 3 yangi jadval, `topicprogress.best_stars` ustuni va cheklovi | o'zgarmaydi |
| 0011 | `best_score >= 70` qatorlarda `best_stars = 1` | faqat yangi ustun yoziladi |
| 0012 | `best_stars` ga DB default 0 (eski kod yoza olsin) | o'zgarmaydi |

Hech narsa o'chirilmaydi. Yangi env o'zgaruvchi kerak emas, R2 fayllariga tegilmaydi.

## 2. Tartib

`main` ga merge Railway (web, celery, pages-worker) va Cloudflare'ni **bir vaqtda** ishga tushiradi, Railway CI'ni kutmaydi. Shuning uchun ikki PR:

1. **Backend:** `deploy/xp-backend` → PR → CI `backend` yashil → merge.
   Tekshiruv: `/api/v1/health/` da yangi commit va `api_revision: 6`; Railway logida 0010–0012 `OK`; `/api/v1/me/xp/` → 401.
   Oraliqda eski saytdagi o'qish oynasi testi natijasi saqlanmaydi (xato ko'rinmaydi).
2. **Frontend:** `feat/xp-unvon` → PR → CI yashil → merge.
   Tekshiruv: `/api/health` da `compatible: true`, `required_api_revision: 6`; `/uz/kabinet/oyinlar` panelga yo'naltiradi; bitta test yechib ko'rish.

`e2e` check `main` da bu o'zgarishlardan oldin ham qizil (48e02ce).

## 3. Orqaga qaytish

Avval frontend, keyin (kerak bo'lsa) backend.

- **Frontend:** Cloudflare → Workers → `darslik365` → Deployments → oldingi versiya → Rollback. Versiya ID'sini 2-bosqichdan oldin yozib oling.
- **Backend:** Railway → servis → Deployments → Rollback. Hozirgi nuqtalar: web `29f07cfa`, celery `1be2e204`, pages-worker `81dcbb44`.
- Keyin git'da PR'ni revert qiling, aks holda keyingi push xatoni qaytaradi.
- **Migratsiyani orqaga qaytarmang** (`migrate learning 0009` XP'ni o'chiradi). Eski kod yangi sxema bilan ishlaydi. Istisno: testi bor foydalanuvchi, savol yoki mavzuni eski kodda o'chirish FK xatosi beradi, shuning uchun oldinga tuzatish afzal.
- 0010 o'tib, 0012 o'tmay qolsa: `ALTER TABLE learning_topicprogress ALTER COLUMN best_stars SET DEFAULT 0;`
- **Oxirgi chora:** zaxirani tiklash (zaxiradan keyin yozilgan ma'lumot yo'qoladi).
