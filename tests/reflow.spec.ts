import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {answers} from '../packages/game-engine/index.mjs';
const spacing='*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
async function fits(page:Page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
async function start(page:Page){await page.getByRole('button',{name:'메인',exact:true}).click();await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled()}
test('user text spacing switches to page flow and leaves all lobby pages usable',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeEnabled();const style=await page.addStyleTag({content:spacing});await expect(page.locator('html')).toHaveAttribute('data-large-text','true');
 for(const name of ['내 기록','배지','설정','메인']){await page.getByRole('button',{name,exact:true}).click();await fits(page)}
 await start(page);const title=page.locator('.play-header h1');expect(await title.evaluate(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1)).toBe(true);await page.getByRole('button',{name:'플레이 메뉴',exact:true}).click();const menu=page.getByRole('dialog');expect(await menu.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await menu.getByRole('button',{name:'계속 찾기'}).click();await fits(page);await style.evaluate(e=>e.remove());await expect(page.locator('html')).toHaveAttribute('data-large-text','false');
});
test('400-percent equivalent small viewport keeps settings tutorial and result actions reachable',async({page},info)=>{
 await page.setViewportSize({width:320,height:256});await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-large-text','true');await page.getByRole('button',{name:'설정',exact:true}).click();await fits(page);await page.getByRole('button',{name:'처음 플레이 연습',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'나중에 연습하기'}).scrollIntoViewIfNeeded();expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await dialog.getByRole('button',{name:'나중에 연습하기'}).click();await start(page);
 const canvas=page.locator('canvas').first();for(const a of answers){await canvas.scrollIntoViewIfNeeded();const b=(await canvas.boundingBox())!;await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y)}
 const result=page.getByRole('region',{name:'클리어 결과'});await expect(result).toBeFocused();await result.getByRole('button',{name:'메인으로',exact:true}).scrollIntoViewIfNeeded();await expect(result.getByRole('button',{name:'메인으로',exact:true})).toBeInViewport();await fits(page);await page.screenshot({path:info.outputPath('reflow-result.png')});await result.getByRole('button',{name:'메인으로',exact:true}).click();await page.setViewportSize({width:1280,height:800});await expect(page.locator('html')).toHaveAttribute('data-large-text','false');
});
test('200-percent reading plus user spacing retains local preference and no horizontal scroll',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'설정',exact:true}).click();await page.getByRole('button',{name:'더 크게 · 200%',exact:true}).click();await page.addStyleTag({content:spacing});await fits(page);await page.getByRole('button',{name:'백업 다운로드'}).scrollIntoViewIfNeeded();await expect(page.getByRole('button',{name:'백업 다운로드'})).toBeInViewport();
 await page.getByRole('button',{name:'메인',exact:true}).click();await page.getByRole('button',{name:'처음 플레이 연습',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'나중에 연습하기'}).scrollIntoViewIfNeeded();expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);await dialog.getByRole('button',{name:'나중에 연습하기'}).click();expect(await page.evaluate(()=>localStorage.getItem('pd3-reading-size-v1'))).toBe('200');
});
