// PNG icons of the LocaRide mark from the svg masters. From the repo root, with Playwright installed ad hoc:
//   node brand/render_icons.cjs      then favicon.ico from fav-16/32/48.png (Pillow), and delete the three
const { chromium } = require("playwright"); const fs = require("fs");
const jobs = [["brand/logo-lr-quadrato.svg", "apple-touch-icon.png", 180], ["brand/logo-lr-maskable.svg", "icon-512-maskable.png", 512],
  ["brand/logo-lr-lime.svg", "icon-512.png", 512], ["brand/logo-lr-lime.svg", "icon-192.png", 192],
  ["favicon.svg", "fav-16.png", 16], ["favicon.svg", "fav-32.png", 32], ["favicon.svg", "fav-48.png", 48]];
(async () => { const b = await chromium.launch();
  for (const [src, out, n] of jobs) {
    const p = await b.newPage({ viewport: { width: n, height: n }, colorScheme: "light" });
    const data = "data:image/svg+xml;base64," + Buffer.from(fs.readFileSync(src)).toString("base64");
    await p.setContent(`<html><body style="margin:0;background:transparent"><img src="${data}" width="${n}" height="${n}" style="display:block"></body></html>`);
    await p.waitForTimeout(150); await p.screenshot({ path: out, omitBackground: true }); await p.close();
  }
  await b.close(); })();
