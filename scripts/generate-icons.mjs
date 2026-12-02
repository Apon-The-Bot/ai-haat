// Generates the PWA and favicon set from public/images/logo.png. Run: node scripts/generate-icons.mjs
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE = path.resolve("public/images/logo.png");
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

async function renderCircularLogo(size) {
  // Mask out the black corners outside the circular emblem so favicons fill 100% edge-to-edge cleanly.
  const radius = (size / 2) * 0.992;
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><circle cx="${size / 2}" cy="${size / 2}" r="${radius.toFixed(2)}" fill="#ffffff"/></svg>`
  );
  return sharp(SOURCE)
    .resize(size, size, { fit: "cover", position: "centre", kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function square(size, background = TRANSPARENT, logoRatio = 1) {
  if (logoRatio >= 0.99 && background.alpha === 0) {
    return renderCircularLogo(size);
  }
  const inner = Math.max(1, Math.round(size * logoRatio));
  const logo = await renderCircularLogo(inner);
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: logo, gravity: "centre" }])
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
  "public/icons/icon-192.png": await square(192, TRANSPARENT, 1),
  "public/icons/icon-512.png": await square(512, TRANSPARENT, 1),
  // Maskable: the circular logo sits inside the safe zone on clean white.
  "public/icons/icon-maskable-512.png": await square(512, WHITE, 0.78),
  "public/apple-touch-icon.png": await square(180, WHITE, 0.92),
};
for (const [file, buf] of Object.entries(out)) await writeFile(file, buf);

const ico = buildIco(await Promise.all([16, 32, 48, 64].map(async (size) => ({ size, png: await square(size, TRANSPARENT, 1) }))));
await writeFile("public/favicon.ico", ico);
console.log("generated", [...Object.keys(out), "public/favicon.ico"].join(", "));
