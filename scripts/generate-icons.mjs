// Generates the PWA and favicon set from public/images/logo.png. Run: node scripts/generate-icons.mjs
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE = path.resolve("public/images/logo.png");
const BRAND_BG = { r: 0xfc, g: 0x5c, b: 0x03, alpha: 1 };
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

async function square(size, background, logoRatio = 1) {
  const inner = Math.round(size * logoRatio);
  const logo = await sharp(SOURCE).resize(inner, inner, { fit: "contain", background: WHITE }).png().toBuffer();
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
  "public/icons/icon-192.png": await square(192, BRAND_BG, 0.86),
  "public/icons/icon-512.png": await square(512, BRAND_BG, 0.86),
  // Maskable: the logo sits inside the central 80% safe zone.
  "public/icons/icon-maskable-512.png": await square(512, BRAND_BG, 0.66),
  "public/apple-touch-icon.png": await square(180, BRAND_BG, 0.86),
};
for (const [file, buf] of Object.entries(out)) await writeFile(file, buf);

const ico = buildIco(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await square(size, BRAND_BG, 0.86) }))));
await writeFile("public/favicon.ico", ico);
console.log("generated", [...Object.keys(out), "public/favicon.ico"].join(", "));
