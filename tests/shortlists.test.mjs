import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const directory=await mkdtemp(join(tmpdir(),'hwi-shortlists-'));
process.env.DATA_DIRECTORY=directory;
process.env.GOOGLE_CLIENT_ID='shortlist-tests.apps.googleusercontent.com';
const {store}=await import('../apps/api/dist/storage.js');
await store.initialize();
const {shortlistRepository:repo,ShortlistRepository}=await import('../apps/api/dist/shortlists/repository.js');
await repo.initialize();
const {parseListings}=await import('../apps/api/dist/shortlists/parser.js');
const {criteriaFrom,evaluate,matches,duplicateKey,hash}=await import('../apps/api/dist/shortlists/types.js');
const {publicUrl}=await import('../apps/api/dist/shortlists/sources.js');
const {publicIp,challenge}=await import('../apps/api/dist/shortlists/public-http.js');
const {centerFor}=await import('../apps/api/dist/shortlists/locations.js');
const {ShortlistService}=await import('../apps/api/dist/shortlists/service.js');
const criteria=()=>criteriaFrom({mode:'buy',location:'33015',radius:10,minPrice:200000,maxPrice:500000,propertyType:'condo',beds:2,baths:2,maxHoa:500,features:{parking:'required',balcony:'preferred',pets:'required'},sources:['zillow']});
const fixture=(overrides={})=>({url:'https://www.zillow.com/homedetails/10-Example-St/123_zpid/',address:{streetAddress:'10 Example St Unit 2',addressLocality:'Hialeah',addressRegion:'FL',postalCode:'33015'},price:350000,bedrooms:2,bathrooms:2,homeType:'CONDO',homeStatus:'FOR_SALE',resoFacts:{hoaFee:1200,hoaFeeFrequency:'Quarterly'},geo:{latitude:25.93,longitude:-80.31},amenityFeature:[{name:'Parking',value:true}],description:'SECRET ORIGINAL LONG DESCRIPTION',image:'https://photo.example.com/original.jpg',...overrides});
const html=(value)=>`<html><script type="application/ld+json">${JSON.stringify(value)}</script></html>`;
const listing=()=>parseListings(html(fixture()),'https://www.zillow.com/homes/33015_rb/','zillow','buy').listings[0];

