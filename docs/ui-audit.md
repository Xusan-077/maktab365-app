# UI audit: sahifalar, menyular, takrorlar va yetim sahifalar

Sana: 2026-12-10 · Qamrov: `frontend/` · Usul: kodni statik tahlil qilish (route fayllari, menyu ta'riflari,
import grafi, havolalar qidiruvi). Sayt brauzerda ishga tushirilib tekshirilmagan.

Barcha URL oldida til prefiksi bor: `/{uz|uz-Cyrl|ru|en}`. Komponent yo'llari `frontend/src/components/` ga nisbatan.

## 0. Eng muhim topilmalar

1. **Buzuq havola:** bosh sahifa footeridagi «Aloqa» `/aloqa` ga olib boradi (`site/SiteFooter.tsx:93`), bunday sahifa ham, redirect ham yo'q — 404 chiqadi.
2. **Yetim sahifa:** `/oflayn` ga faqat ishlatilmayotgan eski footer havola beradi.
3. **Yetimga yaqin:** `/games/soz-oyini` va `/games/soz-oyini/[til]/[daraja]` — menyudan ham, `/games` dan ham, sitemap'dan ham havola yo'q.
4. **O'lik kod:** eski `layout/SiteHeader`, `layout/SiteFooter`, `layout/MainNav` va boshqalar hech qayerda chizilmaydi (5-bo'lim).
5. **Takrorlar:** `BookCard` va `BookCover` uchtadan, `Breadcrumbs` ikkita (ikkalasi ham jonli).

## 1. Menyular

