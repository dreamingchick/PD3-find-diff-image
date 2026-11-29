import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {createHash} from 'node:crypto';
import {canonicalContent} from '../packages/studio-core/index.mjs';
async function fixtures(page:Page,extra=false){const data=await page.evaluate(add=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d')!;x.fillStyle='#e6e6e6';x.fillRect(0,0,256,256);const original=c.toDataURL('image/png').split(',')[1];x.fillStyle='#dc2850';for(let i=0;i<5;i++)x.fillRect(20+i*40,80,16,16);if(add)x.fillRect(230,230,8,8);return {original,modified:c.toDataURL('image/png').split(',')[1]}},extra);return {original:Buffer.from(data.original,'base64'),modified:Buffer.from(data.modified,'base64')}}
async function editor(page:Page){await page.goto('/studio');await expect(page.getByRole('button',{name:'새 초안',exact:true})).toBeEnabled();const files=await fixtures(page);await page.getByLabel('원본 이미지',{exact:true}).setInputFiles({name:'original.png',mimeType:'image/png',buffer:files.original});await expect(page.getByLabel('변형 이미지',{exact:true})).toBeEnabled();await page.getByLabel('변형 이미지',{exact:true}).setInputFiles({name:'modified.png',mimeType:'image/png',buffer:files.modified});await expect(page.getByLabel('그림 ID',{exact:true})).toBeEnabled();await page.getByLabel('그림 ID',{exact:true}).fill('studio-fixture');await page.getByLabel('제목',{exact:true}).fill('Studio 제작 테스트');
 for(let i=0;i<5;i++){
  await page.getByRole('button',{name:'영역 그리기',exact:true}).click();const svg=page.getByRole('img',{name:'원본 영역 편집',exact:true});await svg.scrollIntoViewIfNeeded();const b=(await svg.boundingBox())!,x=b.x+b.width*(18+i*40)/256,y=b.y+b.height*78/256,x1=b.x+b.width*(38+i*40)/256,y1=b.y+b.height*98/256;
  if(i===0&&page.viewportSize()!.width!==1280){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let j=1;j<=6;j++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(x1-x)*j/6,y:y+(y1-y)*j/6}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x1,y1,{steps:6});await page.mouse.up()}
  await expect(page.locator('.studio-region-list>button')).toHaveCount(i+1);
 }
 return files;
}
async function check(page:Page){await page.getByRole('button',{name:'픽셀 차이 검사',exact:true}).click();await expect(page.locator('.studio-pass>strong')).toHaveText('픽셀 검사 통과');await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeEnabled()}
async function exported(page:Page){const pending=page.waitForEvent('download');await page.getByRole('button',{name:'검수 초안 내보내기',exact:true}).click();const stream=(await (await pending).createReadStream())!,chunks:Buffer[]=[];for await(const c of stream)chunks.push(Buffer.from(c));return Buffer.concat(chunks)}

test('draw, inspect, export and import a private draft; edits invalidate QA',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await editor(page);await check(page);const bytes=await exported(page),data=JSON.parse(bytes.toString());expect(data.visibility).toBe('private');expect(data.draft.regions).toHaveLength(5);expect(data.qa.outsideChanged).toBe(0);expect(data.qa.semanticReview).toBe('pending');expect(data.images[0].sha256).toHaveLength(64);
 await page.getByRole('button',{name:'새 초안',exact:true}).click();await expect(page.locator('.studio-region-list>button')).toHaveCount(0);await page.getByLabel('검수 초안 불러오기',{exact:true}).setInputFiles({name:'test.pd3.json',mimeType:'application/json',buffer:bytes});await expect(page.getByLabel('그림 ID',{exact:true})).toHaveValue('studio-fixture');await expect(page.locator('.studio-region-list>button')).toHaveCount(5);await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeDisabled();await check(page);
 await page.getByRole('button',{name:/^정답 5/}).click();await page.getByLabel('영역 X',{exact:true}).fill('300');await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeDisabled();await expect(page.locator('.studio-issues')).toContainText('그림 밖');expect(errors).toEqual([]);
});

test('pixel QA rejects unregistered changes and hash-corrupt imports preserve work',async({page})=>{
 await editor(page);await check(page);const data=JSON.parse((await exported(page)).toString());data.images[0].sha256='0'.repeat(64);await page.getByLabel('검수 초안 불러오기',{exact:true}).setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await expect(page.locator('.studio-message')).toContainText('검증 값');await expect(page.getByLabel('그림 ID',{exact:true})).toHaveValue('studio-fixture');await expect(page.locator('.studio-region-list>button')).toHaveCount(5);
 const files=await fixtures(page,true);await page.getByLabel('변형 이미지',{exact:true}).setInputFiles({name:'outside.png',mimeType:'image/png',buffer:files.modified});await expect(page.getByRole('button',{name:'픽셀 차이 검사',exact:true})).toBeEnabled();await page.getByRole('button',{name:'픽셀 차이 검사',exact:true}).click();await expect(page.locator('.studio-fail')).toContainText('정답 밖에서 바뀐 픽셀 64개');await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeDisabled();
});

