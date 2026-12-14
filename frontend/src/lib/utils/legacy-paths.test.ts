import { describe, expect, it } from "vitest";
import { englishPath } from "./legacy-paths";

describe("englishPath", () => {
  it.each([
    ["/kabinet", "/student"],
    ["/ustoz/oyinlarim/7/tahrirlash", "/teacher/my-games/7/edit"],
    [
      "/kabinet/darsliklar/9/9-sinf-algebra/test/abc",
      "/student/textbooks/9/9-sinf-algebra/test/abc",
    ],
    ["/darsliklar/9/9-sinf-algebra/oqish", "/textbooks/9/9-sinf-algebra/read"],
    ["/kutubxona/otkan-kunlar/oqish/", "/library/otkan-kunlar/read"],
    ["/parolni-tiklash", "/reset-password"],
    ["/email-tasdiqlash", "/verify-email"],
    ["/games/soz-oyini/en/a1", "/games/word-game/en/a1"],
    ["/admin/kitoblar/5/mavzu/6", "/admin/books/5/topic/6"],
    ["/games/kvadrat/natija", "/games/kvadrat/result"],
  ])("%s → %s", (from, to) => expect(englishPath(from)).toBe(to));

  it.each(["/", "/student", "/textbooks/9/x/read", "/games/yordam", "/onboarding", "/admin"])(
    "%s o'zgarmaydi",
    (path) => expect(englishPath(path)).toBeNull(),
  );
});
