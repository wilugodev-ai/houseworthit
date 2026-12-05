import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { UnauthorizedException } from '@nestjs/common';
const client = new OAuth2Client();
export function googleIdentity(payload: TokenPayload | undefined) {
  if (!payload?.sub || !payload.email || payload.email_verified !== true || payload.email.length > 254) throw new UnauthorizedException('Google could not verify this account.');
  return { subject: payload.sub, email: payload.email.toLowerCase(), name: (payload.name || payload.email.split('@')[0]).slice(0, 100) };
}
export async function verifyGoogle(credential: string, audience: string, maxAgeSeconds?: number) {
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience });
    const payload = ticket.getPayload();
    if (maxAgeSeconds !== undefined && (!payload?.iat || payload.iat < Date.now() / 1000 - maxAgeSeconds || payload.iat > Date.now() / 1000 + 30)) throw new Error('Google confirmation is not recent.');
    return googleIdentity(payload);
  } catch { throw new UnauthorizedException('Google sign-in could not be verified. Please try again.'); }
}