| Menyu | Qayerda | Bandlar | Fayl |
| --- | --- | --- | --- |
| **H** — sayt sarlavhasi | `(marketing)` sahifalari | Bosh sahifa, Darsliklar, Taqdimotlar, Kutubxona, O'yinlar; qidiruv, til, mavzu, avatar menyusi; staff uchun «Boshqaruv paneli» | `site/SiteHeader`, `site/SiteNav` |
| **F** — to'liq footer | faqat `/` | Darsliklar, Taqdimotlar, Kutubxona, Loyiha haqida, Telegram; Aloqa, Yordam markazi, Shartlar, Maxfiylik | `site/SiteFooter` |
| **f** — ixcham footer | qolgan ochiq sahifalar | Shartlar, Maxfiylik | `site/SiteFooter` |
| **O'** — o'quvchi paneli | sidebar / mobil tab | Bosh sahifa, Darsliklar (ochiq saytga chiqaradi), Fanlarim, Natijalar, Saqlanganlar; pastda Yordam, Sozlamalar | `layout/app-nav.ts`, `AppSidebar`, `AppMobileNav` |
| **U** — ustoz paneli | sidebar / mobil tab | Bosh sahifa, Darsliklar, Taqdimotlar (Shaxsiy / Websaytdagi), O'yinlarim (Shaxsiy / Websaytdagi), Saqlanganlar; pastda Yordam, Sozlamalar | shu fayllar |
| **A** — admin | sidebar / mobil tab | Dashboard; Kitoblar (Darsliklar, Kutubxona, Analitika); O'yinlar (Dashboard, Mavzular); So'z bazasi; Taqdimotlar (Ro'yxat, Shablonlar, Analitika); Xabarlar; Fanlar; Foydalanuvchilar (faqat admin) | `admin/admin-nav.ts`, `admin/AdminShell` |
| **M** — avatar menyusi | barcha qobiqlar (admin'dan tashqari) | Panelga o'tish, Yordam, Sozlamalar, Chiqish | `layout/UserMenu` |

## 2. Sahifalar

«Kirish» ustuni: H/F/f/O'/U/A/M — yuqoridagi menyular; «ichki» — boshqa sahifadagi tugma yoki karta orqali.

### 2.1. Ochiq sayt

| URL | Nima qiladi | Kirish | Komponentlar |
| --- | --- | --- | --- |
| `/` | Bosh sahifa: davom ettirish, darsliklar/o'yinlar paneli, sinflar, taqdimotlar, fan yo'nalishlari, yangi kitoblar, Telegram | H, logo | `home/{HomeHero,ContinueSection,HomeOffer,HomeSections,PresentationsSection,HomeSkeleton}` |
| `/darsliklar` | Darsliklar katalogi, filtrlar URL'da | H, F, O' | `catalog/{CatalogFilters,CatalogFilterSheet,CatalogResults,CatalogSkeleton}`, `site/Breadcrumbs` |
| `/darsliklar/[sinf]/[slug]` | Kitob sahifasi: muqova, mundarija, o'yinlar, o'xshash kitoblar, xato haqida xabar | ichki (katalog, bosh sahifa, qidiruv) | `pdf/book/{BookPageContent,BookSections}`, `book/BookPageSkeleton` |
| `/darsliklar/[sinf]/[slug]/oqish` | PDF o'qish oynasi: xatcho'p, izoh/chizish, qidiruv, mundarija, Mavzu paneli | ichki | `pdf/{PdfReaderLoader,PdfReader}`, `topic/TopicPanel` |
| `/darsliklar/[sinf]/[slug]/taqdimot/[mavzu]` | Mavzu taqdimoti pleeri | ichki (Mavzu paneli, taqdimot kartasi) | `presentations/DeckPlayer` |
| `/taqdimotlar` | Taqdimotlar katalogi | H, F | `presentations/catalog/{PresentationsCatalogView,PresentationCatalogCard}` |
| `/taqdimot/[id]` | Erkin mavzu taqdimoti (PDF ko'rgich) | ichki (katalog kartasi) | `template-decks/DeckPageView`, `presentations/PdfDeckViewer` |
| `/kutubxona` | Darslikdan tashqari kitoblar katalogi | H, F | `books/{BooksFilterBar,BooksResults,BookCard}`, `site/{Breadcrumbs,Pagination}` |
| `/kutubxona/[ref]` | Kutubxona kitobi sahifasi | ichki | `books/BookDetailView`, `site/Breadcrumbs` |
| `/kutubxona/[ref]/oqish` | Kutubxona kitobini o'qish | ichki | `pdf/PdfReaderLoader` |
| `/games` | O'yin mavzulari katalogi va «So'z o'yini» kartalari (modal) | H | `games/{GamesView,GameStartModal}`, `word-game/{WordLanguageCards,WordStartModal}` |
| `/games/[topicSlug]` | Mavzu landing sahifasi, uchta o'yin | ichki (katalog, kitob sahifasi), sitemap | `games/GameTopicLanding` |
| `/games/[topicSlug]/[game]` | O'yin sahnasi (quti, g'ildirak, arqon) | ichki (boshlash modali) | `games/{GamePlayView,BoxGame,WheelGame,RopeGame}` |
| `/games/[topicSlug]/natija` | O'yin natijasi, podium | ichki (o'yin tugagach) | `games/GameResultView` |
| `/games/soz-oyini` | So'z o'yini: til va daraja tanlash | **faqat so'z o'yini ichidan** | `word-game/WordGameSetup` |
| `/games/soz-oyini/[til]/[daraja]` | Shu darajaning to'plamlari | **faqat `/games/soz-oyini` dan** | `word-game/{WordSetsView,WordSetModal}` |
| `/games/soz-oyini/oynash` | So'z o'yini ekrani | ichki (modal) | `word-game/WordGamePlay` |
| `/loyiha-haqida` | Loyiha haqida | F | `layout/{Breadcrumbs,PageHeader}` |
| `/yordam` | Savol-javob va murojaat formasi | F | `home/FaqSection`, `support/SupportForm`, `layout/{Breadcrumbs,PageHeader}` |
| `/shartlar` | Foydalanish shartlari (matn tayyor emas, `noindex`) | F, f | `site/LegalPage` |
| `/maxfiylik` | Maxfiylik siyosati (matn tayyor emas, `noindex`) | F, f | `site/LegalPage` |
| `/oflayn` | Oflayn saqlangan kitoblarni boshqarish | **yo'q (yetim)** | `pdf/OfflineManager`, `layout/PageHeader` |

### 2.2. Kirish va hisob

| URL | Nima qiladi | Kirish | Komponentlar |
| --- | --- | --- | --- |
| `/?kirish=1` (modal) | O'quvchi/ustoz kirishi: Google, Telegram | H «Kirish», himoyalangan sahifa | `auth/AuthModal` |
| `/onboarding` | Birinchi kirish: rol va profil | avtomatik redirect | `cabinet/OnboardingView` |
| `/kirish` | Admin/muharrir kirishi | to'g'ridan-to'g'ri URL, `/admin` redirect'i (ataylab menyuda yo'q) | `login/AdminLoginView` |
| `/parolni-unutdim` | Parol tiklash so'rovi | ichki (`/kirish`) | `auth/ForgotPasswordView` |
| `/parolni-tiklash` | Yangi parol | emaildagi havola | `auth/ResetPasswordView` |
| `/email-tasdiqlash` | Emailni tasdiqlash | emaildagi havola | `auth/VerifyEmailView` |
| `/sozlamalar` | Profil, xavfsizlik, ulangan hisoblar, ma'lumot eksporti | O', U, M | `cabinet/{AccountGate,SettingsView}`, `cabinet/settings/*` |

