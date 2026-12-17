// Erzeugt assets/icon.png (512px) und assets/icon.ico aus assets/icon.svg (benötigt Playwright/Chromium)
const fs = require('fs'), path = require('path');
(async () => {
  const { chromium } = require('playwright');
  const dir = path.join(__dirname, '..', 'assets');
  const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8').replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, '');
  const b = await chromium.launch(); const p = await b.newPage();
  const shot = async (s) => {
    await p.setViewportSize({ width: Math.max(s, 64), height: Math.max(s, 64) });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/width="600mm" height="600mm"/, `width="${s}" height="${s}"`)}</body></html>`);
    return p.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
  };
  fs.writeFileSync(path.join(dir, 'icon.png'), await shot(512));
  const sizes = [16, 32, 48, 256], imgs = [];
  for (const s of sizes) imgs.push(await shot(s));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  sizes.forEach((s, i) => { const o = 6 + 16 * i; head.writeUInt8(s >= 256 ? 0 : s, o); head.writeUInt8(s >= 256 ? 0 : s, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(off, o + 12); off += imgs[i].length; });
  fs.writeFileSync(path.join(dir, 'icon.ico'), Buffer.concat([head, ...imgs]));
  await b.close(); console.log('icons ok');
})();
