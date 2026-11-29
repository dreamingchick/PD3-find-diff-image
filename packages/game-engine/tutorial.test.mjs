import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newTutorial,tutorialEvent,TUTORIAL_ANSWERS} from './tutorial.mjs';
const hit=answer=>({type:'hit',x:answer.x,y:answer.y});
test('tutorial requires a correct find then zoom then highlighted answer, independently of game records',()=>{
 const initial=newTutorial();let s=tutorialEvent(initial,hit(TUTORIAL_ANSWERS[0]));assert.equal(s.step,'zoom');assert.deepEqual(initial.found,[]);
 s=tutorialEvent(s,{type:'zoom',z:2});s=tutorialEvent(s,{type:'next'});assert.equal(s.step,'hint');
 s=tutorialEvent(s,{type:'hint'});s=tutorialEvent(s,hit(TUTORIAL_ANSWERS[1]));assert.equal(s.step,'complete');assert.deepEqual(s.found,[1,2]);assert.deepEqual(Object.keys(s).sort(),['feedback','found','hintUsed','step','zoomed']);
});
test('skipped steps invalid points and unobserved zoom cannot finish the lesson',()=>{
 let s=newTutorial();assert.equal(tutorialEvent(s,{type:'next'}),s);assert.equal(tutorialEvent(s,{type:'hint'}),s);
 assert.equal(tutorialEvent(s,{type:'hit',x:NaN,y:0}).step,'find');assert.equal(tutorialEvent(s,hit(TUTORIAL_ANSWERS[1])).step,'find');
 s=tutorialEvent(s,hit(TUTORIAL_ANSWERS[0]));for(const z of [1,1.4,Infinity,NaN,5])assert.equal(tutorialEvent(s,{type:'zoom',z}).zoomed,false);assert.equal(tutorialEvent(s,{type:'next'}).step,'zoom');
});
test('a hint must be used and duplicate hits cannot change completed tutorial state',()=>{
 let s=tutorialEvent(newTutorial(),hit(TUTORIAL_ANSWERS[0]));s=tutorialEvent(s,{type:'zoom',z:1.5});s=tutorialEvent(s,{type:'next'});
 assert.equal(tutorialEvent(s,hit(TUTORIAL_ANSWERS[1])).step,'hint');s=tutorialEvent(s,{type:'hint'});assert.equal(tutorialEvent(s,hit(TUTORIAL_ANSWERS[0])).step,'hint');
 s=tutorialEvent(s,hit(TUTORIAL_ANSWERS[1]));assert.equal(tutorialEvent(s,hit(TUTORIAL_ANSWERS[1])),s);assert.equal(tutorialEvent(s,{type:'hint'}),s);
});
