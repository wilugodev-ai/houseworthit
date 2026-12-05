import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const base=process.argv[2];
if(base!=='https://www.houseworthit.com')throw new Error('Supply the existing HouseWorthIt HTTPS origin.');
let cookie='',cleaned=false;
const checks={};
async function api(path,method='GET',body,session=cookie){
  const response=await fetch(`${base}/api/${path}`,{method,headers:{Origin:base,'x-houseworthit':'1',...(session?{Cookie:session}:{}),...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
  const text=await response.text();let json;try{json=JSON.parse(text);}catch{}
  return {response,json};
}
try{
  const page=await fetch(`${base}/shortlists`);assert.equal(page.status,200);assert.ok((await page.text()).includes('The right homes. One simple shortlist.'));
  assert.equal((await api('shortlists','GET',undefined,'')).response.status,401);checks.accountGate='passed';
  const registration=await api('auth/register','POST',{name:'Synthetic Shortlist Check',email:`hwi-shortlist-${Date.now()}@example.invalid`,password:randomBytes(24).toString('base64url'),consent:true},'');
  assert.equal(registration.response.status,201);cookie=registration.response.headers.get('set-cookie').split(';')[0];
  const catalog=await api('shortlists');assert.equal(catalog.response.status,200);assert.equal(catalog.json.sources.length,6);assert.match(catalog.response.headers.get('cache-control'),/no-store/);
  const criteria={mode:'buy',location:'33015',radius:10,minPrice:0,maxPrice:500000,propertyType:'any',beds:0,baths:0,maxHoa:500,features:{parking:'required',balcony:'preferred',pets:'any'},sources:['zillow']};
  const search=await api('shortlists/searches','POST',criteria);assert.equal(search.response.status,201);checks.neonSearch='passed';
  const advance=await api(`shortlists/searches/${search.json.id}/advance`,'POST');assert.equal(advance.response.status,200);assert.ok(!/syntax|relation|column|parameter|bind message|violates|database/i.test(advance.json.jobs[0].message));checks.durableSourceBudget='passed';checks.sourceProbe={source:'zillow',phase:advance.json.jobs[0].phase,message:advance.json.jobs[0].message};
  const manual=await api(`shortlists/searches/${search.json.id}/manual`,'POST',{url:'https://www.zillow.com/homedetails/10-Example-St/123_zpid/',address:'10 Example St',city:'Hialeah',zip:'33015',price:300000,beds:2,baths:2,hoa:null,features:{parking:true,pets:null,balcony:null}});assert.equal(manual.response.status,200);assert.equal(manual.json.matches.length,1);
  const saved=await api('shortlists/lists','POST',{searchId:search.json.id,title:'Synthetic private test',recipient:'client@example.invalid',phone:'+13055550100',intro:'Synthetic test only',items:[{id:manual.json.matches[0].listing.id,note:'Synthetic note; removed after verification.'}]});assert.equal(saved.response.status,201);assert.equal(saved.json.tokenHash,undefined);checks.privateSelection='passed';
  const publicPage=await fetch(`${base}/s/${saved.json.token}`);assert.equal(publicPage.status,200);assert.equal(publicPage.headers.get('referrer-policy'),'no-referrer');assert.match(publicPage.headers.get('x-robots-tag'),/noindex/);const html=await publicPage.text();assert.ok(!html.includes('10 Example St'));assert.ok(!html.includes('client@example.invalid'));checks.noPublicListingOrRecipientData='passed';
  assert.equal((await api(`shortlists/shared/${saved.json.token}`,'GET',undefined,'')).response.status,401);
  assert.equal((await api(`shortlists/lists/${saved.json.id}/revoke`,'POST')).response.status,200);assert.equal((await api(`shortlists/shared/${saved.json.token}/access`,'GET',undefined,'')).response.status,404);checks.recipientGateAndRevocation='passed';
  const replacement=await api(`shortlists/lists/${saved.json.id}/link`,'POST');assert.equal(replacement.response.status,200);assert.equal((await api(`shortlists/shared/${saved.json.token}/access`,'GET',undefined,'')).response.status,404);assert.equal((await api(`shortlists/shared/${replacement.json.token}`,'GET',undefined,'')).response.status,401);checks.tokenRotation='passed';
  assert.equal((await api('profile','DELETE')).response.status,200);assert.equal((await api('profile')).response.status,401);assert.equal((await api(`shortlists/shared/${replacement.json.token}/access`,'GET',undefined,'')).response.status,404);cleaned=true;checks.accountDeletionCascade='passed';
  const result={checked:new Date().toISOString(),...checks};await writeFile('.data/shortlists/hosted-check-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{
  if(cookie&&!cleaned){const removed=await api('profile','DELETE');if(removed.response.status!==200&&removed.response.status!==401)throw new Error('Synthetic verification account needs cleanup.');}
}
