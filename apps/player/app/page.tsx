"use client";
import {useEffect,useRef,useState,useCallback} from "react";
import PuzzleCanvas from "./PuzzleCanvas";
import StageLobby from "./StageLobby";
import useAdaptiveLayout from "./useAdaptiveLayout";
import {unlocked,resumeSession} from "../../../packages/game-engine/progress.mjs";
import {judge,clampView} from "../../../packages/game-engine/index.mjs";
import {evaluate} from "../../../packages/game-engine/rewards.mjs";
import {stages} from "./stages";
import {empty,load,saveSession,commitClear,commitHint,replaceProgress,subscribe,commitContinue} from "./storage";
import type {Progress,Session} from "./storage";
import {BALANCE} from "../../../packages/game-engine/economy.mjs";
import type {Grant} from "../../../packages/game-engine/economy.mjs";

export default function Page(){
 useAdaptiveLayout();
 const [progress,setProgress]=useState<Progress>(empty),[hydrated,setHydrated]=useState(false),[storageError,setStorageError]=useState(false);
 const [screen,setScreen]=useState<"home"|"play">("home"),[stageId,setStageId]=useState(stages[0].id),[mode,setMode]=useState("normal"),[attempt,setAttempt]=useState(0);
 const stage=stages.find(s=>s.id===stageId)??stages[0],answers=stage.answers,key=stage.id+":"+mode;
 const [found,setFound]=useState<number[]>([]),[wrong,setWrong]=useState(0),[hint,setHint]=useState<number|null>(null),[used,setUsed]=useState(false),[message,setMessage]=useState(""),[elapsed,setElapsed]=useState(0);
 const [sessionToken,setSessionToken]=useState(""),[hintsUsed,setHintsUsed]=useState(0),[hintBusy,setHintBusy]=useState(false),[grant,setGrant]=useState<Grant|null>(null),[clearError,setClearError]=useState(false);
 const [continued,setContinued]=useState(false),[extraTime,setExtraTime]=useState(0),[continueBusy,setContinueBusy]=useState(false);
 const continuing=useRef(false);
 const currentAttempt=useRef(""),pendingHint=useRef(false);
 const acceptProgress=useCallback((p:Progress)=>setProgress(old=>p.revision>=old.revision?p:old),[]);
 const [view,setView]=useState({z:1,x:0,y:0}),[ready,setReady]=useState([false,false]),[error,setError]=useState(false),[menuOpen,setMenuOpen]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),hintTime=useRef(3000),hintStarted=useRef<number|null>(null),recorded=useRef(false),menuRef=useRef<HTMLDialogElement>(null);
 const [foreground,setForeground]=useState(true),[autoPaused,setAutoPaused]=useState(false);
 const foregroundRef=useRef(true);
 const remaining=Math.max(0,stage.limit+extraTime-elapsed-wrong*5),clear=found.length===answers.length,failed=!clear&&mode==="challenge"&&remaining===0,loaded=screen==="play"&&hydrated&&ready.every(Boolean);
 const result=evaluate({answers,found,wrong,hints:hintsUsed,mode,remaining,cleared:clear});
 useEffect(()=>{let active=true;const sync=()=>{load().then(p=>{if(active)acceptProgress(p)}).catch(()=>{if(active)setStorageError(true)})};
  load().then(p=>{if(active)acceptProgress(p)}).catch(()=>{if(active)setStorageError(true)}).finally(()=>{if(active)setHydrated(true)});
  const off=subscribe(sync),visible=()=>{if(document.visibilityState==="visible")sync()};window.addEventListener("focus",sync);document.addEventListener("visibilitychange",visible);
  return()=>{active=false;off();window.removeEventListener("focus",sync);document.removeEventListener("visibilitychange",visible)};
 },[acceptProgress]);
 useEffect(()=>{
  const pause=()=>{stopHintTimer();foregroundRef.current=false;setForeground(false);if(screen==="play"&&!clear&&!failed){setAutoPaused(true);setMenuOpen(true)}};
  const visible=()=>{if(document.visibilityState!=="visible")pause();else{foregroundRef.current=true;setForeground(true)}};
  const shown=()=>{foregroundRef.current=document.visibilityState==="visible";setForeground(foregroundRef.current)};
  visible();document.addEventListener("visibilitychange",visible);window.addEventListener("pagehide",pause);window.addEventListener("pageshow",shown);
  return()=>{document.removeEventListener("visibilitychange",visible);window.removeEventListener("pagehide",pause);window.removeEventListener("pageshow",shown)};
 },[screen,clear,failed]);
 useEffect(()=>{if(!loaded||clear||failed||menuOpen||!foreground)return;const t=setInterval(()=>{if(foregroundRef.current)setElapsed(v=>v+1)},1000);return()=>clearInterval(t)},[loaded,clear,failed,attempt,menuOpen,foreground]);
 useEffect(()=>{
  if(hint===null||!loaded||clear||failed||menuOpen||!foreground)return;
  hintStarted.current=performance.now();timer.current=setTimeout(()=>{hintStarted.current=null;timer.current=null;hintTime.current=0;setHint(null)},hintTime.current);
  return stopHintTimer;
 },[hint,loaded,clear,failed,menuOpen,foreground]);
 function stopHintTimer(){
  if(timer.current)clearTimeout(timer.current);timer.current=null;
  if(hintStarted.current!==null){hintTime.current=Math.max(0,hintTime.current-(performance.now()-hintStarted.current));hintStarted.current=null}
 }
 useEffect(()=>()=>stopHintTimer(),[]);
 useEffect(()=>{if(!hydrated||screen!=="play"||mode!=="normal"||clear||!sessionToken)return;
  saveSession(stageId,{found,wrong,used,hints:hintsUsed,elapsed,attemptId:sessionToken,contentVersion:stage.version}).then(acceptProgress).catch(()=>setStorageError(true));
 },[hydrated,screen,mode,stageId,found,wrong,used,hintsUsed,elapsed,clear,sessionToken,acceptProgress]);
 useEffect(()=>{if(hydrated&&screen==="play"&&clear&&!recorded.current)persistClear()},[hydrated,screen,clear,key,result.score,result.stars,elapsed,wrong,hintsUsed]);
 function persistClear(){
  const token=currentAttempt.current;recorded.current=true;setClearError(false);
  commitClear(stageId,mode,{score:result.score,stars:result.stars,elapsed,wrong,hints:hintsUsed}).then(saved=>{acceptProgress(saved.progress);if(currentAttempt.current===token){setGrant(saved.value);setStorageError(false)}}).catch(()=>{if(currentAttempt.current===token){recorded.current=false;setClearError(true);setStorageError(true)}});
 }
 useEffect(()=>{if(menuOpen)menuRef.current?.showModal();else menuRef.current?.close()},[menuOpen]);
 const previousScreen=useRef(screen);
 useEffect(()=>{
  if(screen==="play")document.querySelector<HTMLElement>(clear||failed?".result-card":".play-header h1")?.focus({preventScroll:true});
  else if(previousScreen.current==="play")document.getElementById(`stage-${stageId}`)?.focus();
  previousScreen.current=screen;
 },[screen,attempt,clear,failed,stageId]);
 function reset(id=stageId,m=mode,resume=false,data=progress){
  if(!unlocked(data.records,stages,id))return false;
  stopHintTimer();recorded.current=false;setContinued(false);setExtraTime(0);
  setAttempt(v=>v+1);setStageId(id);setMode(m);setReady([false,false]);setError(false);setView({z:1,x:0,y:0});
  const s=resume&&m==="normal"?resumeSession(data,stages.find(s=>s.id===id)!):undefined;
  const changed=resume&&m==="normal"&&data.sessions[id]&&!s;
  const token=s?.attemptId??crypto.randomUUID();currentAttempt.current=token;setSessionToken(token);setHintsUsed(s?.hints??0);setGrant(null);setClearError(false);
  setFound(s?.found??[]);setWrong(s?.wrong??0);setUsed(s?.used??false);setElapsed(s?.elapsed??0);setHint(null);setAutoPaused(false);setMessage(changed?"그림이 업데이트되어 새로 시작해요. 기존 기록과 보상은 유지됩니다.":"");setMenuOpen(false);return true;
 }
 async function continueGame(){
  if(!failed||continued||continuing.current)return;const token=currentAttempt.current;continuing.current=true;setContinueBusy(true);
  try{const result=await commitContinue(token);acceptProgress(result.progress);if(currentAttempt.current!==token)return;if(result.ok){setContinued(true);setExtraTime(BALANCE.continueSeconds);setMessage('30초를 더 이어서 찾아보세요.')}else setMessage('코인이 부족하거나 이미 이어하기를 사용했어요.')}
  catch{setMessage('이어하기를 저장하지 못했어요. 코인은 차감되지 않았어요.')}finally{continuing.current=false;setContinueBusy(false)}
 }
 function normalFromChallenge(){setMode('normal');setMessage('시간 제한 없이 이어서 찾아보세요.');setMenuOpen(false);window.history.replaceState({pd3Stage:stageId,pd3Mode:'normal'},'','#play')}
 function start(id:string,m:string,push=true){if(!hydrated||!reset(id,m,true))return;setScreen("play");if(push)window.history.pushState({pd3Stage:id,pd3Mode:m},"","#play");window.scrollTo({top:0})}
 function home(back=true){
  if(mode==="normal"&&!clear){const session:Session={found,wrong,used,elapsed,hints:hintsUsed,attemptId:sessionToken,contentVersion:stage.version};setProgress(p=>({...p,sessions:{...p.sessions,[stageId]:session}}));saveSession(stageId,session).then(acceptProgress).catch(()=>setStorageError(true))}
  stopHintTimer();setHint(null);setMenuOpen(false);setScreen("home");
  if(back&&window.history.state?.pd3Stage)window.history.back();window.scrollTo({top:0});
 }
 const navigation=useRef<(event:PopStateEvent)=>void>(()=>{});
 navigation.current=e=>{if(e.state?.pd3Stage)start(e.state.pd3Stage,e.state.pd3Mode,false);else if(screen==="play")home(false)};
 useEffect(()=>{if(window.location.hash==="#play")window.history.replaceState(null,"",window.location.pathname+window.location.search);const pop=(e:PopStateEvent)=>navigation.current(e);window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop)},[]);
 function hit(x:number,y:number,side:number){if(!loaded||clear||failed||menuOpen||!foregroundRef.current||pendingHint.current)return;const a=judge(x,y,found,answers,side);if(a.kind==="correct"&&a.id!==undefined){setFound(p=>p.includes(a.id!)?p:[...p,a.id!]);setMessage("정답!");if(hint===a.id)setHint(null)}else if(a.kind==="duplicate")setMessage("이미 발견한 정답");else if(a.kind==="wrong"){setWrong(p=>p+1);setMessage(mode==="challenge"?"오답 · 5초 차감":"오답");return "wrong" as const}}
 async function giveHint(){
  const available=answers.filter(a=>!found.includes(a.id));if(!loaded||clear||failed||menuOpen||!foregroundRef.current||hint!==null||pendingHint.current||!available.length||used&&progress.wallet.hints===0)return;
  const token=currentAttempt.current;pendingHint.current=true;setHintBusy(true);
  try{
   const saved=await commitHint(stageId,mode,{found,wrong,used,hints:hintsUsed,elapsed,attemptId:token,contentVersion:stage.version},used?"stock":"free");acceptProgress(saved.progress);
   if(currentAttempt.current!==token)return;
   if(!saved.value.ok){setMessage(saved.value.reason==="stale"?"진행이 바뀌었어요. 메인에서 이어서 찾아주세요.":"보유 힌트가 없어요.");return}
   const target=available[Math.floor(Math.random()*available.length)];setView(v=>{const z=Math.max(1,Math.min(v.z,.65/(Math.max(target.r,.035)*2)));return clampView({z,x:.5-target.x*z,y:.5-target.y*z})});
   hintTime.current=3000;setHint(target.id);setUsed(true);setHintsUsed(n=>n+1);
  }catch{if(currentAttempt.current===token)setMessage("힌트를 저장하지 못했어요. 다시 시도해 주세요.")}finally{pendingHint.current=false;setHintBusy(false)}
 }

 if(screen==="home")return <StageLobby progress={progress} hydrated={hydrated} storageError={storageError} mode={mode} onMode={setMode} onStart={start} onProgress={acceptProgress} onRestore={async p=>{const saved=await replaceProgress(p);setProgress(saved);reset(stages[0].id,"normal",true,saved);setStorageError(false)}}/>;
 const next=stages[stages.findIndex(s=>s.id===stage.id)+1];
 return <main className="play-screen" data-stage-version={stage.version??""}>
  <header className="play-header"><button className="icon-button" aria-label="메인으로 돌아가기" disabled={continueBusy} onClick={()=>home()}>‹</button><div><h1 tabIndex={-1}>{stage.title.replace(" (검수용)","")}</h1><p>{mode==="normal"?"일반":"도전"} · {mode==="challenge"?remaining:elapsed}초 · {result.score.toLocaleString()}점</p></div><button className="icon-button" disabled={continueBusy} aria-label="플레이 메뉴" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="play-menu" onClick={()=>setMenuOpen(true)}>☰</button></header>
  <p id="puzzle-help" className="sr-only">그림을 터치해 차이를 찾으세요. 방향키로 조준하고 Enter로 선택합니다. Shift와 방향키는 미세 이동입니다. 두 손가락 또는 휠로 확대하고, 끌어서 이동하세요. 확대 상태에서도 터치로 찾을 수 있습니다.</p>
  <section className="pair" aria-label="두 그림 비교">{[0,1].map(side=><div className="puzzle-frame" key={attempt+":"+side}><PuzzleCanvas feedbackResetKey={sessionToken} source={stage.images[side]} answers={answers} side={side} view={view} setView={setView} found={found} hint={menuOpen||!foreground?null:hint} onHit={hit} onReady={(i,ok)=>{setReady(p=>p.map((v,j)=>i===j?ok:v));if(!ok)setError(true)}}/></div>)}</section>
  {!loaded&&<div className="board-message" role={error?"alert":"status"}><p>{error?"그림을 불러오지 못했어요.":"그림을 불러오고 있어요."}</p>{error&&<button onClick={()=>reset(stageId,mode,true)}>이미지 다시 불러오기</button>}</div>}
  <p className="sr-only play-announcement" role="status" aria-atomic="true">찾은 정답 {found.length} / {answers.length}개 · 오답 {wrong}회</p>
  {storageError&&!clearError&&<p className="sr-only" role="alert">진행을 저장하지 못했어요. 기록 보존을 위해 메인에서 백업해 주세요.</p>}
  <footer className="play-footer">
   <p className="play-status" role="status">{clear?"모든 차이를 찾았어요!":failed?"시간이 끝났어요.":hint!==null?"밝은 원 안의 차이를 찾아보세요.":message||"두 그림의 다른 곳을 찾아보세요."}</p>

   <div className="play-actions"><div className="answer-progress" role="progressbar" aria-label="찾은 정답" aria-valuemin={0} aria-valuemax={answers.length} aria-valuenow={found.length}><div className="progress-dots" aria-hidden="true">{answers.map(a=><span key={a.id} className={found.includes(a.id)?"found":""}/>)}</div><strong>{found.length}/{answers.length}</strong></div><button className="tool-button hint-button" disabled={!loaded||hintBusy||hint!==null||used&&progress.wallet.hints===0||clear||failed} title={used?"보유 힌트 사용":"이번 플레이의 무료 힌트"} onClick={giveHint}><span aria-hidden="true">☀</span>힌트 {used?progress.wallet.hints:1}</button></div>
  </footer>
  {(clear||failed)&&<section className="result-card" tabIndex={-1} aria-label={clear?"클리어 결과":"도전 결과"}><span className="result-stars">{clear?"★".repeat(result.stars)+"☆".repeat(3-result.stars):"다시 도전해 볼까요?"}</span><h2>{clear?`${result.score.toLocaleString()}점`:"시간 초과"}</h2><p>{clear?`오답 ${wrong}회 · 힌트 ${hintsUsed}회`:`찾은 정답 ${found.length}/${answers.length}`}</p>{clear&&<p className="clear-reward" role="status">{clearError?"기록과 보상을 저장하지 못했어요.":grant?(grant.first?`첫 완성 보상 · +${grant.coins}코인 · +${grant.xp} EXP`:"이 그림의 최초 보상은 이미 받았어요."):"기록과 보상을 저장하고 있어요."}</p>}{clearError&&<button onClick={persistClear}>보상 저장 다시 시도</button>}{failed&&<p role="status">{continued?'이번 도전의 이어하기를 모두 사용했어요.':message||'이번 도전에서 한 번 이어할 수 있어요. 일반 전환은 무료예요.'}</p>}<div className="result-actions"><button disabled={continueBusy} onClick={()=>home()}>메인으로</button>{clear&&next&&<button disabled={!unlocked(progress.records,stages,next.id)} onClick={()=>{reset(next.id,mode);window.history.replaceState({pd3Stage:next.id,pd3Mode:mode},"","#play")}}>다음 그림</button>}{failed&&<><button disabled={continueBusy} onClick={()=>reset(stageId,mode)}>다시 시작</button>{!continued&&<button disabled={continueBusy||progress.wallet.coins<BALANCE.continueCost} onClick={continueGame}>30초 이어하기 · {BALANCE.continueCost}코인</button>}<button disabled={continueBusy} onClick={normalFromChallenge}>일반 모드로 이어서</button></>}</div></section>}
  <dialog id="play-menu" ref={menuRef} className="play-menu" onCancel={e=>{if(!foregroundRef.current)e.preventDefault()}} onClose={()=>{if(foregroundRef.current)setMenuOpen(false)}} aria-labelledby="play-menu-title"><h2 id="play-menu-title">잠시 쉬어 가요</h2><p>{autoPaused?"화면을 벗어나 자동으로 멈췄어요. 계속 찾기를 누르면 시간과 힌트가 다시 이어집니다.":"일반 진행은 메인으로 돌아가도 이어서 찾을 수 있어요."}</p><p>오답 {wrong}회 · 최고 {progress.records[key]?.best.score??0}점</p><div className="menu-buttons"><button disabled={!foreground} onClick={()=>{setAutoPaused(false);setMenuOpen(false)}}>계속 찾기</button><button onClick={()=>reset()}>다시 시작</button><button onClick={()=>home()}>메인으로 돌아가기</button></div><p className="keyboard-guide">키보드: 방향키로 조준 · Enter로 찾기<br/>Shift+방향키로 미세 이동<br/>핀치·휠로 확대 · 끌어서 이동<br/>키보드 + / −로 확대·축소 · 0으로 초기화</p></dialog>
 </main>;
}
