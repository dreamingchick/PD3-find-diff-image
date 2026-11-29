import {test,expect} from '@playwright/test';
import {answers} from '../packages/game-engine/index.mjs';
import type {Page} from '@playwright/test';
async function start(page:Page){await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeEnabled();await page.getByRole('button',{name:/^스테이지 1 ·/}).focus();await page.keyboard.press('Enter');await expect(page.locator('.play-header h1')).toBeFocused();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled()}
test('keyboard focus follows lobby pages play pause and returning stage',async({page})=>{
 await page.goto('/');
 for(const [label,title] of [['내 기록','나의 발견 기록'],['배지','나의 발견 배지'],['설정','설정과 진행 보관'],['메인','천천히 보고,작은 차이를 발견해요.']]){
  await page.getByRole('button',{name:label,exact:true}).focus();await page.keyboard.press('Enter');await expect(page.locator('.lobby h1')).toBeFocused();await expect(page.locator('.lobby h1')).toHaveText(title);
 }
 await start(page);await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'플레이 메뉴',exact:true})).toBeFocused();await page.keyboard.press('Enter');await expect(page.getByRole('button',{name:'플레이 메뉴',exact:true})).toHaveAttribute('aria-expanded','true');await expect(page.getByRole('button',{name:'계속 찾기'})).toBeFocused();await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'플레이 메뉴',exact:true})).toBeFocused();await expect(page.getByRole('button',{name:'플레이 메뉴',exact:true})).toHaveAttribute('aria-expanded','false');
 await page.getByRole('button',{name:'메인으로 돌아가기',exact:true}).click();await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('.play-header h1')).toBeFocused();await page.goBack();await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeFocused();
});
test('repeated answer feedback has changing live counts and result receives keyboard focus',async({page},info)=>{
 await page.goto('/');await start(page);const canvas=page.locator('canvas').first();await canvas.focus();await canvas.press('Enter');await expect(page.locator('.play-announcement')).toHaveText('찾은 정답 0 / 5개 · 오답 1회');await canvas.press('Enter');await expect(page.locator('.play-announcement')).toHaveText('찾은 정답 0 / 5개 · 오답 2회');
 for(const [i,a] of answers.entries()){const b=(await canvas.boundingBox())!;await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y);await expect(page.locator('.play-announcement')).toHaveText(`찾은 정답 ${i+1} / 5개 · 오답 2회`)}
 const result=page.getByRole('region',{name:'클리어 결과'});await expect(result).toBeFocused();await page.keyboard.press('Tab');await expect(result.getByRole('button',{name:'메인으로',exact:true})).toBeFocused();
 const b=(await result.boundingBox())!,v=page.viewportSize()!;expect(b.x).toBeGreaterThanOrEqual(0);expect(b.y).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(v.width);expect(b.y+b.height).toBeLessThanOrEqual(v.height);await page.screenshot({path:info.outputPath('accessible-result.png')});
 await page.keyboard.press('Enter');await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeFocused();
});
test('image failure is an alert with reachable recovery and no false completion',async({page})=>{
 await page.route('**/samples/original.svg',r=>r.abort());await page.goto('/');await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('main').getByRole('alert')).toContainText('그림을 불러오지 못했어요.');await page.getByRole('button',{name:'이미지 다시 불러오기'}).focus();await page.unroute('**/samples/original.svg');await page.keyboard.press('Enter');await expect(page.locator('.play-header h1')).toBeFocused();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled();await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
});
test('small player controls have 44px targets legible secondary text and reduced-motion thumbnails',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeEnabled();
 for(const button of await page.locator('.segmented button,.wallet-line button,.lobby-nav button').all()){const b=(await button.boundingBox())!;expect(b.height).toBeGreaterThanOrEqual(44);expect(b.width).toBeGreaterThanOrEqual(44)}
 const ratios=await page.locator('.lobby-options p,.stage-filters button:not([aria-pressed=true]),.stage-meta,.lobby-nav button:not([aria-current])').evaluateAll(elements=>{
  const luminance=(s:string)=>{const rgb=s.match(/[\d.]+/g)!.slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
  return elements.map(e=>{const foreground=luminance(getComputedStyle(e).color),background=luminance(e.closest('nav')?'rgb(255,255,255)':'rgb(248,248,242)');return (Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05)})
 });for(const ratio of ratios)expect(ratio).toBeGreaterThanOrEqual(4.5);
 expect(await page.locator('.stage-art img').first().evaluate(e=>getComputedStyle(e).transitionDuration)).toBe('0s');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
