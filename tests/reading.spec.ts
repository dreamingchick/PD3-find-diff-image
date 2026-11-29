import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {answers} from '../packages/game-engine/index.mjs';
async function settings(page:Page){await page.getByRole('button',{name:'설정',exact:true}).click();await expect(page.getByRole('heading',{name:'설정과 진행 보관',exact:true})).toBeVisible();await expect(page.getByRole('group',{name:'글자 크기 선택',exact:true})).toHaveCount(0)}
async function snapshot(page:Page){return page.evaluate(async()=>{const d=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open('pd3-progress');r.onsuccess=()=>resolve(r.result)});try{return await new Promise(resolve=>{const tx=d.transaction(['state','missions']),a=tx.objectStore('state').get('progress'),b=tx.objectStore('missions').get('daily');tx.oncomplete=()=>resolve({progress:a.result,daily:b.result})})}finally{d.close()}})}
async function noOverflow(page:Page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
async function noClipping(page:Page){expect(await page.locator('.pair .puzzle-frame').evaluateAll(frames=>frames.every(frame=>{const c=frame.querySelector('canvas');if(!c)return false;const a=frame.getBoundingClientRect(),b=c.getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=a.left-1&&b.top>=a.top-1&&b.right<=a.right+1&&b.bottom<=a.bottom+1}))).toBe(true)}

test('obsolete app size is removed and ignored across reload and storage events without changing progress',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('pd3-reading-size-v1','200'));await page.goto('/');await settings(page);const before=await snapshot(page);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.style.fontSize)).toBe('');await expect.poll(()=>page.evaluate(()=>localStorage.getItem('pd3-reading-size-v1'))).toBeNull();
 await page.evaluate(()=>{localStorage.setItem('pd3-reading-size-v1','150');window.dispatchEvent(new StorageEvent('storage',{key:'pd3-reading-size-v1',newValue:'150'}))});
 expect(await page.evaluate(()=>document.documentElement.style.fontSize)).toBe('');
 for(const label of ['내 기록','배지','메인','설정']){await page.getByRole('button',{name:label,exact:true}).click();await noOverflow(page)}
 await page.reload();await settings(page);expect(await snapshot(page)).toEqual(before);expect(await page.evaluate(()=>document.documentElement.style.fontSize)).toBe('');
});

test('large play has usable scroll gutters zoomed answers menu and reachable results',async({page,context},info)=>{
 await page.goto('/');await settings(page);await page.evaluate(()=>{document.documentElement.style.fontSize='200%'});await expect(page.locator('html')).toHaveAttribute('data-large-text','true');await page.getByRole('button',{name:'메인',exact:true}).click();await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled();await noOverflow(page);
 await noClipping(page);const canvas=page.locator('canvas').first();let b=(await canvas.boundingBox())!;expect(b.x).toBeGreaterThanOrEqual(20);expect(Math.abs(b.width-b.height)).toBeLessThan(1);
 if(info.project.name!=='desktop'){
  const cdp=await context.newCDPSession(page),v=page.viewportSize()!;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:5,y:v.height*.8}]});for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:5,y:v.height*(.8-i*.07)}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(0);await cdp.detach();
 }
 await canvas.scrollIntoViewIfNeeded();await canvas.press('+');await canvas.press('+');b=(await canvas.boundingBox())!;const z=Number(await canvas.getAttribute('data-zoom')),a=answers[0];await page.mouse.click(b.x+b.width*(.5+(a.x-.5)*z),b.y+b.height*(.5+(a.y-.5)*z));await expect(page.getByRole('progressbar',{name:'찾은 정답'})).toHaveAttribute('aria-valuenow','1');await canvas.press('0');
 await page.getByRole('button',{name:'플레이 메뉴',exact:true}).click();await expect(page.getByRole('button',{name:'계속 찾기'})).toBeFocused();await page.getByRole('button',{name:'계속 찾기'}).click();await expect(page.getByRole('button',{name:'플레이 메뉴',exact:true})).toHaveAttribute('aria-expanded','false');
 for(const a of answers.slice(1)){await canvas.scrollIntoViewIfNeeded();b=(await canvas.boundingBox())!;await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y)}
 const result=page.getByRole('region',{name:'클리어 결과'});await expect(result).toBeFocused();await result.getByRole('button',{name:'메인으로',exact:true}).scrollIntoViewIfNeeded();await expect(result.getByRole('button',{name:'메인으로',exact:true})).toBeInViewport();await noOverflow(page);await page.screenshot({path:info.outputPath('large-text-result.png')});await result.getByRole('button',{name:'메인으로',exact:true}).click();await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeFocused();
});
test('browser root-font enlargement reflows player and tutorial without choosing an app preference',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'처음 플레이 연습',exact:true})).toBeEnabled();await page.evaluate(()=>{document.documentElement.style.fontSize='200%'});await expect(page.locator('html')).toHaveAttribute('data-large-text','true');await noOverflow(page);await page.getByRole('button',{name:'처음 플레이 연습',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'나중에 연습하기'}).scrollIntoViewIfNeeded();expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await dialog.getByRole('button',{name:'나중에 연습하기'}).click();await settings(page);await expect(page.getByRole('button',{name:'기본 · 100%',exact:true})).toHaveCount(0);await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));await expect(page.locator('html')).toHaveAttribute('data-large-text','false');
});
test('blocked obsolete storage cleanup cannot restore an app size or break ordinary play',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('pd3-reading-size-v1','200');const remove=Storage.prototype.removeItem;Storage.prototype.removeItem=function(key){if(key==='pd3-reading-size-v1')throw new DOMException('Blocked','SecurityError');return remove.call(this,key)}});
 await page.goto('/');await settings(page);expect(await page.evaluate(()=>document.documentElement.style.fontSize)).toBe('');await page.getByRole('button',{name:'메인',exact:true}).click();await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled();
 await expect(page.locator('html')).toHaveAttribute('data-large-text','false');const canvas=page.locator('canvas').first(),b=(await canvas.boundingBox())!,a=answers[0];await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y);await expect(page.getByRole('progressbar',{name:'찾은 정답'})).toHaveAttribute('aria-valuenow','1');await noOverflow(page);await noClipping(page);
});
