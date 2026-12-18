/**
 * Generates the complete application icon set from the logo (assets/icon.svg):
 *
 *   assets/icons/<size>x<size>.png  16 … 1024 px – Linux icon set (hicolor
 *                                   theme sizes) and source for the others
 *   assets/icon.png                 512 px – window icon (Linux)
 *   assets/icon.ico                 16, 24, 32, 48, 64, 128, 256 px – Windows
 *   assets/icon.icns                16 … 1024 px incl. Retina – macOS
 *
 * The SVG is rendered with a headless Chromium via Playwright, which gives
 * exact, anti-aliased results without native image libraries. .ico and
 * .icns are assembled by hand: both formats can embed PNG images directly.
 *
 * Usage: `npm run icons` (requires Playwright: `npm install -g playwright`).
 * The generated files are committed, so this only has to be re-run when the
 * logo changes.
 */
const fs = require('fs'), path = require('path');

const ASSETS = path.join(__dirname, '..', 'assets');
const SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024];

(async () => {
  const { chromium } = require('playwright');
  // Strip the XML prolog and DOCTYPE so the SVG can be inlined into HTML.
  const svg = fs.readFileSync(path.join(ASSETS, 'icon.svg'), 'utf8').replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '');
  const browser = await chromium.launch();
  const page = await browser.newPage();

  /** Renders the logo at s×s pixels and returns a PNG buffer (transparent background). */
  const render = async (s) => {
    // Chromium cannot shrink the viewport below a minimum width, so small
    // icons are rendered in a larger viewport and cut out with `clip`.
    await page.setViewportSize({ width: Math.max(s, 64), height: Math.max(s, 64) });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/width="600mm" height="600mm"/, `width="${s}" height="${s}"`)}</body></html>`);
    return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
  };

  // 1. PNG set
  const png = {};
  fs.mkdirSync(path.join(ASSETS, 'icons'), { recursive: true });
  for (const s of SIZES) {
    png[s] = await render(s);
    fs.writeFileSync(path.join(ASSETS, 'icons', `${s}x${s}.png`), png[s]);
  }
  fs.writeFileSync(path.join(ASSETS, 'icon.png'), png[512]);
  await browser.close();

  // 2. Windows .ico: 6-byte header, one 16-byte directory entry per image
  //    (width/height – 0 means 256 –, colour planes, bits per pixel, data
  //    size, data offset), followed by the PNG data.
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const head = Buffer.alloc(6 + 16 * icoSizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(icoSizes.length, 4);
  let offset = head.length;
  icoSizes.forEach((s, i) => {
    const o = 6 + 16 * i, data = png[s];
    head.writeUInt8(s >= 256 ? 0 : s, o); head.writeUInt8(s >= 256 ? 0 : s, o + 1);
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(data.length, o + 8); head.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  fs.writeFileSync(path.join(ASSETS, 'icon.ico'), Buffer.concat([head, ...icoSizes.map(s => png[s])]));

  // 3. macOS .icns: "icns" + total length, then chunks of
  //    4-byte type + 4-byte length (incl. header) + PNG data.
  //    Types: icp4/icp5 = 16/32, ic07–ic10 = 128–1024 (ic10 = 512@2x),
  //    ic11–ic14 = Retina variants (16@2x, 32@2x, 128@2x, 256@2x).
  const icnsTypes = [['icp4', 16], ['icp5', 32], ['ic11', 32], ['ic12', 64], ['ic07', 128], ['ic13', 256],
                     ['ic08', 256], ['ic14', 512], ['ic09', 512], ['ic10', 1024]];
  const chunks = icnsTypes.map(([type, s]) => {
    const h = Buffer.alloc(8); h.write(type, 0, 'ascii'); h.writeUInt32BE(png[s].length + 8, 4);
    return Buffer.concat([h, png[s]]);
  });
  const total = 8 + chunks.reduce((n, c) => n + c.length, 0);
  const icnsHead = Buffer.alloc(8); icnsHead.write('icns', 0, 'ascii'); icnsHead.writeUInt32BE(total, 4);
  fs.writeFileSync(path.join(ASSETS, 'icon.icns'), Buffer.concat([icnsHead, ...chunks]));

  console.log('Icon set written to assets/');
})();
