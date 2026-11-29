import {emptyProgress,validateProgress} from "../../../packages/game-engine/progress.mjs";
import {awardFirstClear,exchangeHint,spendStockHint,continuePractice} from "../../../packages/game-engine/economy.mjs";
import {record} from "../../../packages/game-engine/rewards.mjs";
import {dailyDate,dailyClear,validateDaily,dailyView,claimDaily} from "../../../packages/game-engine/daily.mjs";
import type {DailyState} from "../../../packages/game-engine/daily.mjs";
import type {Entry} from "../../../packages/game-engine/rewards.mjs";
import type {Grant} from "../../../packages/game-engine/economy.mjs";
import type {Progress,Session} from "../../../packages/game-engine/progress.mjs";
export type {Progress,Session};
export const empty=emptyProgress;
let queue:Promise<unknown>=Promise.resolve(),channel:BroadcastChannel|undefined;
function bus(){try{if(typeof BroadcastChannel!=="undefined")return channel??(channel=new BroadcastChannel("pd3-progress"))}catch{}return undefined}
function db():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const r=indexedDB.open("pd3-progress",3);let timedOut=false,wait:ReturnType<typeof setTimeout>|undefined;
 r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("state"))r.result.createObjectStore("state");if(!r.result.objectStoreNames.contains("missions"))r.result.createObjectStore("missions")};
 r.onblocked=()=>{wait=setTimeout(()=>{timedOut=true;reject(Error("다른 창을 새로고침한 뒤 다시 시도해 주세요."))},3000)};
 r.onsuccess=()=>{if(wait)clearTimeout(wait);if(timedOut){r.result.close();return}r.result.onversionchange=()=>r.result.close();resolve(r.result)};
 r.onerror=()=>{if(wait)clearTimeout(wait);reject(r.error)};
})}

