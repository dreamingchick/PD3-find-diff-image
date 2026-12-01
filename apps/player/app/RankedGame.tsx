"use client";
import {useEffect,useRef,useState,useCallback} from 'react';
import PuzzleCanvas from './PuzzleCanvas';
import {clampView} from '../../../packages/game-engine/index.mjs';
import type {Answer,View} from '../../../packages/game-engine/index.mjs';
import type {RankClient} from '../../../packages/ranked-server/client.mjs';
export type DailyChallenge={available:boolean;day:string;version:string;title:string;images:[string,string];limit:number;count:number};
type Session={id:string;status:'pending'|'active'|'complete'|'failed'|'abandoned';found:Answer[];wrong:number;hints:number;elapsed:number;score:number;remaining:number;limit:number;serverNow:string};
export default function RankedGame({client,daily,onClose}:{client:RankClient;daily:DailyChallenge;onClose:()=>void}){
 const [session,setSession]=useState<Session|null>(null),[ready,setReady]=useState([false,false]),[imageError,setImageError]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[retry,setRetry]=useState(false),[hint,setHint]=useState<Answer|null>(null),[view,setView]=useState<View>({z:1,x:0,y:0}),[tick,setTick]=useState(0);
 const creation=useRef<Promise<Session>|null>(null),readySent=useRef(false),pending=useRef<{op:string;data:Record<string,unknown>}|null>(null),locked=useRef(false),live=useRef(true),synced=useRef(0),lastStamp=useRef(0),hintTimer=useRef<ReturnType<typeof setTimeout>|null>(null),title=useRef<HTMLHeadingElement>(null),result=useRef<HTMLElement>(null);
 const accept=useCallback((next:Session)=>{if(!live.current)return;const stamp=Date.parse(next.serverNow);if(stamp<lastStamp.current)return;lastStamp.current=stamp;synced.current=performance.now();setSession(old=>old&&(next.found.length<old.found.length||next.wrong<old.wrong||next.hints<old.hints)?old:next)},[]);
 useEffect(()=>{live.current=true;title.current?.focus();if(!creation.current)creation.current=client.call('create');creation.current.then(accept).catch(e=>{if(live.current)setMessage(e.message)});return()=>{live.current=false;if(hintTimer.current)clearTimeout(hintTimer.current)}},[client,accept]);
 const act=useCallback(async(op:string,data:Record<string,unknown>)=>{
  if(locked.current)return;locked.current=true;setBusy(true);pending.current={op,data};setRetry(false);
  try{const value=await client.call(op,data);if(!live.current)return;if(value.session)accept(value.session);pending.current=null;
   if(value.hint){const target=value.hint as Answer;setHint(target);setView(v=>clampView({z:v.z,x:.5-target.x*v.z,y:.5-target.y*v.z}));if(hintTimer.current)clearTimeout(hintTimer.current);hintTimer.current=setTimeout(()=>setHint(null),3000)}
   setMessage(value.kind==='correct'?'정답!':value.kind==='wrong'?'오답 · 5초 차감':value.kind==='duplicate'?'이미 발견한 정답':'');
   if(op==='input'&&value.kind==='wrong')return 'wrong' as const;
  }catch(e){if(live.current){setMessage(e instanceof Error?e.message:'연결을 확인해 주세요.');setRetry(true)}}finally{locked.current=false;if(live.current)setBusy(false)}
 },[client,accept]);
 useEffect(()=>{if(session?.status==='pending'&&ready.every(Boolean)&&!imageError&&!readySent.current){readySent.current=true;void act('ready',{sessionId:session.id})}},[session,ready,imageError,act]);
 useEffect(()=>{const timer=setInterval(()=>setTick(v=>v+1),500);return()=>clearInterval(timer)},[]);
 useEffect(()=>{if(session?.status!=='active')return;const timer=setInterval(()=>{if(locked.current||pending.current)return;client.call('state',{sessionId:session.id}).then(v=>accept(v.session)).catch(()=>{})},2000);return()=>clearInterval(timer)},[session?.id,session?.status,client,accept]);
 useEffect(()=>{if(session?.status==='complete'||session?.status==='failed')result.current?.focus({preventScroll:false})},[session?.status]);
 const onReady=useCallback((side:number,ok:boolean)=>{setReady(old=>old.map((v,i)=>i===side?ok:v));if(!ok)setImageError(true)},[]);
 const elapsed=session?.status==='active'?session.elapsed+Math.max(0,Math.floor((performance.now()-synced.current)/1000)):session?.elapsed??0;
 const remaining=Math.max(0,daily.limit-elapsed-(session?.wrong??0)*5),active=session?.status==='active'&&!busy&&!retry&&remaining>0;
 const found=session?.found??[],known=hint&&!found.some(a=>a.id===hint.id)?[...found,hint]:found;
 void tick;
 return <main className="play-screen ranked-game"><header className="play-header"><button className="icon-button" aria-label="공식 도전 목록으로" onClick={onClose}>‹</button><div><h1 ref={title} tabIndex={-1}>{daily.title}</h1><p>공식 도전 · {remaining}초 · 서버 검증</p></div><span className="ranked-label">공식</span></header><p id="puzzle-help" className="sr-only">공식 도전입니다. 방향키와 Enter로 선택하고 +와 −로 확대합니다. 시간은 다른 화면에서도 계속 흐르며 이어하기는 없습니다.</p><section className="pair" aria-label="공식 도전 두 그림">{daily.images.map((source,side)=><div className="puzzle-frame" key={side}><PuzzleCanvas feedbackResetKey={session?.id} source={source} side={side} answers={known} found={found.map(a=>a.id)} hint={hint?.id??null} view={view} setView={setView} onReady={onReady} onHit={(x,y,side)=>{if(active&&session)return act('input',{sessionId:session.id,eventId:crypto.randomUUID(),side,x,y})}}/></div>)}</section>
 <footer className="play-footer"><p className="play-status" role="status">{imageError?'그림을 불러오지 못했어요. 목록으로 돌아가 다시 시도해 주세요.':message||(!session?'서버 도전을 준비하고 있어요.':session.status==='pending'?'그림을 준비하고 있어요.':'시간은 화면을 벗어나도 계속 흘러요.')}</p><p className="sr-only" role="status" aria-atomic="true">공식 정답 {found.length} / {daily.count}개 · 오답 {session?.wrong??0}회</p><div className="play-actions"><div className="answer-progress" role="progressbar" aria-label="공식 정답" aria-valuemin={0} aria-valuemax={daily.count} aria-valuenow={found.length}><strong>{found.length}/{daily.count}</strong></div><button className="tool-button hint-button" disabled={!active||!!hint||!!session?.hints} onClick={()=>{if(session)void act('hint',{sessionId:session.id,eventId:crypto.randomUUID()})}}>공식 힌트 {session?.hints?0:1}</button></div>{retry&&<button className="ranked-retry" aria-label="같은 요청 다시 전송" disabled={busy} onClick={()=>{const p=pending.current;if(p)void act(p.op,p.data)}}>재전송</button>}</footer>
 {(session?.status==='complete'||session?.status==='failed')&&<section className="result-card" ref={result} tabIndex={-1} aria-label="공식 도전 결과"><h2>{session.status==='complete'?`서버 확정 ${session.score.toLocaleString()}점`:'공식 도전 시간이 끝났어요'}</h2><p>오답 {session.wrong}회 · 힌트 {session.hints}회 · {session.elapsed}초</p><p>로컬 코인·힌트·별·일일 보상에는 반영되지 않아요.</p><div className="result-actions"><button onClick={onClose}>랭킹으로 돌아가기</button></div></section>}</main>;
}
