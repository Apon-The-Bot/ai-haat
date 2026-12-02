// Generates the PWA and favicon set from public/images/favicon-mark.svg. Run: node scripts/generate-icons.mjs
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE = path.resolve("public/images/favicon-mark.svg");
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const WHITE = { r: 0xff, g: 0xff, b: 0xff, alpha: 1 };

async function renderMonochromeIcon(size, background = TRANSPARENT, logoRatio = 1) {
  const inner = Math.max(1, Math.round(size * logoRatio));
  const mark = await sharp(SOURCE, { density: 300 })
    .resize(inner, inner, { fit: "contain", background: TRANSPARENT, kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .png()
    .toBuffer();

  if (logoRatio >= 0.99 && background.alpha === 0) {
    return sharp(mark).png({ compressionLevel: 9 }).toBuffer();
  }

  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: mark, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Multi-size ICO container with PNG-encoded entries (valid in all modern browsers). */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;
  const bodies = [];
  entries.forEach((e, i) => {
    const o = i * 16;
    dir.writeUInt8(e.size >= 256 ? 0 : e.size, o);
    dir.writeUInt8(e.size >= 256 ? 0 : e.size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(e.png.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += e.png.length;
    bodies.push(e.png);
  });
  return Buffer.concat([header, dir, ...bodies]);
}

const out = {
  "public/icons/icon-192.png": await renderMonochromeIcon(192, TRANSPARENT, 1),
  "public/icons/icon-512.png": await renderMonochromeIcon(512, TRANSPARENT, 1),
  // Maskable & Apple Touch icons require opaque backgrounds on iOS/Android launchers.
  "public/icons/icon-maskable-512.png": await renderMonochromeIcon(512, WHITE, 0.72),
  "public/apple-touch-icon.png": await renderMonochromeIcon(180, WHITE, 0.84),
};
for (const [file, buf] of Object.entries(out)) await writeFile(file, buf);

const ico = buildIco(
  await Promise.all([16, 32, 48, 64].map(async (size) => ({ size, png: await renderMonochromeIcon(size, TRANSPARENT, 1) })))
);
await writeFile("public/favicon.ico", ico);
console.log("generated", [...Object.keys(out), "public/favicon.ico"].join(", "));
