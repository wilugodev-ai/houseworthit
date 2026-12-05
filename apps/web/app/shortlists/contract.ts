import type { Criteria, Listing, Match, SourceJob } from '../../../api/src/shortlists/types';
export type { Criteria, Listing, Match };
export type Site = {id:Listing['source'];name:string;origin:string;terms:string;contact:string;permission:string;requestedDate:string;requestsPerDay:number;retentionDays:number};
export type SearchView = {id:string;criteria:Criteria;created:number;expires:number;matches:Match[];jobs:Pick<SourceJob,'id'|'phase'|'searchUrl'|'message'|'found'|'retryAt'>[];complete:boolean;retryAt:number};
export type ReceivedList = {title:string;intro:string;items:{match:Match;note:string}[];expires:number;created:number};
export type SavedList = ReceivedList & {id:string;recipient:string;phone:string;revoked:boolean;token?:string};
export type Index = {sources:Site[];searches:{id:string;location:string;mode:string;created:number;expires:number}[];shortlists:{id:string;title:string;recipient:string;expires:number;revoked:boolean;count:number}[]};
export class ApiError extends Error {constructor(message:string,public status:number){super(message);}}
export async function api<T>(path:string,method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
  const r=await fetch(`/api/${path}`,{method,cache:'no-store',headers:{'x-houseworthit':'1',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal});
  const result=await r.json().catch(()=>({message:'The service is temporarily unavailable.'}));
  if(!r.ok)throw new ApiError(typeof result.message==='string'?result.message:'Please check your details and try again.',r.status);
  return result;
}
