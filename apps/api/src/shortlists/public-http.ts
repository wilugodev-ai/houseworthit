import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { request } from 'node:https';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { publicUrl } from './sources';
import type { SourceId } from './types';

export const agent = 'HouseWorthItPersonal/0.1 (+https://www.houseworthit.com/mobile-support)';
export type Page = {status: number; text: string; contentType: string; location?: string};
export function publicIp(address: string) {
  if (isIP(address) === 4) {
    const [a,b,c] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || (b === 0 && [0,2].includes(c)))) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
  }
  if (isIP(address) === 6) {
    // Only globally routed unicast; excludes loopback, mapped IPv4, ULA and link-local.
    const lower = address.toLowerCase();
    return /^[23][0-9a-f]{3}:/.test(lower) && !lower.startsWith('2001:db8:') && !lower.startsWith('2001:0:') && !lower.startsWith('2002:');
  }
  return false;
}

/** Exactly one ordinary, identified HTTPS request. Redirects are queued/rate-limited by the caller. */
export async function fetchPublicPage(value: string, source: SourceId): Promise<Page> {
  const u = new URL(publicUrl(value,source));
  let dnsTimer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([lookup(u.hostname, {all:true}),new Promise<never>((_resolve,reject)=>{dnsTimer=setTimeout(()=>reject(new Error('The source address lookup timed out.')),3000);})]).finally(()=>clearTimeout(dnsTimer));
  if (!addresses.length || addresses.some(a => !publicIp(a.address))) throw new Error('This destination is not a public internet address.');
  const selected = addresses.find(a => a.family === 4) || addresses[0];
  return new Promise((resolve,reject) => {
    let settled = false;
    const finish = (error?: Error, page?: Page) => { if (settled) return; settled = true; clearTimeout(deadline); if (error) reject(error); else resolve(page!); };
    const req = request(u, {
      method:'GET',servername:u.hostname,
      lookup: ((_host: string, options: {all?: boolean}, callback: (...args: any[]) => void) => options.all ? callback(null,[selected]) : callback(null,selected.address,selected.family)) as any,
      headers:{'User-Agent':agent,'Accept':'text/html,application/xhtml+xml,text/plain;q=0.9','Accept-Encoding':'gzip, br, deflate'},
    }, res => {
      const status = res.statusCode || 0;
      const contentType = String(res.headers['content-type'] || '');
      if (status >= 300 && status < 400) { res.destroy(); finish(undefined,{status,text:'',contentType,location:res.headers.location}); return; }
      if (status !== 200) { res.destroy(); finish(undefined,{status,text:'',contentType}); return; }
      if (!/text\/(?:html|plain)|application\/(?:xhtml\+xml|json)/i.test(contentType)) { res.destroy(); finish(new Error('The page is not readable HTML or text.')); return; }
      let compressed = 0, size = 0;
      const chunks: Buffer[] = [];
      const encoding = res.headers['content-encoding'];
      const body = encoding === 'gzip' ? res.pipe(createGunzip()) : encoding === 'br' ? res.pipe(createBrotliDecompress()) : encoding === 'deflate' ? res.pipe(createInflate()) : res;
      res.on('data', (chunk: Buffer) => { compressed += chunk.length; if (compressed > 3 * 1024 * 1024) { req.destroy(); body.destroy(); finish(new Error('The public page exceeds the pilot size limit.')); } });
      body.on('data', (chunk: Buffer) => { size += chunk.length; if (size > 6 * 1024 * 1024) { req.destroy(); body.destroy(); finish(new Error('The public page exceeds the pilot size limit.')); } else chunks.push(Buffer.from(chunk)); });
      body.on('error', error => finish(error));
      res.on('aborted', () => finish(new Error('The source closed the connection.')));
      body.on('end', () => finish(undefined,{status,text:Buffer.concat(chunks).toString('utf8'),contentType}));
    });
    const deadline = setTimeout(() => { req.destroy(); finish(new Error('The source did not respond within 12 seconds.')); },12000);
    req.on('error', error => finish(error));
    req.end();
  });
}
export function challenge(text: string) {
  if (!/<(?:!doctype|html|script|form|title|body)\b/i.test(text)) return false;
  return /<title[^>]*>[^<]*(?:access denied|just a moment|captcha|robot|pardon our interruption|verify you are human)|<(?:div|form|iframe)[^>]+(?:id|class)=["'][^"']*(?:px-captcha|captcha-container|challenge-form|cf-challenge)/i.test(text);
}