### 2.3. O'quvchi kabineti

| URL | Nima qiladi | Kirish | Komponentlar |
| --- | --- | --- | --- |
| `/kabinet` | Davom ettirish, haftalik ko'rsatkichlar, fanlarim, rejalar | O', M | `cabinet/LibraryHome` |
| `/kabinet/fanlar` | Boshlangan fanlar va ulush | O', ichki | `cabinet/SubjectsView` |
| `/kabinet/natijalar` | O'qilgan, jarayondagi, takrorlash kerak kitoblar | O' | `cabinet/ResultsView` |
| `/kabinet/saqlanganlar` | Saqlangan darsliklar | O', ichki | `cabinet/SavedView` |
| `/kabinet/yordam` | Murojaat va «Mening xabarlarim» | O', M | `cabinet/HelpView`, `support/*` |

### 2.4. Ustoz paneli

| URL | Nima qiladi | Kirish | Komponentlar |
| --- | --- | --- | --- |
| `/ustoz` | Ustoz bosh sahifasi | U, M | `cabinet/LibraryHome` |
| `/ustoz/darsliklar` | Panel ichidagi katalog | U | `catalog/{CatalogFilterBar,CatalogResults}` |
| `/ustoz/darsliklar/[sinf]/[slug]` | Kitob sahifasi (panel ichida) | ichki | `pdf/book/BookPageContent` |
| `/ustoz/taqdimotlar` | O'z PDF taqdimotlari: yuklash, o'chirish | U (Shaxsiy) | `teacher-presentations/{TeacherPresentationsView,TeacherPresentationCard,UploadPresentationDialog}` |
| `/ustoz/taqdimotlar/[id]` | O'z taqdimotini to'liq ekranda ko'rsatish | ichki | `teacher-presentations/TeacherPresentationView` |
| `/ustoz/taqdimotlar/katalog` | Saytdagi taqdimotlar | U (Websaytdagi) | `teacher-presentations/TeacherPresentationCatalogView`, `catalog/PanelFilterBar` |
| `/ustoz/taqdimotlar/katalog/[id]` | Erkin taqdimot (panel ichida) | ichki | `template-decks/DeckPageView` |
| `/ustoz/oyinlarim` | O'z o'yinlari | U (Shaxsiy) | `teacher-games/{TeacherGamesView,TeacherGameCard}` |
| `/ustoz/oyinlarim/yangi` | O'yin yaratish | ichki | `teacher-games/TeacherGameFormView` |
| `/ustoz/oyinlarim/[id]/tahrirlash` | O'yinni tahrirlash | ichki | `teacher-games/TeacherGameFormView` |
| `/ustoz/oyinlarim/[id]/oynash` | O'z o'yinini boshlash | ichki | `teacher-games/TeacherGamePlayView` |
| `/ustoz/games` | Saytdagi o'yinlar | U (Websaytdagi) | `teacher-games/TeacherGameCatalogView`, `catalog/PanelFilterBar` |
| `/ustoz/saqlanganlar` | Saqlangan darsliklar | U | `cabinet/SavedView` |
| `/ustoz/yordam` | Murojaat va xabarlar | U, M | `cabinet/HelpView` |

