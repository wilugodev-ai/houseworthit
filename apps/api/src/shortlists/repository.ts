import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import type { SourceId } from './types';

export type RecordRow<T> = {id: string; owner_id: string; kind: string; body: T; version: number; created: number; expires: number; token_hash: string | null; claimed?:true};
const parse = <T>(r: any): RecordRow<T> | undefined => r ? {...r,body:JSON.parse(r.body),created:Number(r.created),expires:Number(r.expires)} : undefined;

/** Owner-scoped records and a durable source budget shared by every Cloud Run instance. */
export class ShortlistRepository {
  private pool?: Pool;
  private db?: DatabaseSync;
  constructor() {
    if (process.env.STORAGE_BACKEND === 'neon') this.pool = new Pool({connectionString:process.env.DATABASE_URL,max:2,connectionTimeoutMillis:15000,idleTimeoutMillis:10000,statement_timeout:15000});
    else {
      const dir = resolve(process.env.DATA_DIRECTORY || '../../.data');
      mkdirSync(dir,{recursive:true});
      this.db = new DatabaseSync(resolve(dir,'houseworthit.sqlite'));
      this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    }
  }
  async initialize() {
    const schema = `
      CREATE TABLE IF NOT EXISTS private_property_records (
        id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL, body TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
        created BIGINT NOT NULL, expires BIGINT NOT NULL, token_hash TEXT UNIQUE, lease_until BIGINT NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS private_property_owner ON private_property_records(owner_id,kind);
      CREATE INDEX IF NOT EXISTS private_property_expiry ON private_property_records(expires);
      CREATE TABLE IF NOT EXISTS private_property_sessions (
        token TEXT PRIMARY KEY, record_id TEXT NOT NULL REFERENCES private_property_records(id) ON DELETE CASCADE,
        recipient_hash TEXT NOT NULL, expires BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS private_property_source_budget (
        source TEXT PRIMARY KEY, day TEXT NOT NULL, requests INTEGER NOT NULL, next_at BIGINT NOT NULL,
        blocked_until BIGINT NOT NULL DEFAULT 0, robots TEXT, robots_until BIGINT NOT NULL DEFAULT 0,
        lease_token TEXT, lease_until BIGINT NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS private_property_page_facts (
        key TEXT PRIMARY KEY, body TEXT NOT NULL, expires BIGINT NOT NULL
      );`;
    if (this.pool) await this.pool.query(schema); else this.db!.exec(schema);
    if(this.pool){await this.pool.query('ALTER TABLE private_property_source_budget ADD COLUMN IF NOT EXISTS lease_token TEXT');await this.pool.query('ALTER TABLE private_property_source_budget ADD COLUMN IF NOT EXISTS lease_until BIGINT NOT NULL DEFAULT 0');}
    else{const columns=this.db!.prepare('PRAGMA table_info(private_property_source_budget)').all() as {name:string}[];if(!columns.some(c=>c.name==='lease_token'))this.db!.exec('ALTER TABLE private_property_source_budget ADD COLUMN lease_token TEXT');if(!columns.some(c=>c.name==='lease_until'))this.db!.exec('ALTER TABLE private_property_source_budget ADD COLUMN lease_until BIGINT NOT NULL DEFAULT 0');}
  }
  async cleanup(now = Date.now()) {
    if (this.pool) {
      await this.pool.query('DELETE FROM private_property_sessions WHERE expires<=$1',[now]);
      await this.pool.query('DELETE FROM private_property_records WHERE expires<=$1',[now]);
      await this.pool.query('DELETE FROM private_property_page_facts WHERE expires<=$1',[now]);
    } else {
      this.db!.prepare('DELETE FROM private_property_sessions WHERE expires<=?').run(now);
      this.db!.prepare('DELETE FROM private_property_records WHERE expires<=?').run(now);
      this.db!.prepare('DELETE FROM private_property_page_facts WHERE expires<=?').run(now);
    }
  }
  async create<T>(id: string, owner: string, kind: string, body: T, expires: number, tokenHash: string | null = null) {
    await this.cleanup();
    const count = this.pool ? (await this.pool.query('SELECT COUNT(*) AS n FROM private_property_records WHERE owner_id=$1 AND kind=$2',[owner,kind])).rows[0].n : (this.db!.prepare('SELECT COUNT(*) AS n FROM private_property_records WHERE owner_id=? AND kind=?').get(owner,kind) as any).n;
    if (Number(count) >= 20) throw new Error('Keep up to 20 active searches or shortlists. Delete an older one first.');
    const args = [id,owner,kind,JSON.stringify(body),Date.now(),expires,tokenHash];
    if (this.pool) await this.pool.query('INSERT INTO private_property_records (id,owner_id,kind,body,created,expires,token_hash) VALUES ($1,$2,$3,$4,$5,$6,$7)',args);
    else this.db!.prepare('INSERT INTO private_property_records (id,owner_id,kind,body,created,expires,token_hash) VALUES (?,?,?,?,?,?,?)').run(...args);
  }
  async get<T>(id: string, owner: string, kind: string): Promise<RecordRow<T> | undefined> {
    return parse<T>(this.pool ? (await this.pool.query('SELECT * FROM private_property_records WHERE id=$1 AND owner_id=$2 AND kind=$3 AND expires>$4',[id,owner,kind,Date.now()])).rows[0] : this.db!.prepare('SELECT * FROM private_property_records WHERE id=? AND owner_id=? AND kind=? AND expires>?').get(id,owner,kind,Date.now()));
  }
  async list<T>(owner: string, kind: string): Promise<RecordRow<T>[]> {
    const rows = this.pool ? (await this.pool.query('SELECT * FROM private_property_records WHERE owner_id=$1 AND kind=$2 AND expires>$3 ORDER BY created DESC LIMIT 20',[owner,kind,Date.now()])).rows : this.db!.prepare('SELECT * FROM private_property_records WHERE owner_id=? AND kind=? AND expires>? ORDER BY created DESC LIMIT 20').all(owner,kind,Date.now());
    return rows.map(r => parse<T>(r)!);
  }
  async save<T>(row: RecordRow<T>, body: T, tokenHash = row.token_hash) {
    const expiry=(body as {expires?:unknown})?.expires;
    const expires=typeof expiry==='number'?Math.min(row.expires,expiry):row.expires;
    const args = [JSON.stringify(body),tokenHash,expires,row.id,row.owner_id,row.version,Date.now(),row.claimed?1:0];
    if (this.pool) return (await this.pool.query('UPDATE private_property_records SET body=$1,token_hash=$2,expires=$3,version=version+1,lease_until=0 WHERE id=$4 AND owner_id=$5 AND version=$6 AND expires>$7 AND (lease_until<=$7 OR $8=1)',args)).rowCount === 1;
    return this.db!.prepare('UPDATE private_property_records SET body=?,token_hash=?,expires=?,version=version+1,lease_until=0 WHERE id=? AND owner_id=? AND version=? AND expires>? AND (lease_until<=? OR ?=1)').run(...args.slice(0,7),args[6],args[7]).changes === 1;
  }
  async claim<T>(id: string, owner: string, kind: string, now = Date.now()): Promise<RecordRow<T> | undefined> {
    const row=parse<T>(this.pool?(await this.pool.query('UPDATE private_property_records SET lease_until=$1,version=version+1 WHERE id=$2 AND owner_id=$3 AND kind=$4 AND lease_until<=$5 AND expires>$5 RETURNING *',[now+25000,id,owner,kind,now])).rows[0]:this.db!.prepare('UPDATE private_property_records SET lease_until=?,version=version+1 WHERE id=? AND owner_id=? AND kind=? AND lease_until<=? AND expires>? RETURNING *').get(now+25000,id,owner,kind,now,now));
    return row?{...row,claimed:true}:undefined;
  }
  async remove(id: string, owner: string) {
    if (this.pool) await this.pool.query('DELETE FROM private_property_records WHERE id=$1 AND owner_id=$2',[id,owner]);
    else this.db!.prepare('DELETE FROM private_property_records WHERE id=? AND owner_id=?').run(id,owner);
  }
  async shared<T>(tokenHash: string): Promise<RecordRow<T> | undefined> {
    return parse<T>(this.pool ? (await this.pool.query("SELECT * FROM private_property_records WHERE token_hash=$1 AND kind='shortlist' AND expires>$2",[tokenHash,Date.now()])).rows[0] : this.db!.prepare("SELECT * FROM private_property_records WHERE token_hash=? AND kind='shortlist' AND expires>?").get(tokenHash,Date.now()));
  }
  async createSession(token: string, record: string, recipientHash: string, expires: number) {
    if (this.pool) await this.pool.query('INSERT INTO private_property_sessions VALUES ($1,$2,$3,$4)',[token,record,recipientHash,expires]);
    else this.db!.prepare('INSERT INTO private_property_sessions VALUES (?,?,?,?)').run(token,record,recipientHash,expires);
  }
  async hasSession(token: string, record: string, recipientHash: string) {
    const args = [token,record,recipientHash,Date.now()];
    return !!(this.pool ? (await this.pool.query('SELECT token FROM private_property_sessions WHERE token=$1 AND record_id=$2 AND recipient_hash=$3 AND expires>$4',args)).rows[0] : this.db!.prepare('SELECT token FROM private_property_sessions WHERE token=? AND record_id=? AND recipient_hash=? AND expires>?').get(...args));
  }
  async budget(id: SourceId) {
    const r = this.pool ? (await this.pool.query('SELECT * FROM private_property_source_budget WHERE source=$1',[id])).rows[0] : this.db!.prepare('SELECT * FROM private_property_source_budget WHERE source=?').get(id) as any;
    return r ? {...r,next_at:Number(r.next_at),blocked_until:Number(r.blocked_until),robots_until:Number(r.robots_until),lease_until:Number(r.lease_until)} : undefined;
  }
  async claimRequest(id: SourceId, delay = 15000, now = Date.now()) {
    const day = new Date(now).toISOString().slice(0,10);
    const leaseToken=randomBytes(16).toString('hex');
    const args = [id,day,now+Math.max(15000,delay),now,leaseToken,now+60000];
    let allowed: boolean;
    if (this.pool) allowed = (await this.pool.query(`INSERT INTO private_property_source_budget (source,day,requests,next_at,lease_token,lease_until) VALUES ($1,$2,1,$3,$5,$6)
      ON CONFLICT(source) DO UPDATE SET day=$2,requests=CASE WHEN private_property_source_budget.day=$2 THEN private_property_source_budget.requests+1 ELSE 1 END,next_at=$3,lease_token=$5,lease_until=$6
      WHERE private_property_source_budget.next_at<=$4 AND private_property_source_budget.blocked_until<=$4 AND private_property_source_budget.lease_until<=$4 AND (private_property_source_budget.day<>$2 OR private_property_source_budget.requests<50) RETURNING source`,args)).rowCount === 1;
    else allowed = !!this.db!.prepare(`INSERT INTO private_property_source_budget (source,day,requests,next_at,lease_token,lease_until) VALUES (?,?,1,?,?,?)
      ON CONFLICT(source) DO UPDATE SET day=excluded.day,requests=CASE WHEN private_property_source_budget.day=excluded.day THEN private_property_source_budget.requests+1 ELSE 1 END,next_at=excluded.next_at,lease_token=excluded.lease_token,lease_until=excluded.lease_until
      WHERE private_property_source_budget.next_at<=? AND private_property_source_budget.blocked_until<=? AND private_property_source_budget.lease_until<=? AND (private_property_source_budget.day<>? OR private_property_source_budget.requests<50) RETURNING source`).get(id,day,args[2],leaseToken,args[5],now,now,now,day);
    if(allowed)return {allowed,leaseToken,retryAt:now+Math.max(15000,delay)};
    const state = await this.budget(id);
    const tomorrow = Date.parse(`${day}T00:00:00Z`)+86400000;
    return {allowed,leaseToken:allowed?leaseToken:undefined,retryAt:Math.max(state?.next_at || 0,state?.blocked_until || 0,!allowed?state?.lease_until||0:0,state?.day === day && state.requests >= 50 ? tomorrow : 0)};
  }
  async releaseRequest(id:SourceId,token:string){
    if(this.pool)await this.pool.query('UPDATE private_property_source_budget SET lease_token=NULL,lease_until=0 WHERE source=$1 AND lease_token=$2',[id,token]);
    else this.db!.prepare('UPDATE private_property_source_budget SET lease_token=NULL,lease_until=0 WHERE source=? AND lease_token=?').run(id,token);
  }
  async robots(id: SourceId, body: string, now = Date.now()) {
    if (this.pool) await this.pool.query('UPDATE private_property_source_budget SET robots=$1,robots_until=$2 WHERE source=$3',[body,now+86400000,id]);
    else this.db!.prepare('UPDATE private_property_source_budget SET robots=?,robots_until=? WHERE source=?').run(body,now+86400000,id);
  }
  async block(id: SourceId, now = Date.now()) {
    if (this.pool) await this.pool.query('UPDATE private_property_source_budget SET blocked_until=$1 WHERE source=$2',[now+86400000,id]);
    else this.db!.prepare('UPDATE private_property_source_budget SET blocked_until=? WHERE source=?').run(now+86400000,id);
  }
  async cached<T>(key:string):Promise<T|undefined>{
    const row=this.pool?(await this.pool.query('SELECT body FROM private_property_page_facts WHERE key=$1 AND expires>$2',[key,Date.now()])).rows[0]:this.db!.prepare('SELECT body FROM private_property_page_facts WHERE key=? AND expires>?').get(key,Date.now()) as any;
    return row?JSON.parse(row.body):undefined;
  }
  async cache(key:string,body:unknown){
    const args=[key,JSON.stringify(body),Date.now()+86400000];
    if(this.pool)await this.pool.query('INSERT INTO private_property_page_facts VALUES ($1,$2,$3) ON CONFLICT(key) DO UPDATE SET body=excluded.body,expires=excluded.expires',args);
    else this.db!.prepare('INSERT INTO private_property_page_facts VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body,expires=excluded.expires').run(...args);
  }
  async close() { if (this.pool) await this.pool.end(); else this.db!.close(); }
}
export const shortlistRepository = new ShortlistRepository();
