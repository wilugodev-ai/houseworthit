import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export const profilePhotoMaxBytes = 5 * 1024 * 1024;
const maxPixels = 25_000_000;
const acceptedFormats: Record<string, string> = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };

function matchesSignature(buffer: Buffer, format: string) {
  if (format === 'jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (format === 'png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (format === 'webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

function containsAnimation(buffer: Buffer, format: string) {
  // Some decoders expose only the first frame of an APNG. Read container chunks
  // as well so accepting it cannot depend on the installed image decoder.
  if (format === 'png') {
    for (let offset = 8; offset + 12 <= buffer.length;) {
      const length = buffer.readUInt32BE(offset);
      if (buffer.toString('ascii', offset + 4, offset + 8) === 'acTL') return true;
      if (length > buffer.length - offset - 12) break;
      offset += length + 12;
    }
  }
  if (format === 'webp') {
    for (let offset = 12; offset + 8 <= buffer.length;) {
      const type = buffer.toString('ascii', offset, offset + 4);
      const length = buffer.readUInt32LE(offset + 4);
      if (type === 'ANIM' || type === 'ANMF') return true;
      if (type === 'VP8X' && length > 0 && offset + 8 < buffer.length && (buffer[offset + 8] & 2)) return true;
      if (length > buffer.length - offset - 8) break;
      offset += length + 8 + (length & 1);
    }
  }
  return false;
}

// Decode and re-encode raster content rather than storing a trusted filename or
// browser MIME declaration. The normalized JPEG contains no original metadata.
export async function normalizeProfilePhoto(buffer: Buffer, mime: string): Promise<Buffer> {
  if (!buffer.length || buffer.length > profilePhotoMaxBytes) throw new BadRequestException('Choose a photo up to 5 MB.');
  if (!Object.hasOwn(acceptedFormats, mime)) throw new BadRequestException('Choose a JPG, PNG, or WebP photo.');
  try {
    // Exclude unrelated image decoders before handing the buffer to libvips.
    // A matching signature still has to pass the full raster decode below.
    if (!matchesSignature(buffer, acceptedFormats[mime])) throw new Error('Image signature does not match its type');
    const image = sharp(buffer, { limitInputPixels: maxPixels, failOn: 'warning' });
    const metadata = await image.metadata();
    if (metadata.format !== acceptedFormats[mime] || !metadata.width || !metadata.height || metadata.width * metadata.height > maxPixels || (metadata.pages || 1) !== 1 || containsAnimation(buffer, metadata.format)) throw new Error('Unsupported image');
    const normalized = await image.autoOrient().resize(512, 512, { fit: 'cover', position: 'centre' }).flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer();
    if (normalized.length > 1024 * 1024) throw new Error('Processed image too large');
    return normalized;
  } catch { throw new BadRequestException('Choose a valid, non-animated photo up to 25 megapixels.'); }
}
