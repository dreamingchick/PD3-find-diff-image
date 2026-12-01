import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupStages} from './stage-groups.mjs';
const catalog=n=>Array.from({length:n},(_,i)=>({id:`sample-${i+1}`}));
test('thirty stages form one batch, forty append a second batch',()=>{
 assert.deepEqual(groupStages(catalog(30)).map(g=>[g.start,g.end,g.stages.length]),[[1,30,30]]);
 assert.deepEqual(groupStages(catalog(40)).map(g=>[g.start,g.end,g.stages.length]),[[1,30,30],[31,40,10]]);
});
test('future batches divide at 31 and 61 without changing source order',()=>{
 const all=catalog(65),groups=groupStages(all);
 assert.deepEqual(groups.map(g=>[g.start,g.end]),[[1,30],[31,60],[61,65]]);
 assert.deepEqual(groups.flatMap(g=>g.stages),all);
});
test('filters preserve original batch boundaries and omit empty batches',()=>{
 const all=catalog(65),visible=[all[30],all[39],all[60]],groups=groupStages(all,visible);
 assert.deepEqual(groups.map(g=>[g.start,g.end,g.stages.map(s=>s.id)]),[[31,60,['sample-31','sample-40']],[61,65,['sample-61']]]);
 assert.deepEqual(groupStages(all,[]),[]);
});