test('draft autosave restores images and geometry; delete requires confirmation',async({page})=>{
 await editor(page);await expect(page.getByText('자동 저장됨',{exact:true})).toBeVisible();await page.reload();await expect(page.getByLabel('그림 ID',{exact:true})).toHaveValue('studio-fixture');await expect(page.locator('.studio-region-list>button')).toHaveCount(5);await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeDisabled();await check(page);
 await page.getByRole('button',{name:'초안 삭제',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click();await expect(page.getByLabel('그림 ID',{exact:true})).toHaveValue('studio-fixture');
 await page.getByRole('button',{name:'초안 삭제',exact:true}).click();await page.getByRole('button',{name:'초안 삭제 확인',exact:true}).click();await expect(page.locator('.studio-region-list>button')).toHaveCount(0);await expect(page.locator('.studio-message')).toHaveText('초안을 삭제했어요.');await page.reload();await expect(page.getByRole('button',{name:'새 초안',exact:true})).toBeEnabled();await expect(page.getByLabel('저장된 초안',{exact:true}).locator('option')).toHaveCount(1);
});

test('Studio test play never changes real progress or rewards',async({page})=>{
 await page.goto('/');await expect(page.getByLabel('보유 코인 0',{exact:true})).toBeVisible();await editor(page);await check(page);await page.getByRole('button',{name:'플레이 테스트',exact:true}).click();const preview=page.getByRole('dialog',{name:'스테이지 테스트',exact:true});await expect(preview).toBeVisible();await expect(preview.getByRole('button',{name:'테스트 힌트',exact:true})).toBeEnabled();
 for(let i=0;i<5;i++){const b=(await preview.locator('canvas').nth(i%2).boundingBox())!;await page.mouse.click(b.x+b.width*(28+i*40)/256,b.y+b.height*88/256);await expect(preview.getByRole('progressbar',{name:'테스트 정답'})).toHaveAttribute('aria-valuenow',String(i+1))}
 await expect(preview.getByText('모든 테스트 정답을 찾았어요.',{exact:true})).toBeVisible();await preview.getByRole('button',{name:'편집으로 돌아가기',exact:true}).click();await page.getByRole('button',{name:'메인으로',exact:true}).click();await expect(page.getByLabel('보유 코인 0',{exact:true})).toBeVisible();await expect(page.getByLabel('누적 별 0 / 3',{exact:true})).toBeVisible();
});

test('review request binds the tested revision and resets after edit or import',async({page},testInfo)=>{
 await editor(page);await check(page);const request=page.getByRole('button',{name:'검수 요청 파일 만들기',exact:true});await expect(request).toBeDisabled();
 for(const [i,type] of ['add','remove','color','size','move'].entries()){await page.getByRole('button',{name:new RegExp(`^정답 ${i+1}`)}).click();await page.getByLabel('변경 유형',{exact:true}).selectOption(type)}
 await check(page);await page.getByLabel('그림과 변경 유형을 직접 확인했어요.',{exact:true}).check();await expect(request).toBeDisabled();
 async function play(all:boolean){await page.getByRole('button',{name:'플레이 테스트',exact:true}).click();const modal=page.getByRole('dialog',{name:'스테이지 테스트',exact:true});await expect(modal.getByRole('button',{name:'테스트 힌트',exact:true})).toBeEnabled();for(let i=0;i<(all?5:1);i++){const b=(await modal.locator('canvas').nth(i%2).boundingBox())!;await page.mouse.click(b.x+b.width*(28+i*40)/256,b.y+b.height*88/256);await expect(modal.getByRole('progressbar')).toHaveAttribute('aria-valuenow',String(i+1))}await modal.getByRole('button',{name:'편집으로 돌아가기',exact:true}).click()}
 await play(false);await expect(request).toBeDisabled();await play(true);await expect(request).toBeEnabled();
 const pending=page.waitForEvent('download');await request.click();const download=await pending;await download.saveAs(testInfo.outputPath('synthetic-review.json'));const stream=(await download.createReadStream())!,chunks:Buffer[]=[];for await(const part of stream)chunks.push(Buffer.from(part));const bytes=Buffer.concat(chunks),value=JSON.parse(bytes.toString());
 expect(value.reviewRequest.contentDigest).toBe(createHash('sha256').update(canonicalContent(value.draft,value.images)).digest('hex'));expect(value.reviewRequest.testPlayCleared).toBe(true);expect(value.reviewRequest.semanticReviewConfirmed).toBe(true);await expect(page.getByText(/검수 요청 파일 생성됨 · 승인 대기/)).toBeVisible();
 await page.getByLabel('제목',{exact:true}).fill('수정한 버전');await expect(request).toBeDisabled();await expect(page.getByText(/검수 요청 파일 생성됨 · 승인 대기/)).toHaveCount(0);
 await page.getByLabel('검수 초안 불러오기',{exact:true}).setInputFiles({name:'review.json',mimeType:'application/json',buffer:bytes});await expect(page.getByLabel('제목',{exact:true})).toHaveValue('Studio 제작 테스트');await check(page);await expect(request).toBeDisabled();await expect(page.getByText('플레이 테스트 미완료',{exact:true})).toBeVisible();await expect(page.getByLabel('그림과 변경 유형을 직접 확인했어요.',{exact:true})).not.toBeChecked();
});


test('coordinate creation is keyboard reachable and undo/redo does not consume text-field shortcuts',async({page})=>{
 await editor(page);await expect(page.getByText('자동 저장됨',{exact:true})).toBeVisible();await page.reload();
 const add=page.getByRole('button',{name:'좌표로 영역 추가',exact:true}),undo=page.getByRole('button',{name:'실행 취소',exact:true}),redo=page.getByRole('button',{name:'다시 실행',exact:true});
 await expect(add).toBeEnabled();await expect(undo).toBeDisabled();await add.focus();await page.keyboard.press('Enter');
 await expect(page.getByLabel('영역 X',{exact:true})).toBeFocused();await expect(page.locator('.studio-region-list>button')).toHaveCount(6);
 await expect(page.getByLabel('영역 X',{exact:true})).toHaveValue('64');await expect(page.getByLabel('영역 폭',{exact:true})).toHaveValue('32');
 await undo.focus();await page.keyboard.press('Control+z');await expect(page.locator('.studio-region-list>button')).toHaveCount(5);
 await page.keyboard.press('Control+Shift+z');await expect(page.locator('.studio-region-list>button')).toHaveCount(6);
 await page.getByLabel('제목',{exact:true}).focus();await page.keyboard.press('Control+z');await expect(page.locator('.studio-region-list>button')).toHaveCount(6);
 await undo.click();await expect(page.locator('.studio-region-list>button')).toHaveCount(5);await expect(redo).toBeEnabled();
 await page.evaluate(()=>{document.querySelector<HTMLButtonElement>('.studio-history button:nth-child(2)')!.click();document.querySelector<HTMLInputElement>('input[aria-label="제목"]')!.focus()});
 await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 await expect(page.getByLabel('제목',{exact:true})).toBeFocused();await page.keyboard.press('Control+z');await expect(page.locator('.studio-region-list>button')).toHaveCount(6);
 await undo.click();await expect(page.locator('.studio-region-list>button')).toHaveCount(5);
 await page.getByLabel('제목',{exact:true}).fill('새 편집');await expect(redo).toBeDisabled();
});

test('undo restores exact geometry and autosaves but never restores stale pixel or review approval',async({page})=>{
 await editor(page);await check(page);const before=await exported(page);const original=JSON.parse(before.toString());
 await page.getByRole('button',{name:/^정답 5/}).click();await page.getByLabel('영역 X',{exact:true}).fill('300');
 await expect(page.locator('.studio-issues')).toContainText('그림 밖');await page.getByRole('button',{name:'실행 취소',exact:true}).click();
 await expect(page.getByLabel('영역 X',{exact:true})).toHaveValue(String(original.draft.regions[4].box[0]));
 await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'검수 요청 파일 만들기',exact:true})).toBeDisabled();
 await check(page);const restored=JSON.parse((await exported(page)).toString());expect(restored.draft).toEqual(original.draft);expect(restored.images).toEqual(original.images);
 await expect(page.getByText('자동 저장됨',{exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'실행 취소',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'검수 초안 내보내기',exact:true})).toBeDisabled();await check(page);
});

test('fresh workspace and image replacement discard history without reviving another draft',async({page})=>{
 await editor(page);await page.getByLabel('제목',{exact:true}).fill('바꾸기 전 초안');const undo=page.getByRole('button',{name:'실행 취소',exact:true});await expect(undo).toBeEnabled();
 const files=await fixtures(page);await page.getByLabel('원본 이미지',{exact:true}).setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:files.original});
 await expect(undo).toBeDisabled();await expect(page.getByRole('button',{name:'다시 실행',exact:true})).toBeDisabled();await expect(page.getByLabel('제목',{exact:true})).toHaveValue('바꾸기 전 초안');
 await page.getByLabel('제목',{exact:true}).fill('다른 이름');await expect(undo).toBeEnabled();await page.getByRole('button',{name:'새 초안',exact:true}).click();
 await expect(undo).toBeDisabled();await expect(page.locator('.studio-region-list>button')).toHaveCount(0);await expect(page.getByRole('button',{name:'좌표로 영역 추가',exact:true})).toBeDisabled();
});
