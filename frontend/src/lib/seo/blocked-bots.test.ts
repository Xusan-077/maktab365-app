import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import { isBlockedBot } from "./blocked-bots";

describe("isBlockedBot", () => {
  it.each([
    "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
    "Mozilla/5.0 (compatible; Meta-ExternalAgent/1.1)",
    "META-EXTERNALAGENT",
  ])("bloklanadi: %s", (userAgent) => expect(isBlockedBot(userAgent)).toBe(true));

  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)",
    "Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0",
    "",
    null,
  ])("o'tkaziladi: %s", (userAgent) => expect(isBlockedBot(userAgent)).toBe(false));
});

describe("robots.txt", () => {
  it("meta-externalagent butunlay yopiq, umumiy qoida o'zgarmagan", () => {
    const rules = [robots().rules].flat();
    expect(rules).toContainEqual({ userAgent: ["meta-externalagent"], disallow: "/" });
    expect(rules.find((rule) => rule.userAgent === "*")).toMatchObject({ allow: "/" });
    expect(rules).toHaveLength(2);
  });
});
