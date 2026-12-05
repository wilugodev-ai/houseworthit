import robotsParser from 'robots-parser';
import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { type ShortlistRepository, shortlistRepository } from './repository';
import { criteriaFrom, hash, matches, retentionMs, type Search, type Listing, type SourceJob, type Shortlist } from './types';
import { publicUrl, searchUrl, source, sourceForUrl, isDetailUrl } from './sources';
import { fetchPublicPage, challenge, agent, type Page } from './public-http';
import { parseListings } from './parser';
import { centerFor } from './locations';

const id = () => randomBytes(16).toString('hex');
const pending = (job: SourceJob) => ['robots','search','detail'].includes(job.phase);
export const viewSearch = (s: Search) => ({...s,jobs:s.jobs.map(({robots,queue,visited,...job}) => job),listings:undefined,matches:matches(s.listings,s.criteria),complete:!s.jobs.some(pending),retryAt:s.jobs.some(pending)?Math.min(...s.jobs.filter(pending).map(j=>j.retryAt)):0});
function jobFor(sourceId: SourceJob['id'], url: string): SourceJob { return {id:sourceId,phase:'robots',url:`${new URL(url).origin}/robots.txt`,searchUrl:url,message:'Waiting to check public access',queue:[],visited:[],redirects:0,retryAt:0,delay:15000,found:0,requestCount:0}; }

