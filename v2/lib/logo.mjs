/*
 * logo.mjs - the LocaRide mark (L and R drawn as a road, chosen by Rick on 25/12/2026) for the pictures and the
 * printed road book. Pages use /logo.svg: same outline, test/logo.test.mjs keeps the two equal.
 */
export const LOGO_D = "M90.2 124.2L159.0 124.2C130.7 200.1 127.7 256.0 127.7 273.5C127.7 318.1 140.6 317.8 164.4 317.8L218.0 317.8L206.5 390.1L156.7 390.1C112.8 390.1 58.1 365.1 58.1 282.6C58.1 234.3 72.5 174.6 90.2 124.2ZM285.8 124.2L383.8 121.9C421.1 121.0 450.3 148.3 450.3 186.5C450.3 234.9 406.2 275.6 361.8 276.9L310.2 278.4L454.0 390.1L337.5 390.1L268.7 330.2C258.1 321.0 251.6 306.7 251.6 291.2C251.6 252.8 286.9 219.8 323.1 220.6L369.7 221.5C383.3 221.8 398.4 208.7 398.4 192.3C398.4 178.3 387.9 169.9 375.8 169.6L279.0 167.2C250.4 166.5 257.3 124.9 285.8 124.2Z";
const TILE_D = "M112 0H400A112 112 0 0 1 512 112V400A112 112 0 0 1 400 512H112A112 112 0 0 1 0 400V112A112 112 0 0 1 112 0Z";
const LIME = "#C8F560", INK = "#0B0F14";

/* the tile as inline svg, size in css units */
export const logoSvg = (size) => `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true"><path fill="${LIME}" d="${TILE_D}"/><path fill="${INK}" d="${LOGO_D}"/></svg>`;

/* the tile on a 2D canvas */
export function drawLogo(ctx, x, y, size) {
  if (typeof Path2D !== "function") { ctx.fillStyle = LIME; ctx.fillRect(x, y, size, size); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 512, size / 512);
  ctx.fillStyle = LIME; ctx.fill(new Path2D(TILE_D));
  ctx.fillStyle = INK; ctx.fill(new Path2D(LOGO_D));
  ctx.restore();
}
