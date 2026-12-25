import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOGO_D, logoSvg, drawLogo } from "../v2/lib/logo.mjs";

const at = (p) => readFileSync(new URL("../" + p, import.meta.url));
const size = (p) => { const b = at(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("one mark everywhere: logo.svg, its master and the outline drawn on the pictures are the same", () => {
  const svg = at("logo.svg").toString();
  assert.ok(svg.includes(`d="${LOGO_D}"`), "logo.svg and v2/lib/logo.mjs differ");
  assert.equal(svg, at("brand/logo-lr-lime.svg").toString());
  assert.ok(logoSvg(20).includes(LOGO_D) && !logoSvg(20).includes("style="));
});

test("app icons: the sizes the manifest and the pages declare", () => {
  assert.deepEqual(size("icon-192.png"), [192, 192]);
  assert.deepEqual(size("icon-512.png"), [512, 512]);
  assert.deepEqual(size("icon-512-maskable.png"), [512, 512]);
  assert.deepEqual(size("apple-touch-icon.png"), [180, 180]);
  assert.equal(at("favicon.ico").readUInt16LE(4), 3, "16, 32 and 48 px");
});

test("drawLogo works without Path2D too", () => {
  const calls = []; drawLogo({ fillRect: (...a) => calls.push(a) }, 10, 20, 48);
  if (typeof Path2D !== "function") assert.deepEqual(calls, [[10, 20, 48, 48]]);
});
