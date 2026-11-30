// Cloudflare build: `wrangler.jsonc` dagi `vars` build vaqtida ham kerak (NEXT_PUBLIC_* bundle'ga yoziladi,
// sahifalar prerender'da API_URL ni ishlatadi). Yagona manba — wrangler.jsonc; muhitda berilgan qiymat ustun.
import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const raw = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8")
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/,(\s*[}\]])/g, "$1");
const { vars = {} } = JSON.parse(raw);
const env = { ...vars, ...process.env };
// Cloudflare build muhitida ~/.cache ning ota papkasi boshqalarga yoziladigan: @swc/core (next-intl plugin)
// native keshi xavfsizlik tekshiruvidan o'tmaydi. /tmp (sticky) ichida shaxsiy papka beramiz.
env.SWC_NATIVE_BINDING_CACHE ??= mkdtempSync(join(tmpdir(), "swc-cache-"));

execSync("node scripts/copy-pdfjs-assets.mjs && opennextjs-cloudflare build", {
  stdio: "inherit",
  env,
});
