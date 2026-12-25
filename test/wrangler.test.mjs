import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* Branch builds on Cloudflare run `wrangler preview`, which stops when the `previews` block is missing (25/12/2026:
   red check on every PR). The block must never point at the production database: a preview would write in it. */
test("wrangler.jsonc: a previews block, without the production database", () => {
  const text = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  const cfg = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ""));
  assert.equal(typeof cfg.previews, "object");
  const prod = cfg.d1_databases.map((d) => d.database_id);
  assert.ok(prod.length > 0);
  for (const d of cfg.previews.d1_databases || []) assert.ok(!prod.includes(d.database_id), "a preview must not use the production database");
});
