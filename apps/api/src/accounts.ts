import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Req, Res, StreamableFile, UnauthorizedException, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { store, type Address, type User } from './storage';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { verifyGoogle } from './google';
import { normalizeProfilePhoto, profilePhotoMaxBytes } from './photo';

const scrypt = promisify(scryptCallback);
function encryptionKey() {
  if (process.env.DOCUMENT_KEY) {
    if (!/^[a-f0-9]{64}$/i.test(process.env.DOCUMENT_KEY)) throw new Error('Invalid document encryption key');
    return Buffer.from(process.env.DOCUMENT_KEY, 'hex');
  }
  const directory = resolve(process.env.DATA_DIRECTORY || '../../.data');
  mkdirSync(directory, { recursive: true });
  const keyPath = resolve(directory, 'document.key');
  if (!existsSync(keyPath)) writeFileSync(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600 });
  return readFileSync(keyPath);
}
const key = encryptionKey();
if (key.length !== 32) throw new Error('Invalid document encryption key');
export type AccountRequest = { headers: Record<string, string | undefined>; ip?: string };
type Request = AccountRequest;
type Response = { setHeader(name: string, value: string): void };
type Upload = { buffer: Buffer; originalname: string; mimetype: string; size: number };
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
async function throttleKey(id: string) {
  if (!await store.allowAttempt(id, Date.now())) throw new BadRequestException('Too many attempts. Try again in 15 minutes.');
}
async function throttle(req: Request, email?: string) {
  await throttleKey(`ip:${req.headers['x-houseworthit-client'] || req.ip || 'local'}`);
  if (email !== undefined) await throttleKey(`email:${digest(email)}`);
}
export function mutation(req: Request) {
  if (req.headers['x-houseworthit'] !== '1') throw new BadRequestException('Missing request protection header.');
}
function token(req: Request) { return req.headers.cookie?.split(';').map(p => p.trim()).find(p => p.startsWith('hwi_session='))?.slice(12) || ''; }
export async function current(req: Request): Promise<User> {
  const user = await store.userBySession(digest(token(req)), Date.now());
  if (!user) throw new UnauthorizedException('Please sign in to continue.');
  return user;
}
function cookie(res: Response, value: string, maxAge = 28800) { res.setHeader('Set-Cookie', `hwi_session=${value}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`); }
async function session(user: User, res: Response) {
  const value = randomBytes(32).toString('hex');
  await store.createSession(digest(value), user.id, Date.now() + 28800000);
  cookie(res, value);
  return publicUser(user);
}
const emptyAddress: Address = { line1: '', line2: '', city: '', region: '', postalCode: '', country: '' };
function publicUser(user: User) { return { id: user.id, email: user.email, name: user.name, phone: user.phone || '', address: { ...emptyAddress, ...JSON.parse(user.address || '{}') }, profile: JSON.parse(user.profile), googleLinked: !!user.google_sub, photoVersion: user.photo_version || null }; }
function contactDetails(body: Record<string, unknown>, optional = false) {
  const phone = body.phone === undefined && optional ? '' : body.phone;
  if (typeof phone !== 'string' || phone.length > 40 || (phone.trim() && (!/^[+\d\s().\-#xext]+$/i.test(phone) || phone.replace(/\D/g, '').length < 7 || phone.replace(/\D/g, '').length > 20)) || /[\u0000-\u001f\u007f]/.test(phone)) throw new BadRequestException('Use a valid phone number.');
  const input = body.address === undefined && optional ? emptyAddress : body.address;
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Use valid address details.');
  const address = { ...emptyAddress };
  const limits = { line1: 160, line2: 160, city: 100, region: 100, postalCode: 20, country: 80 };
  for (const field of Object.keys(limits) as (keyof Address)[]) {
    const value = (input as Record<string, unknown>)[field] ?? (optional ? '' : undefined);
    if (typeof value !== 'string' || value.length > limits[field] || /[\u0000-\u001f\u007f]/.test(value)) throw new BadRequestException('Use valid address details.');
    address[field] = value.trim();
  }
  return { phone: phone.trim(), address: JSON.stringify(address) };
}
const categories = ['Income', 'Savings', 'Employment', 'Other'];
@Controller('v1')
export class AccountsController {
  @Get('auth/google/config')
  googleConfig() { return { clientId: process.env.GOOGLE_CLIENT_ID || null }; }
  @Post('auth/google') @HttpCode(200)
  async google(@Body() body: Record<string, unknown>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    mutation(req);
    await throttle(req);
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) throw new BadRequestException('Google sign-in is not configured yet. Please use email and password.');
    if (typeof body?.credential !== 'string' || body.credential.length > 10000) throw new UnauthorizedException('Invalid Google credential.');
    const identity = await verifyGoogle(body.credential, audience);
    await throttleKey(`google-sub:${digest(identity.subject)}`);
    let user = await store.userByGoogle(identity.subject);
    if (body.link === true) {
      const owner = await current(req);
      if (owner.email !== identity.email || (user && user.id !== owner.id) || (owner.google_sub && owner.google_sub !== identity.subject)) throw new BadRequestException('Choose the Google account with the same email as your home plan.');
      try {
        if (!await store.linkGoogle(owner.id, identity.subject, owner.email)) throw new Error('Account changed during linking.');
      } catch { throw new BadRequestException('Unable to connect this Google account. Please try again.'); }
      return publicUser({ ...owner, google_sub: identity.subject });
    }
    const newAccount = !user;
    if (!user) {
      if (await store.userByEmail(identity.email)) throw new BadRequestException('Sign in with your password first, then connect Google from your account.');
      user = { id: randomBytes(16).toString('hex'), email: identity.email, name: identity.name, salt: randomBytes(16).toString('hex'), hash: randomBytes(64).toString('hex'), profile: '{}', google_sub: identity.subject };
      try { await store.createUser(user); } catch { throw new BadRequestException('Unable to create this account. Please try signing in again.'); }
    }
    return { ...await session(user, res), newAccount };
  }
  @Post('auth/register')
  async register(@Body() body: Record<string, unknown>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    mutation(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    await throttle(req, email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128) throw new BadRequestException('Use a valid email, a name, and a password of 12–128 characters.');
    if (body.consent !== true) throw new BadRequestException('Please acknowledge how your information is stored.');
    const contact = contactDetails(body, true);
    const salt = randomBytes(16).toString('hex');
    const hash = (await scrypt(body.password, salt, 64) as Buffer).toString('hex');
    const id = randomBytes(16).toString('hex');
    const user: User = { id, email, name: body.name.trim(), salt, hash, profile: '{}', ...contact };
    try { await store.createUser(user); }
    catch { throw new BadRequestException('Unable to create this account. Try signing in or use another email.'); }
    return session(user, res);
  }
  @Post('auth/login') @HttpCode(200)
  async login(@Body() body: Record<string, unknown>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    mutation(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    await throttle(req, email);
    if (typeof body?.password !== 'string' || body.password.length > 128) throw new UnauthorizedException('Email or password is incorrect.');
    const user = await store.userByEmail(email);
    const hash = await scrypt(body.password, user?.salt || 'houseworthit-dummy-salt', 64) as Buffer;
    if (!user || !timingSafeEqual(hash, Buffer.from(user.hash, 'hex'))) throw new UnauthorizedException('Email or password is incorrect.');
    return session(user, res);
  }
  @Post('auth/logout') @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { mutation(req); await store.deleteSession(digest(token(req))); cookie(res, '', 0); return { ok: true }; }
  @Get('profile') async profile(@Req() req: Request) { return publicUser(await current(req)); }
  @Post('profile/photo') @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: profilePhotoMaxBytes, files: 1, fields: 0, parts: 1 } }))
  async uploadProfilePhoto(@UploadedFile() file: Upload | undefined, @Req() req: Request) {
    mutation(req); const user = await current(req);
    await throttleKey(`profile-photo:${user.id}`);
    if (!file?.size || !file.buffer || file.size !== file.buffer.length) throw new BadRequestException('Choose a photo to upload.');
    const normalized = await normalizeProfilePhoto(file.buffer, file.mimetype);
    const version = randomBytes(16).toString('hex');
    const nonce = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(Buffer.from(`${user.id}:profile-photo:${version}`));
    const content = Buffer.concat([cipher.update(normalized), cipher.final()]);
    if (!await store.putProfilePhoto({ user_id: user.id, version, mime: 'image/jpeg', nonce, tag: cipher.getAuthTag(), content })) throw new UnauthorizedException('Please sign in to continue.');
    return publicUser(await current(req));
  }
  @Get('profile/photo')
  async profilePhoto(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await current(req);
    const photo = await store.profilePhoto(user.id);
    if (!photo) throw new NotFoundException('No profile photo has been added.');
    const decipher = createDecipheriv('aes-256-gcm', key, photo.nonce);
    decipher.setAAD(Buffer.from(`${user.id}:profile-photo:${photo.version}`)); decipher.setAuthTag(photo.tag);
    const content = Buffer.concat([decipher.update(photo.content), decipher.final()]);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(content, { type: 'image/jpeg' });
  }
  @Delete('profile/photo')
  async removeProfilePhoto(@Req() req: Request) {
    mutation(req); const user = await current(req);
    if (!await store.removeProfilePhoto(user.id)) throw new UnauthorizedException('Please sign in to continue.');
    return publicUser(await current(req));
  }
  @Put('profile/details') async saveDetails(@Body() body: Record<string, unknown>, @Req() req: Request) {
    mutation(req);
    const user = await current(req);
    if (!body || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100 || /[\u0000-\u001f\u007f]/.test(body.name)) throw new BadRequestException('Use a valid name.');
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || /[\u0000-\u001f\u007f]/.test(email)) throw new BadRequestException('Use a valid email address.');
    const details = { name: body.name.trim(), email, ...contactDetails(body) };
    if (email !== user.email) {
      await throttle(req);
      await throttleKey(`profile-email:${user.id}`);
      if (typeof body.googleCredential === 'string' && body.googleCredential.length > 0 && body.googleCredential.length <= 10000 && user.google_sub && process.env.GOOGLE_CLIENT_ID) {
        const identity = await verifyGoogle(body.googleCredential, process.env.GOOGLE_CLIENT_ID, 300);
        if (identity.subject !== user.google_sub) throw new UnauthorizedException('Use the Google account connected to your profile.');
      } else if (typeof body.currentPassword === 'string' && body.currentPassword.length > 0 && body.currentPassword.length <= 128) {
        const hash = await scrypt(body.currentPassword, user.salt, 64) as Buffer;
        if (!timingSafeEqual(hash, Buffer.from(user.hash, 'hex'))) throw new UnauthorizedException('Your current password is incorrect.');
      } else {
        throw new UnauthorizedException('Confirm your identity to change your email.');
      }
    }
    let saved: boolean;
    try { saved = await store.updateDetails(user, details); }
    catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '23505' || (code === 'ERR_SQLITE_ERROR' && /UNIQUE constraint failed: users\.email/.test((error as Error).message))) throw new BadRequestException('This email is unavailable. Use another email address.');
      throw error;
    }
    if (!saved) throw new BadRequestException('Your account changed. Reload your profile and try again.');
    return publicUser({ ...user, ...details });
  }
  @Put('profile') async save(@Body() body: Record<string, unknown>, @Req() req: Request) {
    mutation(req); const user = await current(req); const profile: Record<string, string | number> = {};
    for (const field of ['annualIncome', 'monthlyDebts', 'savings', 'targetPrice']) {
      const value = body?.[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100000000) throw new BadRequestException(`Invalid ${field}.`);
      profile[field] = value;
    }
    const choices: Record<string, string[]> = { employment: ['Employed', 'Self-employed', 'Retired', 'Other'], creditRange: ['Not sure', 'Below 620', '620–679', '680–739', '740+'], timeline: ['Exploring', '0–3 months', '3–6 months', '6–12 months', '12+ months'] };
    for (const field of Object.keys(choices)) {
      if (typeof body[field] !== 'string' || !choices[field].includes(body[field] as string)) throw new BadRequestException(`Invalid ${field}.`);
      profile[field] = body[field] as string;
    }
    if (typeof body.zip !== 'string' || (body.zip !== '' && !/^\d{5}$/.test(body.zip))) throw new BadRequestException('Use a five-digit ZIP code.');
    profile.zip = body.zip;
    await store.updateProfile(user.id, JSON.stringify(profile));
    return publicUser({ ...user, profile: JSON.stringify(profile) });
  }
  @Get('documents') async documents(@Req() req: Request) { return store.documents((await current(req)).id); }
  @Post('documents')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 1, parts: 2 } }))
  async upload(@UploadedFile() file: Upload | undefined, @Body('category') category: string, @Req() req: Request) {
    mutation(req); const user = await current(req);
    if (!file?.size || !categories.includes(category)) throw new BadRequestException('Choose a document and category.');
    if ((await store.documents(user.id)).length >= 20) throw new BadRequestException('Document limit reached. Remove a file before uploading another.');
    const b = file.buffer;
    const mime = b.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png' : b[0] === 255 && b[1] === 216 && b[2] === 255 ? 'image/jpeg' : '';
    const extension = mime === 'application/pdf' ? /\.pdf$/i : mime === 'image/png' ? /\.png$/i : /\.jpe?g$/i;
    if (!mime || mime !== file.mimetype || !extension.test(file.originalname)) throw new BadRequestException('Upload a PDF, JPEG, or PNG matching its file extension.');
    const id = randomBytes(16).toString('hex');
    const nonce = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(Buffer.from(`${user.id}:${id}`));
    const content = Buffer.concat([cipher.update(b), cipher.final()]);
    const name = file.originalname.replace(/[^a-zA-Z0-9._ ()-]/g, '_').slice(0, 160);
    await store.putDocument({ id, user_id: user.id, name, category, mime, size: file.size, created: new Date().toISOString(), nonce, tag: cipher.getAuthTag(), content });
    return { id, name, category, size: file.size };
  }
  @Get('documents/:id') async download(@Param('id') id: string, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await current(req);
    const doc = await store.document(user.id, id);
    if (!doc) throw new BadRequestException('Document not found.');
    const decipher = createDecipheriv('aes-256-gcm', key, doc.nonce); decipher.setAAD(Buffer.from(`${user.id}:${id}`)); decipher.setAuthTag(doc.tag);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.name}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(Buffer.concat([decipher.update(doc.content), decipher.final()]), { type: doc.mime });
  }
  @Delete('documents/:id') async remove(@Param('id') id: string, @Req() req: Request) { mutation(req); await store.removeDocument((await current(req)).id, id); return { ok: true }; }
  @Delete('profile') async erase(@Req() req: Request, @Res({ passthrough: true }) res: Response) { mutation(req); await store.deleteUser(await current(req)); cookie(res, '', 0); return { ok: true }; }
}