### 2.5. Admin panel

| URL | Nima qiladi | Kirish | Komponentlar |
| --- | --- | --- | --- |
| `/admin` | Dashboard: ko'rsatkichlar, faollik, tezkor amallar | A, M | `admin/DashboardView` |
| `/admin/kitoblar` (`?bolim=kutubxona\|analitika`) | Darsliklar, Kutubxona, Analitika tablari | A | `admin/{BooksAdminView,PdfBooksView,BooksDashboard}`, `admin/library/LibraryView` |
| `/admin/kitoblar/yangi` | Yangi darslik ustasi | ichki | `admin/PdfBookWizard` |
| `/admin/kitoblar/ommaviy` | Ko'p PDF yuklash | ichki | `admin/BulkUploadView` |
| `/admin/kitoblar/[id]` | Darslik tahriri | ichki | `admin/PdfBookEditView`, `admin/textbook/*` |
| `/admin/kitoblar/[id]/korish` | Qoralamani oldindan ko'rish | ichki | `admin/AdminBookPreview` |
| `/admin/kitoblar/[id]/mavzu/[mavzuId]` | Mavzu materiallari: asosiy, taqdimot, testlar | ichki | `admin/topic/TopicMaterialsView` |
| `/admin/kutubxona/yangi` | Yangi kutubxona kitobi | ichki | `admin/library/LibraryEditor` |
| `/admin/kutubxona/[id]` | Kutubxona kitobi tahriri | ichki | `admin/library/LibraryEditor` |
| `/admin/kutubxona/turlar` | Kitob turlari | ichki | `admin/library/BookTypesView` |
| `/admin/oyinlar` (`?bolim=mavzular`) | Dashboard va mavzular | A | `admin/games/{GamesAdminView,GamesDashboard,GameTopicsView}` |
| `/admin/oyinlar/[id]` | Mavzu savollari va sozlamalari | ichki | `admin/games/GameTopicView` |
| `/admin/soz-bazasi` | So'zlar: import, eksport, ommaviy amallar | A | `admin/vocabulary/VocabularyView` |
| `/admin/taqdimotlar` (`?bolim=shablonlar\|analitika`) | Ro'yxat, PPTX shablonlar, analitika | A | `admin/template-decks/{DecksAdminView,DecksPage,TemplatesView,DecksDashboard}` |
| `/admin/shablon-maketi` | Slayd maketi studiyasi | ichki (Shablonlar tabi) | `admin/template-decks/layout-editor/SlideLayoutEditor` |
| `/admin/xabarlar` | Foydalanuvchi murojaatlari | A | `admin/MessagesView` |
| `/admin/fanlar` | Fanlar CRUD | A | `admin/SubjectsView` |
| `/admin/foydalanuvchilar` | Foydalanuvchilar, rollar, bloklash | A (faqat admin) | `admin/{AdminOnly,UsersView}` |

### 2.6. Texnik route'lar

