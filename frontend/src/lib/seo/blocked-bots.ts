/** Saytni ommaviy aylanadigan AI botlar: `robots.ts` ularga `Disallow: /` beradi, `proxy.ts` — 403. */
export const BLOCKED_BOTS = ["meta-externalagent"];

export function isBlockedBot(userAgent: string | null): boolean {
  const value = userAgent?.toLowerCase() ?? "";
  return BLOCKED_BOTS.some((bot) => value.includes(bot));
}
