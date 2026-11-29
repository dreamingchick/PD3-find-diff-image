import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
async function start(page:Page,challenge=false){
 await page.goto('/');if(challenge)await page.getByRole('button',{name:'도전',exact:true}).click();
 await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled();
 await page.clock.install();
}
async function visibility(page:Page,state:'hidden'|'visible'){
 await page.evaluate(state=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>state});document.dispatchEvent(new Event('visibilitychange'))},state);
}
test('background challenge pauses until explicit resume and ignores hidden answers',async({page})=>{
 await start(page,true);await page.clock.runFor(2000);const header=page.locator('.play-header p'),before=await header.textContent();
 await visibility(page,'hidden');const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'계속 찾기'})).toBeDisabled();
 // Synthetic input reaches the handler even though the native modal blocks normal pointer input.
 await page.locator('canvas').first().evaluate(c=>{c.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))});
 await page.clock.runFor(120000);expect(await header.textContent()).toBe(before);await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');
 await visibility(page,'visible');await page.clock.runFor(5000);expect(await header.textContent()).toBe(before);await expect(dialog.getByText('화면을 벗어나 자동으로 멈췄어요. 계속 찾기를 누르면 시간과 힌트가 다시 이어집니다.')).toBeVisible();
 await dialog.getByRole('button',{name:'계속 찾기'}).click();await page.clock.runFor(2000);expect(await header.textContent()).not.toBe(before);await expect(page.getByRole('region',{name:'도전 결과'})).toHaveCount(0);
});
test('hint retains remaining active time across manual and background pause without another charge',async({page})=>{
 await start(page);await page.getByRole('button',{name:'힌트 1',exact:true}).click();await expect(page.locator('.play-status')).toHaveText('밝은 원 안의 차이를 찾아보세요.');await page.clock.runFor(750);
 await page.getByRole('button',{name:'플레이 메뉴',exact:true}).click();await page.clock.runFor(10000);await page.getByRole('button',{name:'계속 찾기'}).click();await page.clock.runFor(750);
 await visibility(page,'hidden');await page.clock.runFor(30000);await visibility(page,'visible');await page.getByRole('button',{name:'계속 찾기'}).click();
 await page.clock.runFor(1000);await expect(page.locator('.play-status')).toHaveText('밝은 원 안의 차이를 찾아보세요.');await page.clock.runFor(600);await expect(page.locator('.play-status')).not.toHaveText('밝은 원 안의 차이를 찾아보세요.');
 await page.getByRole('button',{name:'메인으로 돌아가기',exact:true}).click();await expect(page.getByLabel('보유 힌트 0',{exact:true})).toBeVisible();
 await expect.poll(()=>page.evaluate(async()=>{const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open('pd3-progress');r.onsuccess=()=>resolve(r.result)});try{return await new Promise<number>(resolve=>{const r=db.transaction('state').objectStore('state').get('progress');r.onsuccess=()=>resolve(r.result.sessions['sample-001'].hints)})}finally{db.close()}})).toBe(1);
});
test('page lifecycle pause persists normal progress and never opens a pause menu in lobby',async({page})=>{
 await start(page);const canvas=page.locator('canvas').first();await canvas.focus();for(let i=0;i<9;i++)await canvas.press('ArrowUp');await canvas.press('Enter');await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','1');
 await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));await page.clock.runFor(20000);await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'계속 찾기'}).click();await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','1');
 await page.getByRole('button',{name:'메인으로 돌아가기',exact:true}).click();await visibility(page,'hidden');await visibility(page,'visible');await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.reload();await page.getByRole('button',{name:/^이어서 찾기/}).click();await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','1');
});