| URL | Vazifasi |
| --- | --- |
| `/dev/ui`, `/dev/api-status`, `/dev/site` | Faqat development (production'da 404), menyuda yo'q — ataylab |
| `/[...rest]`, `/kabinet/[...rest]`, `/ustoz/[...rest]` | 404 sahifalari |
| `/api/auth/[...nextauth]`, `/api/auth/telegram/{start,status}` | Kirish |
| `/api/account/password` | Parolni almashtirish |
| `/api/backend/[...path]` | Backend'ga proxy (BFF) |
| `/api/health` | Sog'lik tekshiruvi |
| `/robots.txt`, `/sitemap.xml` | SEO |

## 3. Asosiy funksiyalar

| Funksiya | Qayerda | Asosiy komponent / backend app |
| --- | --- | --- |
| Darslik katalogi va filtrlash | `/darsliklar`, `/ustoz/darsliklar` | `catalog/*` · `content` |
| PDF o'qish, xatcho'p, izoh, chizish, qidiruv | `…/oqish` | `pdf/*` · `content`, `learning` |
| Oflayn saqlash | o'qish oynasi, `/oflayn` | `pdf/{OfflineButton,OfflineManager}` |
| Qidiruv | sarlavha va panel topbar'i | `layout/PanelSearch` (admin'da alohida `AdminSearch`) |
| Kutubxona | `/kutubxona`, admin | `books/*`, `admin/library/*` · `books` |
| Mavzu o'yinlari | `/games` | `games/*` · `games` |
| So'z o'yini | `/games`, `/games/soz-oyini` | `word-game/*` · `vocabulary` |
| Ustoz o'yinlari | `/ustoz/oyinlarim` | `teacher-games/*` · `teacher_games` |
| Mavzu taqdimotlari | `/taqdimotlar`, admin | `presentations/*`, `admin/template-decks/*` · `presentations` |
| Ustoz taqdimotlari | `/ustoz/taqdimotlar` | `teacher-presentations/*` · `teacher_presentations` |
| Progress, natijalar, rejalar | kabinet va ustoz | `cabinet/*` · `learning` |
| Murojaatlar | `/yordam`, panel yordami, kitob sahifasi, admin xabarlar | `support/*` · `support` |
| Kirish, rollar, admin subdomeni | modal, `/kirish`, `proxy.ts` | `auth/*` · `accounts` |
| Tillar, mavzu (light/dark) | sarlavha/topbar | `site/SiteLocaleMenu`, `layout/{LanguageSwitcher,ThemeToggle}` |
| Statistika | admin dashboard va analitika | `analytics` va admin endpoint'lari |

## 4. Takrorlanishlar

### 4.1. Takrorlanayotgan sahifalar

| Juftlik | Holati | Baho |
| --- | --- | --- |
| `/darsliklar` ↔ `/ustoz/darsliklar` | Natijalar bitta (`CatalogResults`), filtr UI ikki xil (`CatalogFilters`+`CatalogFilterSheet` ↔ `CatalogFilterBar`) | Filtrlarni birlashtirish mumkin |
| `/darsliklar/[sinf]/[slug]` ↔ `/ustoz/darsliklar/[sinf]/[slug]` | Bitta `BookPageContent` | Ataylab, muammo emas |
| `/taqdimotlar` ↔ `/ustoz/taqdimotlar/katalog` | Bir xil katalog, ikki alohida view (karta umumiy) | Birlashtirishga nomzod |
| `/taqdimot/[id]` ↔ `/ustoz/taqdimotlar/katalog/[id]` | Bitta `DeckPageView` | Ataylab |
| `/games` ↔ `/ustoz/games` | Bir xil mavzular, ikki alohida view (`GamesView` ↔ `TeacherGameCatalogView`) | Birlashtirishga nomzod; `GamesView` da `basePath` prop allaqachon bor |
| `/games` modali ↔ `/games/soz-oyini` | So'z o'yinini sozlashning ikki yo'li | Bittasini asosiy qilish kerak |
| `/kabinet/{saqlanganlar,yordam}` ↔ `/ustoz/{saqlanganlar,yordam}`, `/kabinet` ↔ `/ustoz` | Bitta komponent, rolga qarab | Ataylab |
| `/yordam` ↔ `/kabinet/yordam`, `/ustoz/yordam` | Bitta `SupportForm`, ikki xil qobiq | Qabul qilsa bo'ladi |

### 4.2. Bir xil ishni qiladigan komponentlar

