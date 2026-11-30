"use client";
import {useEffect,useRef,useState,useCallback} from 'react';
import PuzzleCanvas from './PuzzleCanvas';
import {clampView} from '../../../packages/game-engine/index.mjs';
import type {View} from '../../../packages/game-engine/index.mjs';
import {newTutorial,tutorialEvent,TUTORIAL_ANSWERS} from '../../../packages/game-engine/tutorial.mjs';
const preference='pd3-tutorial-completed-v1';
const lesson={find:{title:'다른 부분을 눌러 보세요',body:'두 그림의 지붕 색이 달라요. 어느 쪽이든 지붕을 눌러 보세요.'},zoom:{title:'가까이 보고 움직여 보세요',body:'두 손가락을 벌리거나 마우스 휠로 확대해 보세요. 확대 후에는 그림을 끌어 이동할 수 있어요. 키보드는 + / − / 0을 사용해요.'},hint:{title:'힌트로 한 번 더 찾아보세요',body:'연습 힌트를 누르면 다른 곳은 어두워지고 정답 주변이 밝아져요. 확대한 상태에서도 밝은 부분을 눌러 찾을 수 있어요.'},complete:{title:'이제 그림을 만나러 가 볼까요?',body:'정답 찾기·확대·힌트 연습을 마쳤어요. 실제 게임에서도 같은 방법으로 즐길 수 있어요.'}};
function Tutorial({onClose,onComplete}:{onClose:()=>void;onComplete:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[state,setState]=useState(newTutorial),[view,setView]=useState<View>({z:1,x:0,y:0}),[ready,setReady]=useState([false,false]),[failed,setFailed]=useState(false);
 const loaded=ready.every(Boolean)&&!failed,step=lesson[state.step];
 useEffect(()=>{dialog.current?.showModal();return()=>dialog.current?.close()},[]);
 const changeView=useCallback((value:View)=>{const next=clampView(value);setView(next);setState(s=>tutorialEvent(s,{type:'zoom',z:next.z}))},[]);
 function close(complete=false){dialog.current?.close();if(complete)onComplete();else onClose()}
 function hint(){if(!loaded)return;const a=TUTORIAL_ANSWERS[1],z=Math.max(1.5,view.z);setView(clampView({z,x:.5-a.x*z,y:.5-a.y*z}));setState(s=>tutorialEvent(s,{type:'hint'}))}
 const messages:Record<string,string>={'try-again':'천천히 다시 비교해 보세요. 연습에서는 오답 불이익이 없어요.','correct':'잘 찾았어요!','zoom':'확대해 보았어요. 다음 연습으로 넘어가 보세요.','hint':'밝은 원 안의 차이를 찾아보세요.','need-hint':'먼저 연습 힌트를 눌러 보세요.'};
 return <dialog ref={dialog} className="tutorial-dialog" aria-labelledby="tutorial-title" onCancel={e=>{e.preventDefault();close()}}><header><div><span className="eyebrow">A LITTLE PRACTICE</span><p>{state.step==='complete'?'연습 완료':`${state.step==='find'?1:state.step==='zoom'?2:3} / 3 단계`}</p></div><button onClick={()=>close()} aria-label="연습 닫기">닫기</button></header><h2 id="tutorial-title">{step.title}</h2><p className="tutorial-explanation" id="tutorial-help">{step.body}</p><p className="tutorial-note">연습은 기록·배지·오늘의 목표·보상에 반영되지 않아요.</p>{state.step!=='complete'&&<><div className="tutorial-pictures">{['original','modified'].map((side,index)=><figure key={side}><figcaption>{index?'다른 그림':'처음 그림'}</figcaption><PuzzleCanvas source={`/tutorial/${side}.svg`} answers={TUTORIAL_ANSWERS} side={index} view={view} setView={changeView} found={state.found} hint={state.step==='hint'&&state.hintUsed?2:null} onReady={(side,ok)=>{if(!ok)setFailed(true);setReady(previous=>previous.map((v,i)=>i===side?ok:v))}} onHit={(x,y,side)=>{if(loaded){const next=tutorialEvent(state,{type:'hit',x,y,side});setState(next);if(next!==state&&next.feedback==='try-again')return 'wrong' as const}}}/></figure>)}</div><p id="puzzle-help" className="tutorial-keyboard">키보드: Tab으로 그림 선택 · 방향키로 조준 · Enter로 찾기 · Shift+방향키로 미세 이동</p></>}{failed?<p role="alert">연습 그림을 불러오지 못했어요. 닫은 뒤 다시 열어 주세요.</p>:!loaded&&state.step!=='complete'?<p role="status">연습 그림을 불러오는 중이에요.</p>:null}{state.feedback&&<p role="status" className="tutorial-feedback">{messages[state.feedback]}</p>}<footer>{state.step==='find'&&<button onClick={()=>close()}>나중에 연습하기</button>}{state.step==='zoom'&&<button disabled={!loaded||!state.zoomed} onClick={()=>setState(s=>tutorialEvent(s,{type:'next'}))}>힌트 연습으로</button>}{state.step==='hint'&&<button disabled={!loaded} onClick={hint}>연습 힌트</button>}{state.step==='complete'&&<button onClick={()=>close(true)}>그림 찾으러 가기</button>}</footer></dialog>;
}
export default function TutorialEntry({hydrated,compact=false}:{hydrated:boolean;compact?:boolean}){
 const [open,setOpen]=useState(false),[completed,setCompleted]=useState(false);
 useEffect(()=>{try{setCompleted(localStorage.getItem(preference)==='yes')}catch{}},[]);
 function complete(){try{localStorage.setItem(preference,'yes')}catch{}setCompleted(true);setOpen(false)}
 return <><section className={compact?'tutorial-entry compact':'tutorial-entry'} aria-label="플레이 방법 연습"><div><h2>{completed?'작은 발견을 위한 연습':'처음이라면, 가볍게 연습해 보세요'}</h2><p>정답 찾기부터 확대와 힌트까지, 부담 없이 익혀요.</p></div><button disabled={!hydrated} onClick={()=>setOpen(true)}>{completed?'연습 다시 보기':'처음 플레이 연습'}</button></section>{open&&<Tutorial onClose={()=>setOpen(false)} onComplete={complete}/>}</>;
}
