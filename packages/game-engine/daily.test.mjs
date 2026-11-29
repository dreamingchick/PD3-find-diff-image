import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dailyDate,dailyClear,dailyView,claimDaily,validateDaily,currentDaily} from './daily.mjs';
import {initialWallet} from './economy.mjs';
const today='2026-11-29';
test('Korean midnight changes the daily date without depending on the device timezone',()=>{
 assert.equal(dailyDate(new Date('2026-11-28T14:59:59.999Z')),'2026-11-28');assert.equal(dailyDate(new Date('2026-11-28T15:00:00Z')),today);
 assert.throws(()=>dailyDate(new Date('invalid')));
});
test('clear events count once across retries and modes, and poorer replays retain daily perfection',()=>{
 let d=dailyClear(undefined,today,'a','normal',3);d=dailyClear(d,today,'a','challenge',1);d=dailyClear(d,today,'a','normal',1);
 assert.deepEqual(d.completed,['a']);assert.deepEqual(d.perfect,['a']);assert.deepEqual(d.challenge,['a']);assert.ok(dailyView(d,today).goals.every(g=>g.ready&&!g.claimed));
});
test('claims grant each daily reward once and preserve first-clear claims and XP',()=>{
 let d=dailyClear(undefined,today,'a','challenge',3),wallet={...initialWallet(),xp:60,claimed:['a']};
 for(const id of ['daily-clear','daily-perfect','daily-challenge']){const result=claimDaily(d,today,wallet,id);assert.ok(result.ok);d=result.daily;wallet=result.wallet;const retry=claimDaily(d,today,wallet,id);assert.equal(retry.ok,false);assert.deepEqual(retry.wallet,wallet)}
 assert.deepEqual(wallet,{coins:50,xp:60,hints:1,claimed:['a']});
});
test('new dates reset goals but clock rollback cannot recreate or claim past rewards',()=>{
 const d=dailyClear(undefined,today,'a','normal',3),claimed=claimDaily(d,today,initialWallet(),'daily-clear');
 const next=currentDaily(claimed.daily,'2026-11-30');assert.equal(next.completed.length,0);assert.equal(next.claimed.length,0);
 assert.equal(dailyView(next,today).clockBackwards,true);assert.equal(claimDaily(next,today,claimed.wallet,'daily-clear').ok,false);assert.deepEqual(dailyClear(next,today,'b','challenge',3),next);
});
test('malformed dates identities claims and wallet overflows fail before mutation',()=>{
 const d=dailyClear(undefined,today,'a','normal',3),copy=structuredClone(d);
 for(const bad of [{...d,date:'2026-02-30'},{...d,completed:['a','a']},{...d,claimed:['unknown']},{...d,completed:[]},{...d,perfect:['__proto__']}])assert.throws(()=>validateDaily(bad));
 assert.throws(()=>dailyClear(d,today,'__proto__','normal',3));assert.throws(()=>claimDaily(d,today,{...initialWallet(),coins:Number.MAX_SAFE_INTEGER},'daily-clear'));assert.throws(()=>claimDaily(d,today,initialWallet(),'unknown'));assert.deepEqual(d,copy);
 assert.equal(claimDaily(undefined,today,initialWallet(),'daily-perfect').ok,false);
});
