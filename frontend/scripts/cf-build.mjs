// Cloudflare build: `wrangler.jsonc` dagi `vars` build vaqtida ham kerak (NEXT_PUBLIC_* bundle'ga yoziladi,
// sahifalar prerender'da API_URL ni ishlatadi). Yagona manba — wrangler.jsonc; muhitda berilgan qiymat ustun.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const raw = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8")
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/,(\s*[}\]])/g, "$1");
const { vars = {} } = JSON.parse(raw);
const { WORKERS_CI_COMMIT_SHA = "", WORKERS_CI_BRANCH } = process.env;
const env = {
  NEXT_PUBLIC_COMMIT_SHA: WORKERS_CI_COMMIT_SHA,
  NEXT_PUBLIC_DEPLOY_ENV: WORKERS_CI_BRANCH === "main" ? "production" : "",
  ...vars,
  ...process.env,
};

execSync("node scripts/copy-pdfjs-assets.mjs && opennextjs-cloudflare build", {
  stdio: "inherit",
  env,
});
