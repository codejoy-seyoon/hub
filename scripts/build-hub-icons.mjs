import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Reuse the repository's BNI artwork; keep all marks inside the maskable safe area.
const output = new URL('../public/pwa/', import.meta.url);
await mkdir(output, { recursive: true });
const logo = await sharp(fileURLToPath(new URL('../public/brand/bni-logo-white.png', import.meta.url)))
  .resize({ width: 300 }).png().toBuffer();
const label = Buffer.from('<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><text x="256" y="345" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="66" fill="white">Hub</text><rect x="222" y="375" width="68" height="8" rx="4" fill="#cf1732"/></svg>');
const master = await sharp({ create: { width: 512, height: 512, channels: 4, background: '#1c2224' } })
  .composite([{ input: logo, top: 144, left: 106 }, { input: label }]).png().toBuffer();
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]]) {
  await writeFile(new URL(name, output), await sharp(master).resize(size, size).png().toBuffer());
  console.log(`${name}: ${size}×${size}`);
}
