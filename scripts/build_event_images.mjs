#!/usr/bin/env node
/*
 * build_event_images.mjs - draws the picture of every event page (scripts/lib/event-card.mjs) in og/<page>-<hash>.jpg, skips those already
 * there and deletes the ones no page uses. By hand, after a change to the events or their climbs; it needs Playwright, like e2e/.
 *   node scripts/build_event_images.mjs
 */
/* global document */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPages } from "./build_event_pages.mjs";
import { CARD, cardHtml } from "./lib/event-card.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(ROOT, "og");
const { chromium } = await import("playwright");
const data = (f, type) => `data:${type};base64,${fs.readFileSync(path.join(ROOT, f)).toString("base64")}`;
const look = { bold: data("fonts/barlow/barlow-condensed-latin-800-italic.woff2", "font/woff2"), boldExt: data("fonts/barlow/barlow-condensed-latin-ext-800-italic.woff2", "font/woff2"), text: data("fonts/barlow/barlow-latin-600-normal.woff2", "font/woff2"), textExt: data("fonts/barlow/barlow-latin-ext-600-normal.woff2", "font/woff2"), logo: data("logo.svg", "image/svg+xml") };
const pages = buildPages(), want = new Set(pages.map((p) => p.card.file));
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (!want.has(f)) fs.unlinkSync(path.join(OUT, f));
const todo = pages.filter((p) => !fs.existsSync(path.join(OUT, p.card.file))), browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: CARD.w, height: CARD.h } });
for (const p of todo) {
  await tab.setContent(cardHtml(p.card.facts, look)); await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(OUT, p.card.file), type: "jpeg", quality: 82 });
}
await browser.close();
console.log(`event images: ${todo.length} drawn, ${pages.length - todo.length} kept`);
