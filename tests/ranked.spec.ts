import {test,expect} from '@playwright/test';
import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
import {answers} from '../packages/game-engine/index.mjs';
// @ts-expect-error Server-only JS is executed by Playwright's Node test runner.
import {createRankedHandler} from '../supabase/functions/pd3-ranked/gateway.mjs';
import type {Page} from '@playwright/test';
const URL='https://abcdefghijklmnopqrst.supabase.co',KEY='sb_publishable_synthetic_fixture';let db:PGlite,dropInput=false;
async function snapshot(page:Page){return page.evaluate(async()=>{const db=await new Promise<IDBDatabase>(resolve=>{const r=indexedDB.open('pd3-progress');r.onsuccess=()=>resolve(r.result)});try{return await new Promise(resolve=>{const tx=db.transaction(['state','missions']),a=tx.objectStore('state').get('progress'),b=tx.objectStore('missions').get('daily');tx.oncomplete=()=>resolve({progress:a.result,daily:b.result})})}finally{db.close()}})}
test.beforeEach(async({page})=>{
 db=new PGlite();dropInput=false;await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to service_role;');await db.exec(await readFile('supabase/migrations/20261129092013_pd3_ranked_staging.sql','utf8'));
 await db.query("insert into public.pd3_rank_versions(version,title,images,answers,time_limit,approved,provenance) values($1,'합성 공식 도전',$2::jsonb,$3::jsonb,120,true,'synthetic-e2e-only')",['a'.repeat(64),JSON.stringify(['/samples/original.svg','/samples/modified.svg']),JSON.stringify(answers)]);await db.exec("insert into public.pd3_rank_days values((now() at time zone 'Asia/Seoul')::date,'"+'a'.repeat(64)+"',true);set role service_role;");
 const handle=createRankedHandler({publishableKeys:[KEY],call:async(op:string,token:string|null,data:unknown)=>(await db.query<{result:unknown}>('select public.pd3_rank_call($1,$2,$3::jsonb) as result',[op,token,JSON.stringify(data)])).rows[0].result});
 await page.route('**/ranked-config.json',r=>r.fulfill({json:{enabled:true,url:URL,publishableKey:KEY}}));
 await page.route(URL+'/functions/v1/pd3-ranked',async route=>{const req=route.request(),value=req.postDataJSON(),response=await handle(new Request(req.url(),{method:'POST',headers:await req.allHeaders(),body:req.postData()}));const body=await response.text();if(value.op==='input'&&dropInput){dropInput=false;await route.abort('failed');return}await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body})});
});
test.afterEach(async({page})=>{await page.goto('about:blank');await db?.close()});
async function lobby(page:Page){await page.goto('/');await expect(page.getByRole('button',{name:/^스테이지 1 ·/})).toBeEnabled();await page.getByRole('button',{name:'공식 도전',exact:true}).click();await expect(page.getByRole('button',{name:'공식 도전 시작',exact:true})).toBeEnabled()}
async function start(page:Page){await page.getByRole('button',{name:'공식 도전 시작',exact:true}).click();await expect(page.getByRole('button',{name:'공식 힌트 1',exact:true})).toBeEnabled();return page.getByRole('dialog',{name:'공식 도전 플레이'})}

