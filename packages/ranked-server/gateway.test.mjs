import {test} from 'node:test';import assert from 'node:assert/strict';import {createRankedHandler,hashToken} from '../../supabase/functions/pd3-ranked/gateway.mjs';
const KEY='sb_publishable_synthetic_key';
const request=(op,data={},extra={})=>new Request('https://fixture.supabase.co/functions/v1/pd3-ranked',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',...extra},body:JSON.stringify({op,data})});
test('gateway authorizes only known project keys and origins and bounds method body and operations',async()=>{
 let called=0;const handle=createRankedHandler({publishableKeys:[KEY],call:async()=>{called++;return {entries:[]}}});
 assert.equal((await handle(request('daily',{}, {apikey:'wrong'}))).status,401);assert.equal((await handle(request('daily',{}, {origin:'https://attacker.example'}))).status,403);assert.equal((await handle(request('continue'))).status,400);assert.equal((await handle(request('input'))).status,401);assert.equal(called,0);
 assert.equal((await handle(new Request('https://fixture/',{method:'GET'}))).status,405);assert.equal((await handle(request('daily',{long:'x'.repeat(9000)}))).status,400);assert.equal((await handle(request('daily'))).status,200);
});
test('raw random bearer goes only to owner response while downstream sees only its SHA256 hash',async()=>{
 const seen=[];const handle=createRankedHandler({publishableKeys:[KEY],call:async(op,hash)=>{seen.push({op,hash});return op==='daily'?{available:true}:{tag:'1'}}});
 const result=await (await handle(request('token'))).json();assert.match(result.token,/^[a-f0-9]{64}$/);assert.equal(seen[1].hash,await hashToken(result.token));assert.notEqual(seen[1].hash,result.token);
 const second=await (await handle(request('token'))).json();assert.notEqual(second.token,result.token);await handle(request('profile',{}, {'x-pd3-token':result.token}));assert.equal(seen.at(-1).hash,await hashToken(result.token));
});
test('no challenge means no token creation, database details are redacted and known errors survive',async()=>{
 const unavailable=createRankedHandler({publishableKeys:[KEY],call:async()=>({available:false})});assert.equal((await unavailable(request('token'))).status,503);
 const fail=createRankedHandler({publishableKeys:[KEY],call:async()=>{throw Error('private database credentials / answers')}});assert.deepEqual(await (await fail(request('daily'))).json(),{error:'network'});
 const rate=createRankedHandler({publishableKeys:[KEY],call:async()=>{throw Error('pd3:rate')}});assert.equal((await rate(request('daily'))).status,429);
});
