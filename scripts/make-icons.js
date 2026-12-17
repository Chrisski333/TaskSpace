/**
 * Generates the application icons from the logo (assets/icon.svg):
 *   - assets/icon.png  512×512 px, used for Linux and macOS builds
 *   - assets/icon.ico  16/32/48/256 px, used for Windows builds
 *
 * The SVG is rendered with a headless Chromium via Playwright, which gives
 * exact, anti-aliased results without any native image libraries.
 * Usage: `npm run icons` (requires Playwright: `npm install -g playwright`).
 * The generated icons are committed, so this only has to be re-run when the
 * logo changes.
 */
const fs = require('fs'), path = require('path');
(async () => {
  const { chromium } = require('playwright');
  const dir = path.join(__dirname, '..', 'assets');
  // Strip the XML prolog and DOCTYPE so the SVG can be inlined into HTML.
  const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8').replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '');
  const b = await chromium.launch(); const p = await b.newPage();
  /** Renders the logo at s×s pixels and returns a PNG buffer (transparent background). */
  const shot = async (s) => {
    // Chromium cannot shrink the viewport below a minimum width, so very small
    // icons are rendered in a larger viewport and cut out with `clip`.
    await p.setViewportSize({ width: Math.max(s, 64), height: Math.max(s, 64) });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/width="600mm" height="600mm"/, `width="${s}" height="${s}"`)}</body></html>`);
    return p.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
  };
  fs.writeFileSync(path.join(dir, 'icon.png'), await shot(512));
  // An .ico file may contain PNG images directly (supported since Windows
  // Vista). Its layout: 6-byte header, one 16-byte directory entry per image,
  // followed by the image data.
  const sizes = [16, 32, 48, 256], imgs = [];
  for (const s of sizes) imgs.push(await shot(s));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  // Directory entries: width/height (0 means 256), colour planes, bits per
  // pixel, size of the image data and its offset within the file.
  sizes.forEach((s, i) => { const o = 6 + 16 * i; head.writeUInt8(s >= 256 ? 0 : s, o); head.writeUInt8(s >= 256 ? 0 : s, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(off, o + 12); off += imgs[i].length; });
  fs.writeFileSync(path.join(dir, 'icon.ico'), Buffer.concat([head, ...imgs]));
  await b.close(); console.log('icons ok');
})();
