/**
 * Eski (o'zbekcha) manzillar → inglizcha. `:` — istalgan bitta bo'lak, oxirgi `*` — qolgan hammasi.
 * Tartib muhim: aniqroq andoza oldin turadi.
 */
const MOVED_PATHS: readonly (readonly [string, string])[] = [
  ["/kabinet/darsliklar/:/:/test/:", "/student/textbooks/:/:/test/:"],
  ["/admin/kitoblar/:/mavzu/:", "/admin/books/:/topic/:"],
  ["/darsliklar/:/:/taqdimot/:", "/textbooks/:/:/presentation/:"],
  ["/admin/kitoblar/:/preview", "/admin/books/:/preview"],
  ["/ustoz/oyinlarim/:/oynash", "/teacher/my-games/:/play"],
  ["/ustoz/oyinlarim/:/tahrirlash", "/teacher/my-games/:/edit"],
  ["/ustoz/taqdimotlar/katalog/:", "/teacher/presentations/catalog/:"],
  ["/darsliklar/:/:/oqish", "/textbooks/:/:/read"],
  ["/games/soz-oyini/:/:", "/games/word-game/:/:"],
  ["/kabinet/darsliklar/:/:", "/student/textbooks/:/:"],
  ["/ustoz/darsliklar/:/:", "/teacher/textbooks/:/:"],
  ["/admin/kitoblar/ommaviy", "/admin/books/bulk"],
  ["/admin/kitoblar/yangi", "/admin/books/new"],
  ["/admin/kutubxona/turlar", "/admin/library/types"],
  ["/admin/kutubxona/yangi", "/admin/library/new"],
  ["/games/soz-oyini/oynash", "/games/word-game/play"],
  ["/kabinet/xatolar/mashq", "/student/mistakes/practice"],
  ["/ustoz/oyinlarim/yangi", "/teacher/my-games/new"],
  ["/ustoz/taqdimotlar/katalog", "/teacher/presentations/catalog"],
  ["/admin/kitoblar/:", "/admin/books/:"],
  ["/admin/kutubxona/:", "/admin/library/:"],
  ["/admin/oyinlar/:", "/admin/games/:"],
  ["/admin/taqdimotlar/:", "/admin/presentations/:"],
  ["/games/:/natija", "/games/:/result"],
  ["/kutubxona/:/oqish", "/library/:/read"],
  ["/ustoz/taqdimotlar/:", "/teacher/presentations/:"],
  ["/darsliklar/:/:", "/textbooks/:/:"],
  ["/admin/fanlar", "/admin/subjects"],
  ["/admin/foydalanuvchilar", "/admin/users"],
  ["/admin/kitoblar", "/admin/books"],
  ["/admin/maktablar", "/admin/schools"],
  ["/admin/oyinlar", "/admin/games"],
  ["/admin/shablon-maketi", "/admin/template-layout"],
  ["/admin/soz-bazasi", "/admin/word-bank"],
  ["/admin/taqdimot", "/admin/presentation"],
  ["/admin/taqdimotlar", "/admin/presentations"],
  ["/admin/xabarlar", "/admin/messages"],
  ["/games/soz-oyini", "/games/word-game"],
  ["/kabinet/daraja", "/student/level"],
  ["/kabinet/darsliklar", "/student/textbooks"],
  ["/kabinet/reyting", "/student/rating"],
  ["/kabinet/taqdimotlar", "/student/presentations"],
  ["/kabinet/xatolar", "/student/mistakes"],
  ["/kabinet/yordam", "/student/help"],
  ["/ustoz/darsliklar", "/teacher/textbooks"],
  ["/ustoz/games", "/teacher/games"],
  ["/ustoz/oyinlarim", "/teacher/my-games"],
  ["/ustoz/reyting", "/teacher/rating"],
  ["/ustoz/taqdimotlar", "/teacher/presentations"],
  ["/ustoz/yordam", "/teacher/help"],
  ["/darsliklar/:", "/textbooks/:"],
  ["/kutubxona/:", "/library/:"],
  ["/taqdimot/:", "/presentation/:"],
  ["/darsliklar", "/textbooks"],
  ["/email-tasdiqlash", "/verify-email"],
  ["/kabinet", "/student"],
  ["/kirish", "/login"],
  ["/kutubxona", "/library"],
  ["/loyiha-haqida", "/about"],
  ["/maxfiylik", "/privacy"],
  ["/oflayn", "/offline"],
  ["/parolni-tiklash", "/reset-password"],
  ["/parolni-unutdim", "/forgot-password"],
  ["/shartlar", "/terms"],
  ["/sozlamalar", "/settings"],
  ["/taqdimot", "/presentation"],
  ["/taqdimotlar", "/presentations"],
  ["/ustoz", "/teacher"],
  ["/yordam", "/help"],
  ["/kabinet/*", "/student/*"],
  ["/ustoz/*", "/teacher/*"],
];

/** Andozaga mos kelsa — yangi yo'l; `:` va `*` o'rnidagi qiymatlar o'zgarmaydi. */
function translate(parts: string[], from: string, to: string): string | null {
  const pattern = from.slice(1).split("/");
  const rest = pattern.at(-1) === "*";
  if (rest ? parts.length < pattern.length : parts.length !== pattern.length) return null;
  const target = to.slice(1).split("/");
  for (let i = 0; i < pattern.length; i += 1) {
    if (pattern[i] !== ":" && pattern[i] !== "*" && pattern[i] !== parts[i]) return null;
  }
  const result = target.map((segment, i) =>
    segment === ":" || segment === "*" ? parts[i] : segment,
  );
  return `/${[...result, ...parts.slice(target.length)].join("/")}`;
}

/** Til prefiksisiz eski yo'l uchun yangi yo'l; eski bo'lmasa `null`. */
export function englishPath(bare: string): string | null {
  const parts = bare.split("/").filter(Boolean);
  for (const [from, to] of MOVED_PATHS) {
    const path = translate(parts, from, to);
    if (path) return path;
  }
  return null;
}