test('server-confirmed wrong input marks only the selected picture',async({page})=>{
 await lobby(page);const dialog=await start(page),canvas=dialog.locator('canvas').nth(1),b=(await canvas.boundingBox())!;
 await page.mouse.click(b.x+b.width*.5,b.y+b.height*.5);
 await expect(canvas).toHaveAttribute('data-miss-visible','true');
 await expect(dialog.locator('canvas').first()).toHaveAttribute('data-miss-visible','false');
 await expect(page.getByText('공식 정답 0 / 5개 · 오답 1회',{exact:true})).toHaveCount(1);
});
test('real server-ranked completion registration season and erase never mutate local progress or rewards',async({page},info)=>{
 await lobby(page);const before=await snapshot(page),dialog=await start(page);for(const [i,a] of answers.entries()){const b=(await dialog.locator('canvas').first().boundingBox())!;await page.mouse.click(b.x+b.width*a.x,b.y+b.height*a.y);await expect(page.getByRole('progressbar',{name:'공식 정답'})).toHaveAttribute('aria-valuenow',String(i+1))}
 await expect(page.getByRole('region',{name:'공식 도전 결과'})).toBeFocused();await page.screenshot({path:info.outputPath('ranked-result.png')});await page.getByRole('button',{name:'랭킹으로 돌아가기',exact:true}).click();await expect(page.getByRole('heading',{name:'오늘의 공식 도전'})).toBeFocused();expect(await snapshot(page)).toEqual(before);
 await page.getByLabel('랭킹 닉네임',{exact:true}).fill('별 찾기');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'닉네임 등록',exact:true}).click();await expect(page.getByRole('list',{name:'일일 랭킹'}).getByText(/별 찾기/)).toBeVisible();await page.getByRole('button',{name:'시즌 랭킹',exact:true}).click();await expect(page.getByRole('list',{name:'시즌 랭킹'})).toContainText('1일');
 await page.getByRole('button',{name:'내 공식 기록 삭제',exact:true}).click();await page.getByRole('button',{name:'공식 기록 삭제 확인',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'이 익명 식별과 공식 기록을 삭제했어요.'})).toBeVisible();expect((await db.query<{n:number}>('select count(*)::integer as n from public.pd3_rank_profiles')).rows[0].n).toBe(0);expect(await snapshot(page)).toEqual(before);
});
test('lost committed input response retries the same event and cannot charge a wrong answer twice',async({page})=>{
 await lobby(page);const dialog=await start(page),canvas=dialog.locator('canvas').first(),b=(await canvas.boundingBox())!;dropInput=true;await page.mouse.click(b.x+b.width*.01,b.y+b.height*.99);await page.getByRole('button',{name:'같은 요청 다시 전송'}).click();await expect(page.getByText('공식 정답 0 / 5개 · 오답 1회',{exact:true})).toHaveCount(1);expect((await db.query<{n:number}>('select count(*)::integer as n from public.pd3_rank_events')).rows[0].n).toBe(1);
 await page.getByRole('button',{name:'공식 도전 목록으로',exact:true}).click();
});
test('official hint is server-limited and background expiry has no practice pause or continue',async({page})=>{
 await lobby(page);const before=await snapshot(page);await start(page);await page.getByRole('button',{name:'공식 힌트 1',exact:true}).click();await expect(page.getByRole('button',{name:'공식 힌트 0',exact:true})).toBeDisabled();await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'});document.dispatchEvent(new Event('visibilitychange'))});await db.exec("update public.pd3_rank_sessions set ready_at=now()-interval '121 seconds'");await expect(page.getByRole('region',{name:'공식 도전 결과'})).toContainText('공식 도전 시간이 끝났어요');await expect(page.getByRole('heading',{name:'잠시 쉬어 가요'})).toHaveCount(0);await page.getByRole('button',{name:'랭킹으로 돌아가기'}).click();expect(await snapshot(page)).toEqual(before);
});
test('unapproved content has explicit unavailable state with no identity or fake leaderboard',async({page})=>{
 await db.exec('reset role;update public.pd3_rank_versions set approved=false;set role service_role;');await page.goto('/');await page.getByRole('button',{name:'공식 도전',exact:true}).click();await expect(page.getByRole('heading',{name:'오늘의 공식 도전은 준비 중이에요'})).toBeVisible();await expect(page.getByRole('button',{name:'공식 도전 시작',exact:true})).toBeDisabled();expect(await page.evaluate(()=>localStorage.getItem('pd3-ranked-token-v1'))).toBeNull();await expect(page.getByText('아직 등록된 공식 기록이 없어요.',{exact:true})).toBeVisible();const notice=page.getByRole('list',{name:'공식 랭킹 이용 안내',exact:true});await expect(notice).toBeVisible();expect(await notice.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
});
