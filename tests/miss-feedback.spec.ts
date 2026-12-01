import {test,expect} from '@playwright/test';
import {answers} from '../packages/game-engine/index.mjs';
import type {Page} from '@playwright/test';
async function start(page:Page){await page.clock.install();await page.goto('/');await page.getByRole('button',{name:/^스테이지 1 ·/}).click();await expect(page.getByRole('button',{name:'힌트 1',exact:true})).toBeEnabled()}
test('wrong tap paints a red X only on the tapped picture and expires',async({page})=>{
 await start(page);const canvas=page.locator('canvas').nth(1),b=(await canvas.boundingBox())!;
 await page.mouse.click(b.x+b.width*.5,b.y+b.height*.5);
 await expect(canvas).toHaveAttribute('data-miss-visible','true');await expect(page.locator('canvas').first()).toHaveAttribute('data-miss-visible','false');
 expect(Number(await canvas.getAttribute('data-miss-x'))).toBeCloseTo(.5,2);
 const painted=await canvas.evaluate(c=>{const canvas=c as HTMLCanvasElement;const pixel=canvas.getContext('2d')!.getImageData(Math.round(canvas.width/2+5*canvas.width/canvas.clientWidth),Math.round(canvas.height/2+5*canvas.width/canvas.clientWidth),1,1).data;return pixel[0]>230&&pixel[1]>40&&pixel[1]<120&&pixel[2]>50&&pixel[2]<140});expect(painted).toBe(true);
 await page.clock.fastForward(901);await expect(canvas).toHaveAttribute('data-miss-visible','false');
 await page.mouse.click(b.x+b.width*.35,b.y+b.height*.85);await expect(canvas).toHaveAttribute('data-miss-visible','true');expect(Number(await canvas.getAttribute('data-miss-x'))).toBeCloseTo(.35,2);
});
test('zoomed wrong input stays at its image point and dragging is not a miss',async({page})=>{
 await start(page);const canvas=page.locator('canvas').first();await canvas.focus();for(let i=0;i<4;i++)await canvas.press('+');
 await expect.poll(async()=>Number(await canvas.getAttribute('data-zoom'))).toBeGreaterThan(2);
 const b=(await canvas.boundingBox())!;await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await expect(canvas).toHaveAttribute('data-miss-visible','true');
 expect(Number(await canvas.getAttribute('data-miss-x'))).toBeCloseTo(.5,2);expect(Number(await canvas.getAttribute('data-miss-y'))).toBeCloseTo(.5,2);
 await page.clock.fastForward(901);await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width*.6,b.y+b.height*.55,{steps:5});await page.mouse.up();await expect(canvas).toHaveAttribute('data-miss-visible','false');
});
test('correct and duplicate hits do not paint X; restart clears an existing miss',async({page})=>{
 await start(page);const canvas=page.locator('canvas').first(),b=(await canvas.boundingBox())!,a=answers[0];
 for(let i=0;i<2;i++){await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y);await expect(canvas).toHaveAttribute('data-miss-visible','false')}
 await page.mouse.click(b.x+b.width*.5,b.y+b.height*.5);await expect(canvas).toHaveAttribute('data-miss-visible','true');
 await page.getByRole('button',{name:'플레이 메뉴',exact:true}).click();await page.getByRole('button',{name:'다시 시작',exact:true}).click();await expect(canvas).toHaveAttribute('data-miss-visible','false');
});
