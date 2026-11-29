import {test,before,beforeEach,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {answers} from '../game-engine/index.mjs';
import {evaluate} from '../game-engine/rewards.mjs';
let db;const VERSION='a'.repeat(64),TOKEN='b'.repeat(64),OTHER='c'.repeat(64);
before(async()=>{db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to anon,authenticated,service_role;');for(const name of (await readdir(new URL('../../supabase/migrations/',import.meta.url))).filter(n=>n.includes('_pd3_rank')).sort())await db.exec(await readFile(new URL('../../supabase/migrations/'+name,import.meta.url),'utf8'))});
beforeEach(async()=>{await db.exec('reset role;truncate public.pd3_rank_profiles,public.pd3_rank_days,public.pd3_rank_versions,public.pd3_rank_budget restart identity cascade;');await db.query("insert into public.pd3_rank_versions(version,title,images,answers,time_limit,approved,provenance) values($1,'Synthetic competition',$2::jsonb,$3::jsonb,120,true,'synthetic-independent-fixture')",[VERSION,JSON.stringify(['/samples/original.svg','/samples/modified.svg']),JSON.stringify(answers)]);await db.exec(`insert into public.pd3_rank_days(day,version,active) values((now() at time zone 'Asia/Seoul')::date,'${VERSION}',true);set role service_role;`);await call('token',TOKEN);await call('token',OTHER)});
after(async()=>{await db?.close()});
async function call(op,token=TOKEN,data={}){return (await db.query('select public.pd3_rank_call($1,$2,$3::jsonb) as result',[op,token,JSON.stringify(data)])).rows[0].result}
async function start(){const session=await call('create');return (await call('ready',TOKEN,{sessionId:session.id})).session}
async function input(s,a,eventId=randomUUID()){return call('input',TOKEN,{sessionId:s.id,eventId,side:0,x:a.x,y:a.y})}
async function admin(sql,args=[]){await db.exec('reset role');try{return await db.query(sql,args)}finally{await db.exec('set role service_role')}}
test('anonymous/authenticated cannot call privileged RPCs or read/write ranked answers sessions or entries',async()=>{
 for(const role of ['anon','authenticated']){await db.exec('reset role;set role '+role);for(const table of ['versions','days','profiles','sessions','events','entries','budget'])await assert.rejects(()=>db.query('select * from public.pd3_rank_'+table));await assert.rejects(()=>call('daily',null));await assert.rejects(()=>db.query('select public.pd3_rank_prune()'))}await db.exec('reset role;set role service_role');
 const daily=await call('daily',null);assert.equal(daily.available,true);assert.equal(daily.answers,undefined);assert.equal(daily.count,5);
});
test('session token ownership ready idempotence and client-forged finish cannot create a result',async()=>{
 const pending=await call('create');assert.equal(pending.status,'pending');assert.deepEqual(pending.found,[]);await assert.rejects(()=>input(pending,answers[0]),/notready/);await assert.rejects(()=>call('ready',OTHER,{sessionId:pending.id}),/notfound/);
 const a=(await call('ready',TOKEN,{sessionId:pending.id})).session,b=(await call('ready',TOKEN,{sessionId:pending.id})).session;assert.equal(a.readyAt,b.readyAt);
 const result=await call('finish',TOKEN,{sessionId:a.id,score:999999,found:answers.map(a=>a.id),elapsed:0});assert.equal(result.session.status,'active');assert.equal(result.session.score,0);assert.equal((await call('dailyBoard',null)).entries.length,0);
});
test('input deduplication rejects changed payload and wrong duplicate answer invalid coordinates do not multiply state',async()=>{
 const s=await start(),eventId=randomUUID(),wrong={sessionId:s.id,eventId,side:0,x:.01,y:.99};const first=await call('input',TOKEN,wrong);assert.equal(first.session.wrong,1);assert.deepEqual(await call('input',TOKEN,wrong),first);await assert.rejects(()=>call('input',TOKEN,{...wrong,x:.2}),/conflict/);
 const hit=await input(s,answers[0]);assert.equal(hit.kind,'correct');assert.equal(hit.session.found.length,1);assert.equal(hit.session.found[0].id,1);assert.equal((await input(s,answers[0])).kind,'duplicate');
 for(const x of [-1,2,'NaN','Infinity'])await assert.rejects(()=>input(s,{x,y:.1}),/invalid/);assert.equal((await call('state',TOKEN,{sessionId:s.id})).session.wrong,1);
});
test('only one server-selected hint is allowed and a retry returns the same target without another debit',async()=>{
 const s=await start(),eventId=randomUUID(),request={sessionId:s.id,eventId};const a=await call('hint',TOKEN,request);assert.equal(a.session.hints,1);assert.ok(answers.some(x=>x.id===a.hint.id));assert.deepEqual(await call('hint',TOKEN,request),a);await assert.rejects(()=>call('hint',TOKEN,{sessionId:s.id,eventId:randomUUID()}),/nohint/);assert.equal(a.session.found.length,0);
});
test('server elapsed time and wrong penalty expire challenge; client pause/continue fields cannot extend it',async()=>{
 const s=await start();await admin("update public.pd3_rank_sessions set ready_at=now()-interval '121 seconds' where id=$1",[s.id]);const result=await input(s,answers[0]);assert.equal(result.session.status,'failed');assert.equal(result.session.found.length,0);await assert.rejects(()=>call('continue',TOKEN,{sessionId:s.id}),/invalid/);assert.equal((await call('dailyBoard',null)).entries.length,0);
});
test('actual complete results match shared scoring and only the best verified daily run contributes to a season',async()=>{
 const s=await start();await admin("update public.pd3_rank_sessions set ready_at=now()-interval '10 seconds' where id=$1",[s.id]);let result;for(const a of answers)result=await input(s,a);assert.equal(result.session.status,'complete');assert.equal(result.session.score,evaluate({answers,found:answers.map(a=>a.id),wrong:0,hints:0,mode:'challenge',remaining:110,cleared:true}).score);
 assert.equal((await call('dailyBoard',null)).entries.length,0);await call('nickname',TOKEN,{nickname:'별 찾기'});let board=(await call('dailyBoard',null)).entries;assert.equal(board.length,1);assert.equal(board[0].score,result.session.score);assert.equal(board[0].token_hash,undefined);
 await admin("update public.pd3_rank_sessions set created_at=created_at-interval '3 seconds' where profile_id=(select id from public.pd3_rank_profiles where token_hash=$1)",[TOKEN]);const slower=await start();await admin("update public.pd3_rank_sessions set ready_at=now()-interval '20 seconds' where id=$1",[slower.id]);await input(slower,{x:.01,y:.99});for(const a of answers)await input(slower,a);assert.equal((await call('dailyBoard',null)).entries[0].score,result.session.score);assert.equal((await call('seasonBoard',null)).entries[0].days,1);
});
test('nickname sanitization cooldown, deletion and retention preserve minimal anonymous identity boundaries',async()=>{
 await call('nickname',TOKEN,{nickname:'별빛'});await call('nickname',OTHER,{nickname:'별빛'});assert.notEqual((await call('profile')).tag,(await call('profile',OTHER)).tag);await assert.rejects(()=>call('nickname',TOKEN,{nickname:'새 이름'}),/cooldown/);await assert.rejects(()=>call('nickname',TOKEN,{nickname:'<script>'}),/nickname/);await call('erase');await assert.rejects(()=>call('profile'),/unauthorized/);
 await admin("update public.pd3_rank_profiles set last_seen=now()-interval '91 days' where token_hash=$1",[OTHER]);assert.equal((await db.query('select public.pd3_rank_prune() as p')).rows[0].p.profiles,1);await assert.rejects(()=>call('profile',OTHER),/unauthorized/);
});
test('unapproved or disabled content cannot be issued or judged; day rollover and stale ready are rejected',async()=>{
 const s=await start();await admin('update public.pd3_rank_days set active=false');assert.equal((await call('daily',null)).available,false);await assert.rejects(()=>input(s,answers[0]),/unavailable/);await admin('update public.pd3_rank_days set active=true');await admin("update public.pd3_rank_sessions set created_at=now()-interval '16 minutes' where id=$1",[s.id]);await assert.rejects(()=>input(s,answers[0]),/expired/);await admin('update public.pd3_rank_versions set approved=false');assert.equal((await call('daily',null)).available,false);await assert.rejects(()=>call('create'),/unavailable/);
});

test('issued versions cannot change geometry or timing and staging global request budget fails closed',async()=>{
 await start();await assert.rejects(()=>admin('update public.pd3_rank_versions set time_limit=600'),/immutable/);await assert.rejects(()=>admin("update public.pd3_rank_versions set answers='[]'::jsonb"));await admin('update public.pd3_rank_budget set requests=10000');await assert.rejects(()=>call('daily',null),/rate/);
});
