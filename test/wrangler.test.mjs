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

/* A region file merged with a PR must show at that deploy, not at the next data run (29/12/2026, Willunga Hill) */
test("wrangler.jsonc: every deploy rebuilds the region list and the index before the app's light files", () => {
  const text = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"), cmd = /"build":\s*\{\s*"command":\s*"([^"]+)"/.exec(text)[1];
  assert.deepEqual(cmd.split(" && "), ["node scripts/build_regions_manifest.mjs", "node scripts/build_osm_index.mjs", "node scripts/build_app_data.mjs", "node scripts/build_event_pages.mjs"]);
});