function edit<T>(change:(p:Progress,daily:unknown)=>{progress:Progress;value:T;daily?:DailyState},notify=true,recover=false):Promise<{progress:Progress;value:T}>{
 const run=queue.catch(()=>{}).then(async()=>{
  const d=await db();
  try{return await new Promise<{progress:Progress;value:T}>((resolve,reject)=>{
   const tx=d.transaction(["state","missions"],"readwrite"),store=tx.objectStore("state"),read=store.get("progress"),missions=tx.objectStore("missions"),dailyRead=missions.get("daily");
   let result:{progress:Progress;value:T},failure:unknown;
   let progressReady=false,dailyReady=false;
   const apply=()=>{if(!progressReady||!dailyReady)return;try{
    let old:Progress;try{old=validateProgress(read.result??empty())}catch(error){if(!recover)throw error;old=empty()}
    const next=change(old,dailyRead.result);
    const revision=old.revision+Number(notify);if(!Number.isSafeInteger(revision))throw Error("Revision overflow");
    result={progress:validateProgress({...next.progress,revision}),value:next.value};store.put(result.progress,"progress");
    if(next.daily)missions.put(validateDaily(next.daily),"daily");
   }catch(error){failure=error;tx.abort()}};
   read.onsuccess=()=>{progressReady=true;apply()};dailyRead.onsuccess=()=>{dailyReady=true;apply()};
   tx.oncomplete=()=>{if(notify){try{bus()?.postMessage("changed")}catch{}}resolve(result)};
   tx.onerror=()=>reject(failure??tx.error);tx.onabort=()=>reject(failure??tx.error??Error("Storage aborted"));
  })}finally{d.close()}
 });queue=run;return run;
}
export async function load(){return (await edit(p=>({progress:p,value:undefined}),false)).progress}
export function subscribe(listener:()=>void){const b=bus();b?.addEventListener("message",listener);return()=>b?.removeEventListener("message",listener)}
export async function replaceProgress(p:Progress){const validated=validateProgress(p);return (await edit(()=>({progress:validated,value:undefined}),true,true)).progress}
export async function saveSession(id:string,s:Session){return (await edit(p=>{
 const old=p.sessions[id],session=old?.attemptId===s.attemptId&&old.contentVersion===s.contentVersion?{...s,used:s.used||old.used,hints:Math.max(s.hints,old.hints),wrong:Math.max(s.wrong,old.wrong),elapsed:Math.max(s.elapsed,old.elapsed)}:s;
 return {progress:{...p,sessions:{...p.sessions,[id]:session}},value:undefined};
})).progress}
export async function commitClear(id:string,mode:string,entry:Entry):Promise<{progress:Progress;value:Grant}>{return edit((p,d)=>{
 if(!["normal","challenge"].includes(mode)||entry.stars<1)throw Error("Clear required");
 const key=id+":"+mode,records={...p.records,[key]:record(p.records[key],entry)},reward=awardFirstClear(p.wallet,id),sessions={...p.sessions};
 if(mode==="normal")delete sessions[id];
 return {progress:{...p,records,sessions,wallet:reward.wallet},value:reward.grant,daily:dailyClear(validateDaily(d),dailyDate(),id,mode,entry.stars)};
})}
export async function buyHint(){return edit(p=>{const result=exchangeHint(p.wallet);return {progress:{...p,wallet:result.wallet},value:result.ok}})}
export function commitContinue(attemptId:string){
 if(!/^[a-f0-9-]{36}$/.test(attemptId))return Promise.reject(Error('Invalid attempt'));
 const run=queue.catch(()=>{}).then(async()=>{
  const d=await db();try{return await new Promise<{progress:Progress;ok:boolean}>((resolve,reject)=>{
   const tx=d.transaction(['state','missions'],'readwrite'),state=tx.objectStore('state'),ledger=tx.objectStore('missions'),read=state.get('progress'),receipt=ledger.get('continue:'+attemptId);
   let p:Progress,ok=false,seen=0,failure:unknown;
   const apply=()=>{if(++seen!==2)return;try{const old=validateProgress(read.result??empty()),spent=continuePractice(old.wallet,!!receipt.result);ok=spent.ok;p=validateProgress({...old,wallet:spent.wallet,revision:old.revision+Number(ok)});if(ok){state.put(p,'progress');ledger.put({at:Date.now()},'continue:'+attemptId);const cursor=ledger.openCursor(IDBKeyRange.bound('continue:','continue:\uffff'));cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;if(c.key!=='continue:'+attemptId&&Number.isFinite(c.value?.at)&&c.value.at<Date.now()-7*86400000)c.delete();c.continue()}}}catch(e){failure=e;tx.abort()}};
   read.onsuccess=apply;receipt.onsuccess=apply;tx.oncomplete=()=>{if(ok){try{bus()?.postMessage('changed')}catch{}}resolve({progress:p,ok})};tx.onabort=()=>reject(failure??tx.error??Error('Continue aborted'));tx.onerror=()=>reject(failure??tx.error);
  })}finally{d.close()}
 });queue=run;return run;
}
export async function loadDaily(){return (await edit((p,d)=>{const value=dailyView(validateDaily(d),dailyDate());return {progress:p,value,daily:value.daily}},false)).value}
export async function claimGoal(id:string){return edit((p,d)=>{const date=dailyDate(),claim=claimDaily(validateDaily(d),date,p.wallet,id);return {progress:{...p,wallet:claim.wallet},value:{ok:claim.ok,view:dailyView(claim.daily,date)},daily:claim.daily}})}
export async function commitHint(id:string,mode:string,s:Session,source:"free"|"stock"){
 return edit<{ok:boolean;reason?:"stale"|"empty"}>(p=>{
  if(mode==="normal"){
   const current=p.sessions[id];
   if(!current||current.attemptId!==s.attemptId||current.contentVersion!==s.contentVersion||current.hints!==s.hints||current.used!==s.used)return {progress:p,value:{ok:false,reason:"stale"}};
  }
  if((source==="free"&&s.used)||(source==="stock"&&!s.used))return {progress:p,value:{ok:false,reason:"stale"}};
  const spent=source==="stock"?spendStockHint(p.wallet):{wallet:p.wallet,ok:true};
  if(!spent.ok)return {progress:p,value:{ok:false,reason:"empty"}};
  const sessions=mode==="normal"?{...p.sessions,[id]:{...s,used:true,hints:s.hints+1}}:p.sessions;
  return {progress:{...p,wallet:spent.wallet,sessions},value:{ok:true}};
 });
}
