import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {answers} from '../packages/game-engine/index.mjs';
import {emptyProgress,backup} from '../packages/game-engine/progress.mjs';
import {record} from '../packages/game-engine/rewards.mjs';
async function complete(page:Page){
 await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled();
 for(const [i,a] of answers.entries()){const b=(await page.locator('canvas').nth(i%2).boundingBox())!;await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y);await expect(page.getByRole('progressbar',{name:'찾은 정답'})).toHaveAttribute('aria-valuenow',String(i+1))}
 await expect(page.locator('.clear-reward')).not.toContainText('저장하고');await page.getByRole('button',{name:'메인으로',exact:true}).click();
}
async function read(page:Page,store='state',key='progress'){return page.evaluate(async({store,key})=>{const d=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('pd3-progress');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});try{return await new Promise<any>((resolve,reject)=>{const r=d.transaction(store).objectStore(store).get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{d.close()}},{store,key})}
const claim=(page:Page,title:string)=>page.getByRole('button',{name:`${title} · 보상 받기`,exact:true});
test('daily rewards are manual and atomic across two tabs, modes reload and repeat clears',async({page,context},info)=>{
 await page.goto('/');await complete(page);await expect(claim(page,'오늘의 발견')).toBeEnabled();await expect(page.getByLabel('보유 코인 100',{exact:true})).toBeVisible();
 const other=await context.newPage();await other.goto('/');await expect(claim(other,'오늘의 발견')).toBeEnabled();
 await Promise.all([page.evaluate(()=>document.querySelector<HTMLButtonElement>('button[aria-label="오늘의 발견 · 보상 받기"]')!.click()),other.evaluate(()=>document.querySelector<HTMLButtonElement>('button[aria-label="오늘의 발견 · 보상 받기"]')!.click())]);
 for(const p of [page,other]){await expect(p.getByLabel('보유 코인 125',{exact:true})).toBeVisible();await expect(p.getByRole('button',{name:'오늘의 발견 · 수령 완료',exact:true})).toBeDisabled()}
 await claim(page,'반짝이는 하루').click();await expect(page.getByLabel('보유 힌트 1',{exact:true})).toBeVisible();await page.getByRole('button',{name:'도전',exact:true}).click();await complete(page);await claim(page,'작은 용기').click();await expect(page.getByLabel('보유 코인 150',{exact:true})).toBeVisible();await expect(page.getByText(/3 \/ 3 보상 수령/)).toBeVisible();
 await page.screenshot({path:info.outputPath('daily-goals.png'),fullPage:true});await complete(page);await expect(page.getByLabel('보유 코인 150',{exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:/수령 완료$/})).toHaveCount(3);expect((await read(page,'missions','daily')).claimed).toHaveLength(3);await other.close();
});
test('backup restore cannot reset daily claims and Korean midnight resets goals without accepting clock rollback',async({page})=>{
 await page.clock.install({time:new Date('2026-11-28T14:50:00Z')});await page.goto('/');await complete(page);const old=await read(page);await claim(page,'오늘의 발견').click();
 await page.getByRole('button',{name:'설정',exact:true}).click();await page.getByLabel('백업 복원').setInputFiles({name:'before-claim.json',mimeType:'application/json',buffer:Buffer.from(backup(old))});await expect(page.getByText('진행을 복원했습니다.',{exact:true})).toBeVisible();await page.getByRole('button',{name:'메인',exact:true}).click();await expect(page.getByLabel('보유 코인 100',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'오늘의 발견 · 수령 완료',exact:true})).toBeDisabled();
 await page.clock.setFixedTime(new Date('2026-11-28T15:00:00Z'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.getByText(/2026-11-29 · 0 \/ 3 보상 수령/)).toBeVisible();await expect(page.getByRole('button',{name:'오늘의 발견 · 진행 중',exact:true})).toBeDisabled();
 await complete(page);await claim(page,'오늘의 발견').click();await expect(page.getByLabel('보유 코인 125',{exact:true})).toBeVisible();await page.clock.setFixedTime(new Date('2026-11-28T14:59:00Z'));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.getByText('기기 날짜가 저장된 목표 날짜보다 이전이에요. 시간을 확인하면 보상을 받을 수 있어요.',{exact:true})).toBeVisible();await expect(claim(page,'반짝이는 하루')).toBeDisabled();await page.reload();expect((await read(page,'missions','daily')).date).toBe('2026-11-29');
});
test('version-two migration keeps old progress, blocks old writers and rolls back both wallet and daily claim on failure',async({page})=>{
 const p=emptyProgress(),entry={score:4500,stars:3,elapsed:20,wrong:0,hints:0};p.records['sample-001:normal']=record(undefined,entry);p.wallet={coins:37,xp:60,hints:2,claimed:['sample-001']};
 await page.goto('/samples/original.svg');await page.evaluate(async value=>{const d=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('pd3-progress',2);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});await new Promise<void>((resolve,reject)=>{const tx=d.transaction('state','readwrite');tx.objectStore('state').put(value,'progress');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)});d.close()},p);
 await page.goto('/');await expect(page.getByLabel('보유 코인 37',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'오늘의 발견 · 진행 중',exact:true})).toBeDisabled();
 const oldWriter=await page.evaluate(()=>new Promise<string>(resolve=>{const r=indexedDB.open('pd3-progress',2);r.onerror=e=>{e.preventDefault();resolve(r.error?.name??'unknown')};r.onsuccess=()=>{r.result.close();resolve('unexpected')}}));expect(oldWriter).toBe('VersionError');await complete(page);
 await page.evaluate(()=>{const original=IDBObjectStore.prototype.put;(window as any).__restoreDailyPut=()=>{IDBObjectStore.prototype.put=original};IDBObjectStore.prototype.put=function(value:any,key?:IDBValidKey){if(this.name==='missions'&&value.claimed?.includes('daily-clear'))throw Error('Synthetic daily write failure');return original.call(this,value,key!)}});
 await claim(page,'오늘의 발견').click();await expect(page.getByText('보상을 저장하지 못했어요. 다시 시도해 주세요.',{exact:true})).toBeVisible();expect((await read(page)).wallet.coins).toBe(37);expect((await read(page,'missions','daily')).claimed).toEqual([]);
 await page.evaluate(()=>(window as any).__restoreDailyPut());await claim(page,'오늘의 발견').click();await expect(page.getByLabel('보유 코인 62',{exact:true})).toBeVisible();expect((await read(page,'missions','daily')).claimed).toEqual(['daily-clear']);
});
