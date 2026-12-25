# LocaRide mark - "LR, the road"

Chosen by Rick on 25/12/2026 (version 6C of the "Logo LocaRide: alternative" canvas). An L with a slightly curved stem
and an R drawn as a hairpin road: two bends and the leg coming down.

| Where | File |
|---|---|
| Bar of the site, start page, public pages | `logo.svg` |
| Pictures to share and printed road book | `v2/lib/logo.mjs` (same outline: `test/logo.test.mjs`) |
| Browser tab | `favicon.svg` (lime on a light browser, night on a dark one), `favicon.ico` (16/32/48) |
| iPhone / iPad home | `apple-touch-icon.png` (180, iOS rounds the corners) |
| Android home (installed app) | `icon-512-maskable.png` (inside the 80% safe circle) |
| Desktop installed app, link previews | `icon-192.png`, `icon-512.png` |

The addresses in `manifest.json` and `index.html` end with `?l=6c`: Chrome updates the icon of an installed app only when its
address changes. New drawing = new suffix (guarded by `test/v2-icons.test.mjs`). iPhones never update it: remove the app from the
home and add it again. `shortcut-*.png` are the icons of the long-press menu.

Masters: `logo-lr-lime.svg`, `logo-lr-notte.svg`, `logo-lr-quadrato.svg` (no round corners, for profile pictures),
`logo-lr-maskable.svg`, `logo-lr-segno.svg` (the mark alone). Colours: lime `#C8F560`, night `#0B0F14`.
PNGs: `node brand/render_icons.cjs`.

`icon-L2-*` and `icon-L3-*` are the previous icon ("il tornante", 30/10/2026), kept only as a record.