test('public structured listing extraction preserves facts, units, date, HOA period and provenance without photos or descriptions',()=>{
  const l=listing();assert.equal(l.address,'10 Example St');assert.equal(l.unit,'2');assert.equal(l.hoa,400);assert.equal(l.price,350000);assert.equal(l.features.parking,true);assert.equal(l.features.pets,null);assert.equal(l.source,'zillow');assert.ok(Date.parse(l.checkedAt));
  assert.ok(!JSON.stringify(l).includes('SECRET'));assert.ok(!JSON.stringify(l).includes('photo.example'));
  assert.equal(parseListings(html(fixture({resoFacts:{hoaFee:1200}})),'https://www.zillow.com/homes/33015_rb/','zillow','buy').listings[0].hoa,null);
});
test('missing required features, HOA and location remain verification flags; explicit mismatches are not matches',()=>{
  const c=criteria();c.center=centerFor(c.location);const l=listing();
  let m=evaluate(l,c);assert.ok(m.verify.includes('pets'));assert.ok(!m.conflicts.length);assert.ok(m.distance<10);
  m=evaluate({...l,price:600000,hoa:501,features:{...l.features,pets:false}},c);assert.deepEqual(m.conflicts.sort(),['Monthly HOA','Price','pets'].sort());
  m=evaluate({...l,lat:null,lng:null,hoa:null},c);assert.ok(m.verify.includes('Distance'));assert.ok(m.verify.includes('Monthly HOA'));
  assert.throws(()=>criteriaFrom({...c,maxPrice:1}),/Maximum price/);
});
test('deduplication keeps distinct units and unknown-unit condos separate and merges known homes across sources',()=>{
  const a=listing(),b={...a,id:'second',source:'redfin',url:'https://www.redfin.com/FL/Hialeah/example/home/123',price:360000};
  let groups=matches([a,b],criteria());assert.equal(groups.length,1);assert.equal(groups[0].duplicates.length,1);assert.ok(groups[0].verify.includes('Source differences'));
  assert.equal(matches([a,{...b,unit:'3'}],criteria()).length,2);
  assert.equal(matches([{...a,unit:''},{...b,unit:''}],criteria()).length,2);
  assert.notEqual(duplicateKey({...a,mls:'123',mlsSystem:'Miami'}),duplicateKey({...a,mls:'123',mlsSystem:'Beaches'}));
  assert.equal(matches([{...a,unit:'',propertyType:'house',mls:'A1',mlsSystem:'Miami'},{...b,unit:'',propertyType:'house',mls:'B1',mlsSystem:'Beaches'}],criteria()).length,1);
});
test('fetch targets reject arbitrary hosts, credentials, local networks and API paths; robots text is not a CAPTCHA',()=>{
  for(const url of ['http://www.zillow.com/a','https://www.zillow.com.evil.test/a','https://user:pass@www.zillow.com/a','https://www.zillow.com:444/a','https://localhost/a','https://www.zillow.com/api/a'])assert.throws(()=>publicUrl(url,'zillow'));
  assert.equal(publicUrl('https://www.zillow.com/homedetails/123/?utm_source=test#x','zillow'),'https://www.zillow.com/homedetails/123/');
  for(const ip of ['127.0.0.1','169.254.169.254','10.1.2.3','172.16.0.1','192.168.1.1','100.64.0.1','::1','fc00::1','fe80::1','::ffff:127.0.0.1','2001:db8::1'])assert.equal(publicIp(ip),false,ip);
  assert.equal(publicIp('8.8.8.8'),true);assert.equal(challenge('User-agent: *\nDisallow: /captcha/'),false);assert.equal(challenge('<html><title>Access denied</title></html>'),true);
});
test('source request budgets enforce shared concurrency, spacing, daily cap and durable blocks',async()=>{
  const other=new ShortlistRepository();await other.initialize();const now=Date.parse('2030-01-01T12:00:00Z');
  const claims=await Promise.all([repo.claimRequest('one',15000,now),other.claimRequest('one',15000,now)]);assert.equal(claims.filter(c=>c.allowed).length,1);
  assert.equal((await other.claimRequest('one',15000,now+20000)).allowed,false,'an active lease still excludes another instance after the spacing window');
  await repo.releaseRequest('one',claims.find(c=>c.allowed).leaseToken);
  assert.equal((await other.claimRequest('one',15000,now+14999)).allowed,false);
  for(let i=1;i<50;i++){const c=await repo.claimRequest('one',15000,now+i*15000);assert.equal(c.allowed,true);await repo.releaseRequest('one',c.leaseToken);}
  assert.equal((await other.claimRequest('one',15000,now+50*15000)).allowed,false);
  assert.equal((await repo.budget('one')).requests,50);
  await repo.claimRequest('keyes',15000,now);await repo.block('keyes',now);assert.equal((await other.claimRequest('keyes',15000,now+20000)).allowed,false);await other.close();
});
test('owner isolation, leased advances and compare-and-swap prevent another tab overwriting a running search',async()=>{
  await store.createUser({id:'owner-a',name:'Owner A',email:'owner-a@example.invalid',salt:'unused',hash:'unused',profile:'{}'});
  const service=new ShortlistService(repo,async()=>({status:200,text:'User-agent: *\nDisallow: /homes/',contentType:'text/plain'}));
  const s=await service.create('owner-a',criteria());
  assert.equal(await repo.get(s.id,'another-owner','search'),undefined);
  const claimed=await repo.claim(s.id,'owner-a','search');assert.ok(claimed);
  assert.equal(await repo.claim(s.id,'owner-a','search'),undefined);
  const concurrent=await repo.get(s.id,'owner-a','search');assert.equal(await repo.save(concurrent,concurrent.body),false);
  assert.equal(await repo.save(claimed,claimed.body),true);assert.equal(await repo.save(claimed,claimed.body),false);
  const result=await service.advance('owner-a',s.id);assert.equal(result.jobs[0].phase,'blocked');assert.equal(result.jobs[0].requestCount,1);assert.equal(result.matches.length,0);
});
test('a readable public search page yields facts, caches them and stops before disallowed detail paths',async()=>{
  const db=new DatabaseSync(join(directory,'houseworthit.sqlite'));db.prepare('DELETE FROM private_property_source_budget WHERE source=?').run('redfin');db.close();
  let requests=0;
  const service=new ShortlistService(repo,async url=>{requests++;return {status:200,contentType:'text/html',text:url.endsWith('robots.txt')?'User-agent: *\nDisallow: /FL/':html({...fixture(),url:'https://www.redfin.com/FL/Hialeah/10-Example-St/home/12'})+'<a href="/FL/Hialeah/20-Example-St/home/13">another listing</a>'};});
  const c={...criteria(),sources:['redfin']};let s=await service.create('owner-a',c);s=await service.advance('owner-a',s.id);
  const realNow=Date.now,base=realNow();
  try{Date.now=()=>base+16000;s=await service.advance('owner-a',s.id);assert.equal(s.matches.length,1);assert.equal(requests,2);Date.now=()=>base+32000;s=await service.advance('owner-a',s.id);assert.equal(s.jobs[0].phase,'blocked');assert.equal(requests,2);const again=await service.create('owner-a',c);const cached=await service.advance('owner-a',again.id);assert.equal(cached.matches.length,1);assert.equal(requests,2);}
  finally{Date.now=realNow;}
});
test('private shares require the invited verified Google identity and revoke, rotate, expire and cascade correctly',async()=>{
  const {AccountsController}=await import('../apps/api/dist/accounts.js');const {ShortlistsController}=await import('../apps/api/dist/shortlists/controller.js');
  const accounts=new AccountsController(),api=new ShortlistsController();let cookie='';const response={setHeader(name,value){if(name==='Set-Cookie')cookie=value.split(';')[0];}};
  const base={headers:{'x-houseworthit':'1'},ip:'shortlist-tests'};
  const user=await accounts.register({name:'Agent',email:'shortlist-agent@example.invalid',password:'test-shortlist-password',consent:true},base,response);
  const request={...base,headers:{...base.headers,cookie}};
  const c={...criteria(),propertyType:'any'};const s=await api.create(c,request);
  const m=await api.manual(s.id,{url:'https://www.zillow.com/homedetails/10-Example-St/123_zpid/',address:'10 Example St',city:'Hialeah',zip:'33015',price:350000,beds:2,baths:2,hoa:200,features:{parking:true,balcony:null,pets:true}},request);
  const list=await api.createList({searchId:s.id,title:'Homes for Client',recipient:'client@example.com',phone:'+13055550100',intro:'Private introduction',items:[{id:m.matches[0].listing.id,note:'Near your preferred area.'}]},request);
  assert.equal(list.tokenHash,undefined);assert.equal(list.items[0].match.listing.entry,'manual');assert.equal((await api.access(list.token)).items,undefined);
  await assert.rejects(()=>api.receive(list.token,request),/Verify/);
  await assert.rejects(()=>api.list(list.id,{headers:{}}),/sign in/);
  const require=createRequire(new URL('../apps/api/package.json',import.meta.url));const {OAuth2Client}=require('google-auth-library');const original=OAuth2Client.prototype.verifyIdToken;
  let payload={sub:'client-google',email:'other@example.com',email_verified:true,iat:Math.floor(Date.now()/1000)};
  OAuth2Client.prototype.verifyIdToken=async()=>({getPayload:()=>payload});
  try{
    await assert.rejects(()=>api.verify(list.token,{credential:'test'},base,response),/does not match/);
    payload={...payload,email:'client@example.com',email_verified:false};await assert.rejects(()=>api.verify(list.token,{credential:'test'},base,response),/could not be verified/);
    payload={...payload,email_verified:true,iat:Math.floor(Date.now()/1000)-600};await assert.rejects(()=>api.verify(list.token,{credential:'test'},base,response),/could not be verified/);
    payload={...payload,iat:Math.floor(Date.now()/1000)};await api.verify(list.token,{credential:'test'},base,response);
    const client={...base,headers:{...base.headers,cookie}};const received=await api.receive(list.token,client);assert.equal(received.items.length,1);assert.equal(received.recipient,undefined);assert.equal(received.tokenHash,undefined);
    await api.revoke(list.id,request);await assert.rejects(()=>api.receive(list.token,client),/unavailable/);
    const fresh=await api.link(list.id,request);await assert.rejects(()=>api.receive(list.token,client),/unavailable/);await assert.rejects(()=>api.receive(fresh.token,client),/Verify/);
    await api.verify(fresh.token,{credential:'test'},base,response);assert.equal((await api.receive(fresh.token,{...base,headers:{cookie}})).items.length,1);
    const db=new DatabaseSync(join(directory,'houseworthit.sqlite'));db.prepare('UPDATE private_property_records SET expires=0 WHERE id=?').run(list.id);db.close();
    await assert.rejects(()=>api.receive(fresh.token,client),/unavailable/);await repo.cleanup();assert.equal(await repo.get(list.id,user.id,'shortlist'),undefined);
    await store.deleteUser(await store.userByEmail(user.email));assert.equal(await repo.get(s.id,user.id,'search'),undefined);
  }finally{OAuth2Client.prototype.verifyIdToken=original;}
});