| Vazifa | Nusxalar | Izoh |
| --- | --- | --- |
| Sayt sarlavhasi | `site/SiteHeader` (jonli), `layout/SiteHeader` (o'lik) | Eskisini o'chirish mumkin |
| Footer | `site/SiteFooter` (jonli), `layout/SiteFooter` (o'lik) | Eskisini o'chirish mumkin |
| Ochiq menyu | `site/SiteNav` (jonli), `layout/MainNav` + `nav-items.ts` (o'lik) | |
| Kitob kartasi | `site/BookCard`, `pdf/PdfBookCard`, `books/BookCard` | Uchalasi jonli; birinchi ikkitasi bir xil darslik uchun |
| Kitob muqovasi | `site/BookCover`, `pdf/BookCover` (+`GeneratedCover`), `books/BookCover` | Uchalasi jonli |
| Breadcrumbs | `site/Breadcrumbs`, `layout/Breadcrumbs` | `layout/` ni faqat `/loyiha-haqida`, `/yordam` ishlatadi |
| Sahifalash | `site/Pagination`, `admin/Pagination` | Ochiq va admin uslubi |
| «Davom ettirish» kartasi | `cabinet/ContinueCard`, `site/ContinueReadingCard`, `pdf/book/contents/ContentsResumeCard` | |
| O'qish progressi | `site/BookProgress`, `books/BookCardProgress`, `book/BookHeroProgress` | |
| Til tanlash | `layout/LanguageSwitcher`, `site/SiteLocaleMenu` | |
| Qidiruv | `layout/PanelSearch`, `admin/AdminShell` ichidagi `AdminSearch`, `layout/SearchForm` (o'lik) | |
| O'chirishni tasdiqlash | `admin/ConfirmDialog`, `teacher-games/DeleteTeacherGameDialog`, `teacher-presentations/DeleteTeacherPresentationDialog` | `ConfirmDialog` ni `ui/` ga ko'chirib umumiy qilish mumkin |
| Slayd chizish | `presentations/slides/*` (`DeckSlide`, pleer), `presentations/slide-renderer/*` (admin maket muharriri) | Ikki alohida renderer; birlashtirishdan oldin alohida o'rganish kerak |

## 5. Yetim sahifalar va o'lik kod

### 5.1. Yetim sahifalar

| URL | Holat |
| --- | --- |
| `/oflayn` | Havola faqat o'lik `layout/SiteFooter` da. Foydalanuvchi sayt orqali kira olmaydi. |
| `/games/soz-oyini` | Havolalar faqat so'z o'yinining o'z ekranlarida; sitemap'da yo'q. |
| `/games/soz-oyini/[til]/[daraja]` | Faqat yuqoridagi sahifadan ochiladi. |
| `/yordam`, `/loyiha-haqida` | Yetim emas, lekin doimiy havola faqat bosh sahifa footerida. |

### 5.2. Mavjud bo'lmagan manzillarga ishoralar

| Joy | Muammo |
| --- | --- |
| `ROUTES.contact` = `/aloqa` | Sahifa yo'q; `site/SiteFooter.tsx:93` dagi havola 404 beradi |
| `ROUTES.search` = `/qidiruv` | Sahifa yo'q, hech qayerda ishlatilmaydi |
| `adminPresentationPath()` (`lib/admin/routes.ts`) | `/admin/taqdimotlar/[id]` sahifasi yo'q (redirect bor), helper ishlatilmaydi |

### 5.3. Hech bir production sahifadan import qilinmaydigan fayllar

- `components/layout/`: `SiteHeader.tsx`, `SiteFooter.tsx`, `MainNav.tsx`, `nav-items.ts`, `SearchForm.tsx`, `TextSizeControl.tsx`
- `components/games/GameScenes.tsx`, `components/home/ids.ts`
- `components/site/SubjectCard.tsx` (faqat `/dev/site` ko'rgazmasida)
- `hooks/`: `useCompleteSignIn.ts`, `useCountdown.ts`, `useResendTimer.ts`

O'chirishdan oldin testlar va `typecheck` bilan tekshirish kerak.
