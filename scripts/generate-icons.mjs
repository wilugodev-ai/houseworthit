import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Rasterize the existing vector brand mark with Next.js's image dependency.
const webRequire = createRequire(new URL('../apps/web/package.json', import.meta.url));
const nextRequire = createRequire(webRequire.resolve('next/package.json'));
const sharp = nextRequire('sharp');
const directory = new URL('../apps/web/app/', import.meta.url);
const source = await readFile(new URL('icon.svg', directory));
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(size => sharp(source).resize(size, size).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((image, index) => {
  const position = 6 + index * 16;
  header[position] = sizes[index];
  header[position + 1] = sizes[index];
  header.writeUInt16LE(1, position + 4);
  header.writeUInt16LE(32, position + 6);
  header.writeUInt32LE(image.length, position + 8);
  header.writeUInt32LE(offset, position + 12);
  offset += image.length;
});
await writeFile(new URL('favicon.ico', directory), Buffer.concat([header, ...images]));
await sharp(source).resize(180, 180).flatten({ background: '#203d36' }).png().toFile(fileURLToPath(new URL('apple-icon.png', directory)));
const appIcons = new URL('../apps/web/public/app-icons/', import.meta.url);
const nativeIcons = new URL('../apps/mobile/assets/', import.meta.url);
await mkdir(appIcons, { recursive: true });
await mkdir(nativeIcons, { recursive: true });
for (const size of [192, 512]) await sharp(source).resize(size, size).flatten({ background: '#203d36' }).png().toFile(fileURLToPath(new URL(`icon-${size}.png`, appIcons)));
await sharp(source).resize(512, 512).flatten({ background: '#203d36' }).png().toFile(fileURLToPath(new URL('maskable-512.png', appIcons)));
await sharp(source).resize(1024, 1024).flatten({ background: '#203d36' }).png().toFile(fileURLToPath(new URL('icon.png', nativeIcons)));
const foreground = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="translate(8 8) scale(.75)"><path d="M14 31 32 15l18 16v19H37V36H27v14H14Z" fill="#e9f0b0"/></g></svg>');
await sharp(foreground).resize(1024, 1024).png().toFile(fileURLToPath(new URL('adaptive-icon.png', nativeIcons)));
console.log('Generated favicons, Apple touch icon, web-app icons and native app icons.');
