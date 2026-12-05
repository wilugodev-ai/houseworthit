import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { current, mutation, type AccountRequest } from '../accounts';
import { verifyGoogle } from '../google';
import { store } from '../storage';
import { shortlistRepository as repo } from './repository';
import { shortlistService as service } from './service';
import { publicCatalog } from './sources';
import { hash, type Search, type Shortlist } from './types';

const redacted = (l:Shortlist) => ({...l,tokenHash:undefined});
async function shared(token:string) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException('This private link is unavailable or has expired.');
  const row=await repo.shared<Shortlist>(hash(token));
  if (!row || row.body.revoked) throw new NotFoundException('This private link is unavailable or has expired.');
  return row;
}
@Controller('v1/shortlists')
export class ShortlistsController {
  @Get()
  async index(@Req() req:AccountRequest) {
    const u=await current(req);
    await repo.cleanup();
    return {sources:publicCatalog(),searches:(await repo.list<Search>(u.id,'search')).map(r=>({id:r.id,location:r.body.criteria.location,mode:r.body.criteria.mode,created:r.created,expires:r.expires})),shortlists:(await repo.list<Shortlist>(u.id,'shortlist')).map(r=>({id:r.id,title:r.body.title,recipient:r.body.recipient,expires:r.expires,revoked:r.body.revoked,count:r.body.items.length}))};
  }
  @Post('searches')
  async create(@Body() body:unknown,@Req() req:AccountRequest){mutation(req);return service.create((await current(req)).id,body);}
  @Get('searches/:id')
  async search(@Param('id') id:string,@Req() req:AccountRequest){return service.search((await current(req)).id,id);}
  @Post('searches/:id/advance') @HttpCode(200)
  async advance(@Param('id') id:string,@Req() req:AccountRequest){mutation(req);return service.advance((await current(req)).id,id);}
  @Post('searches/:id/import') @HttpCode(200)
  async importUrl(@Param('id') id:string,@Body() body:Record<string,unknown>,@Req() req:AccountRequest){mutation(req);return service.importUrl((await current(req)).id,id,body?.url);}
  @Post('searches/:id/manual') @HttpCode(200)
  async manual(@Param('id') id:string,@Body() body:Record<string,unknown>,@Req() req:AccountRequest){mutation(req);return service.manual((await current(req)).id,id,body);}
  @Delete('searches/:id')
  async removeSearch(@Param('id') id:string,@Req() req:AccountRequest){mutation(req);await repo.remove(id,(await current(req)).id);return {ok:true};}
  @Post('lists')
  async createList(@Body() body:Record<string,unknown>,@Req() req:AccountRequest){mutation(req);return service.createShortlist((await current(req)).id,body);}
  @Get('lists/:id')
  async list(@Param('id') id:string,@Req() req:AccountRequest){const r=await repo.get<Shortlist>(id,(await current(req)).id,'shortlist');if(!r)throw new NotFoundException('Shortlist not found or expired.');return redacted(r.body);}
  @Post('lists/:id/revoke') @HttpCode(200)
  async revoke(@Param('id') id:string,@Req() req:AccountRequest){mutation(req);const r=await repo.get<Shortlist>(id,(await current(req)).id,'shortlist');if(!r)throw new NotFoundException('Shortlist not found or expired.');r.body.revoked=true;if(!await repo.save(r,r.body))throw new ConflictException('This shortlist changed. Reload it.');return {ok:true};}
  @Post('lists/:id/link') @HttpCode(200)
  async link(@Param('id') id:string,@Req() req:AccountRequest){mutation(req);const r=await repo.get<Shortlist>(id,(await current(req)).id,'shortlist');if(!r)throw new NotFoundException('Shortlist not found or expired.');const token=randomBytes(32).toString('hex');r.body.tokenHash=hash(token);r.body.revoked=false;if(!await repo.save(r,r.body,r.body.tokenHash))throw new ConflictException('This shortlist changed. Reload it.');return {token,expires:r.expires};}
  @Delete('lists/:id')
  async removeList(@Param('id') id:string,@Req() req:AccountRequest){mutation(req);await repo.remove(id,(await current(req)).id);return {ok:true};}
  @Get('shared/:token/access')
  async access(@Param('token') token:string){const r=await shared(token);return {active:true,expires:r.expires,googleAvailable:!!process.env.GOOGLE_CLIENT_ID};}
  @Post('shared/:token/verify') @HttpCode(200)
  async verify(@Param('token') token:string,@Body() body:Record<string,unknown>,@Req() req:AccountRequest,@Res({passthrough:true}) res:{setHeader(name:string,value:string):void}){
    mutation(req);
    const ip=req.headers['x-houseworthit-client']||req.ip||'local';
    if(!await store.allowAttempt(`shortlist-ip:${hash(ip)}`,Date.now())||!await store.allowAttempt(`shortlist-token:${hash(token)}`,Date.now()))throw new BadRequestException('Too many attempts. Try again in 15 minutes.');
    const r=await shared(token);
    if(!process.env.GOOGLE_CLIENT_ID)throw new BadRequestException('Google recipient verification is not configured.');
    if(typeof body?.credential!=='string'||body.credential.length>10000)throw new UnauthorizedException('Choose the Google account invited to this shortlist.');
    const identity=await verifyGoogle(body.credential,process.env.GOOGLE_CLIENT_ID,300);
    if(identity.email!==r.body.recipient)throw new UnauthorizedException('This Google email does not match the invited recipient.');
    const value=randomBytes(32).toString('hex');
    const age=Math.min(14400,Math.floor((r.expires-Date.now())/1000));
    await repo.createSession(hash(value),r.id,hash(`${r.body.recipient}:${r.body.tokenHash}`),Date.now()+age*1000);
    res.setHeader('Set-Cookie',`hwi_shortlist=${value}; HttpOnly; SameSite=Strict; Path=/api/shortlists/shared; Max-Age=${age}${process.env.NODE_ENV==='production'?'; Secure':''}`);
    return {ok:true};
  }
  @Get('shared/:token')
  async receive(@Param('token') token:string,@Req() req:AccountRequest){
    const r=await shared(token);
    const value=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith('hwi_shortlist='))?.slice(14)||'';
    if(!await repo.hasSession(hash(value),r.id,hash(`${r.body.recipient}:${r.body.tokenHash}`)))throw new UnauthorizedException('Verify the invited Google email to open this shortlist.');
    return {title:r.body.title,intro:r.body.intro,items:r.body.items,expires:r.expires,created:r.created};
  }
}