export class ShortlistService {
  constructor(private repo: ShortlistRepository = shortlistRepository, private fetchPage: (url:string,source:SourceJob['id'])=>Promise<Page> = fetchPublicPage) {}
  async create(owner: string, input: unknown) {
    let criteria;
    try { criteria = criteriaFrom(input); } catch (e) { throw new BadRequestException((e as Error).message); }
    criteria.center = centerFor(criteria.location);
    if (!criteria.center) throw new BadRequestException('Use a Florida city or residential ZIP code.');
    const now = Date.now();
    const s: Search = {id:id(),criteria,created:now,expires:now+retentionMs,jobs:criteria.sources.map(sourceId => jobFor(sourceId,searchUrl(sourceId,criteria))),listings:[]};
    await this.repo.create(s.id,owner,'search',s,s.expires);
    return viewSearch(s);
  }
  async search(owner: string, searchId: string) {
    const row = await this.repo.get<Search>(searchId,owner,'search');
    if (!row) throw new NotFoundException('Search not found or expired.');
    return viewSearch(row.body);
  }
  async advance(owner: string, searchId: string) {
    const row = await this.repo.claim<Search>(searchId,owner,'search');
    if (!row) { if (!await this.repo.get(searchId,owner,'search')) throw new NotFoundException('Search not found or expired.'); throw new ConflictException('This search is already checking a page. Please wait a moment.'); }
    const s = row.body;
    const now = Date.now();
    const job = s.jobs.filter(pending).find(j => j.retryAt <= now);
    if (job) {
      try {
        const meta = await this.repo.budget(job.id);
        if (meta?.blocked_until > now) { job.phase='blocked'; job.message='The source blocked access. No further requests will be made today.'; }
        else {
          if (job.phase === 'robots' && meta?.robots_until > now && typeof meta.robots === 'string') this.acceptRobots(job,meta.robots);
          if (pending(job)) {
            const robots = job.robots === undefined ? undefined : robotsParser(`${new URL(job.searchUrl).origin}/robots.txt`,job.robots);
            if (job.phase !== 'robots' && robots?.isAllowed(job.url,agent) === false) { job.phase='blocked';job.message='Automated access to this page is disallowed by the source’s robots rules.'; }
            else if (job.phase !== 'robots' && await this.useCache(s,job)) { /* A URL is refreshed at most once per 24 hours. */ }
            else {
              const budget = await this.repo.claimRequest(job.id,job.delay);
              job.retryAt = budget.retryAt;
              if (!budget.allowed) job.message=budget.retryAt-now>60000?'The source’s daily or crawl-delay limit was reached. Resume later.':'Waiting between requests to this source';
              else {
                try{const page = await this.fetchPage(publicUrl(job.url,job.id),job.id);job.requestCount++;await this.consume(s,job,page);}
                finally{await this.repo.releaseRequest(job.id,budget.leaseToken!);}
              }
            }
          }
        }
      } catch (e) { job.phase='error';job.message=e instanceof Error ? e.message.slice(0,180) : 'This public page could not be checked.'; }
    }
    if (!await this.repo.save(row,s)) throw new ConflictException('The search changed. Reload it to continue.');
    return viewSearch(s);
  }
  private async useCache(s:Search,job:SourceJob){
    const parsed=await this.repo.cached<ReturnType<typeof parseListings>>(hash(`${job.id}:${job.url}`));
    if(!parsed)return false;
    this.collect(s,job,parsed);return true;
  }
  private acceptRobots(job: SourceJob, body: string) {
    job.robots=body;
    const rules=robotsParser(`${new URL(job.searchUrl).origin}/robots.txt`,body);
    const delay=rules.getCrawlDelay(agent);
    if (delay && Number.isFinite(delay)) job.delay=Math.max(15000,delay*1000);
    job.url=job.searchUrl;job.redirects=0;
    if (rules.isAllowed(job.url,agent) === false) { job.phase='blocked';job.message='Automated access to this page is disallowed by the source’s robots rules.'; }
    else { job.phase='search';job.message='Public access checked; waiting to read the search page'; }
  }
  private async consume(s: Search, job: SourceJob, page: Page) {
    if ([401,403,429].includes(page.status) || challenge(page.text)) {
      job.phase='blocked';job.message=`The source returned an access block${page.status ? ` (${page.status})` : ''}. No bypass attempted.`;
      await this.repo.block(job.id);return;
    }
    if (page.status >= 300 && page.status < 400 && page.location) {
      if (++job.redirects > 3) throw new Error('The source redirected too many times.');
      const next=publicUrl(new URL(page.location,job.url).href,job.id);
      if (new URL(next).origin !== new URL(job.url).origin) throw new Error('The source redirected to another host. Open it manually to verify.');
      job.url=next;job.message='Following a public redirect on the next allowed request';return;
    }
    job.redirects=0;
    if (job.phase === 'robots') {
      if (page.status !== 200 && page.status !== 404) throw new Error(`Public access rules could not be read (${page.status}).`);
      if (page.status === 200 && (page.text.length > 256000 || /<html|<!doctype/i.test(page.text))) throw new Error('The source did not return readable public access rules.');
      const body=page.status === 404 ? '' : page.text;
      await this.repo.robots(job.id,body);this.acceptRobots(job,body);return;
    }
    if (page.status !== 200) throw new Error(`The public page returned HTTP ${page.status}. Try its original website.`);
    const parsed=parseListings(page.text,job.url,job.id,s.criteria.mode);
    await this.repo.cache(hash(`${job.id}:${job.url}`),parsed);
    this.collect(s,job,parsed);
  }
  private collect(s:Search,job:SourceJob,parsed:ReturnType<typeof parseListings>){
    for (const listing of parsed.listings) {
      if (s.listings.filter(l=>l.source===job.id).length >= 30) break;
      const old=s.listings.findIndex(l=>l.source===job.id && l.url===listing.url && l.unit===listing.unit);
      if (old >= 0) s.listings[old]=listing; else s.listings.push(listing);
      s.expires=Math.min(s.expires,Date.parse(listing.checkedAt)+retentionMs);
    }
    job.found=s.listings.filter(l=>l.source===job.id).length;
    if (job.phase === 'search') job.queue=parsed.links.filter(u=>!parsed.listings.some(l=>l.url===u)).slice(0,3);
    job.visited.push(job.url);
    const next=job.queue.shift();
    if (next && !job.visited.includes(next)) {job.phase='detail';job.url=next;job.message='Checking a linked public listing page';}
    else {job.phase='done';job.message=job.found?'Public facts collected. Review missing details before selecting.':'No readable listing facts on this page. The site may require JavaScript or a different search URL.';}
  }
  async importUrl(owner: string, searchId: string, url: unknown) {
    if (typeof url !== 'string' || url.length > 1800) throw new BadRequestException('Enter a supported public listing URL.');
    const site=sourceForUrl(url);
    if (!site || !isDetailUrl(url,site.id)) throw new BadRequestException('Use a public property detail URL from one of the six sources.');
    const row=await this.repo.get<Search>(searchId,owner,'search');
    if (!row) throw new NotFoundException('Search not found or expired.');
    if (row.body.jobs.some(j=>j.id===site.id && pending(j))) throw new BadRequestException('Let this source finish first.');
    if (row.body.listings.some(l=>l.url===publicUrl(url,site.id))) throw new BadRequestException('This listing has already been checked. Refreshes are limited to once per 24 hours.');
    if (row.body.jobs.length >= 18) throw new BadRequestException('The pilot allows up to 12 extra listing-page checks per search.');
    row.body.jobs.push(jobFor(site.id,publicUrl(url,site.id)));
    if (!await this.repo.save(row,row.body)) throw new ConflictException('The search changed. Reload it to continue.');
    return viewSearch(row.body);
  }
  async manual(owner: string, searchId: string, body: Record<string,unknown>) {
    const row=await this.repo.get<Search>(searchId,owner,'search');
    if (!row) throw new NotFoundException('Search not found or expired.');
    const site=typeof body.url === 'string' ? sourceForUrl(body.url) : undefined;
    if (!site || !isDetailUrl(String(body.url),site.id)) throw new BadRequestException('Enter an original listing URL from a supported source.');
    const string=(key:string,max=180)=>{const v=body[key]??'';if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw new BadRequestException(`Check ${key}.`);return v.trim();};
    const number=(key:string,max=100000000)=>{const v=body[key];if(v===null||v===undefined||v==='')return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max)throw new BadRequestException(`Check ${key}.`);return v;};
    const address=string('address'),city=string('city',100),region=string('region',40)||'FL',zip=string('zip',10),unit=string('unit',30);
    if (!address||!city||!/^\d{5}$/.test(zip)||!/^FL(?:ORIDA)?$/i.test(region)) throw new BadRequestException('Enter a Florida street address, city, and ZIP.');
    const url=publicUrl(String(body.url),site.id);
    const propertyType=body.propertyType??'any';
    if (!['any','house','condo','townhouse','apartment','multi-family'].includes(String(propertyType))) throw new BadRequestException('Choose a property type.');
    const f=body.features as Record<string,unknown>|undefined;
    const featureValues={parking:null,balcony:null,pets:null} as Listing['features'];
    for (const key of Object.keys(featureValues) as (keyof Listing['features'])[]) {const v=f?.[key]??null;if(v!==null&&typeof v!=='boolean')throw new BadRequestException('Choose yes, no, or unknown for each feature.');featureValues[key]=v;}
    const listing: Listing={id:hash(`${site.id}:${url}:${address}:${unit}`).slice(0,24),source:site.id,url,checkedAt:new Date().toISOString(),mode:row.body.criteria.mode,address,unit,city,region,zip,price:number('price'),beds:number('beds',30),baths:number('baths',30),hoa:number('hoa',100000),propertyType:propertyType as Listing['propertyType'],availability:string('availability',100)||'Unknown',mls:string('mls',60),mlsSystem:string('mlsSystem',100),lat:number('lat',90),lng:null,features:featureValues,attribution:site.name,entry:'manual',modeVerified:true,rentPeriodVerified:true};
    if (row.body.listings.length >= 180) throw new BadRequestException('This search has reached the pilot limit.');
    const old=row.body.listings.findIndex(l=>l.id===listing.id);
    if(old>=0)row.body.listings[old]=listing;else row.body.listings.push(listing);
    if(!await this.repo.save(row,row.body))throw new ConflictException('The search changed. Reload it to continue.');
    return viewSearch(row.body);
  }
  async createShortlist(owner: string, body: Record<string,unknown>) {
    const row=await this.repo.get<Search>(String(body.searchId),owner,'search');
    if (!row) throw new NotFoundException('Search not found or expired.');
    const title=typeof body.title==='string'?body.title.trim():'';
    const recipient=typeof body.recipient==='string'?body.recipient.trim().toLowerCase():'';
    const phone=typeof body.phone==='string'?body.phone.trim():'';
    const intro=typeof body.intro==='string'?body.intro.trim():'';
    if(!title||title.length>100||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)||recipient.length>254||phone.length>30||! /^[+\d\s().-]*$/.test(phone)||intro.length>1000||/[\u0000-\u001f\u007f]/.test(title+recipient+phone))throw new BadRequestException('Enter a title, valid recipient email, and optional phone number.');
    if (!Array.isArray(body.items)||!body.items.length||body.items.length>10)throw new BadRequestException('Select between 1 and 10 homes.');
    const available=matches(row.body.listings,row.body.criteria);
    const seen=new Set<string>();
    const items=body.items.map(v=>{
      const m=available.find(m=>m.listing.id===v?.id);
      if (!m||seen.has(m.listing.id)||typeof v.note!=='string'||v.note.length>1000)throw new BadRequestException('Check your selected homes and notes.');
      seen.add(m.listing.id);
      return {match:m,note:v.note.trim()};
    });
    const token=randomBytes(32).toString('hex');
    const now=Date.now();
    // Copies expire with the source search, never seven days after a later selection.
    const list:Shortlist={id:id(),title,recipient,phone,intro,items,created:now,expires:Math.min(row.body.expires,now+retentionMs),tokenHash:hash(token),revoked:false};
    await this.repo.create(list.id,owner,'shortlist',list,list.expires,list.tokenHash);
    return {...list,tokenHash:undefined,token};
  }
}
export const shortlistService = new ShortlistService();
