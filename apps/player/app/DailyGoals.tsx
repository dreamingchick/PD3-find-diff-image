"use client";
import {useEffect,useState} from 'react';
import {loadDaily,claimGoal,subscribe} from './storage';
import type {Progress} from './storage';
import type {DailyView} from '../../../packages/game-engine/daily.mjs';
export default function DailyGoals({progress,hydrated,onChange}:{progress:Progress;hydrated:boolean;onChange:(p:Progress)=>void}){
 const [view,setView]=useState<DailyView|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  if(!hydrated)return;let active=true,version=0;
  const refresh=()=>{const request=++version;loadDaily().then(value=>{if(active&&request===version)setView(value)}).catch(()=>{if(active)setMessage('오늘의 목표를 불러오지 못했어요. 다시 열어 주세요.')})};
  refresh();const off=subscribe(refresh),visible=()=>{if(document.visibilityState==='visible')refresh()};window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',visible);const timer=setInterval(visible,30000);
  return()=>{active=false;off();window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',visible);clearInterval(timer)};
 },[hydrated,progress.revision]);
 async function claim(id:string,reward:string){if(busy)return;setBusy(true);try{const result=await claimGoal(id);onChange(result.progress);setView(result.value.view);setMessage(result.value.ok?`${reward} 보상을 받았어요.`:'목표 상태가 바뀌었어요. 갱신된 내용을 확인해 주세요.')}catch{setMessage('보상을 저장하지 못했어요. 다시 시도해 주세요.')}finally{setBusy(false)}}
 return <section className="daily-goals" aria-labelledby="daily-title"><div className="section-heading"><div><span className="eyebrow">A SMALL DISCOVERY TODAY</span><h2 id="daily-title">오늘의 작은 목표</h2></div><small>한국 시간 매일 오전 0시 새로 시작</small></div>{view&&hydrated?<><p className="daily-date">{view.daily.date} · {view.goals.filter(g=>g.claimed).length} / 3 보상 수령</p>{view.clockBackwards&&<p role="status">기기 날짜가 저장된 목표 날짜보다 이전이에요. 시간을 확인하면 보상을 받을 수 있어요.</p>}<div className="daily-grid">{view.goals.map(goal=><article key={goal.id} aria-label={goal.title} className={goal.claimed?'daily-card claimed':'daily-card'}><h3>{goal.title}</h3><p>{goal.description}</p><span>{goal.reward}</span><button disabled={busy||view.clockBackwards||!goal.ready||goal.claimed} onClick={()=>claim(goal.id,goal.reward)} aria-label={`${goal.title} · ${goal.claimed?'수령 완료':goal.ready?'보상 받기':'진행 중'}`}>{goal.claimed?'✓ 수령 완료':goal.ready?'보상 받기':'진행 중'}</button></article>)}</div></>:<p role="status">오늘의 목표를 확인하고 있어요.</p>}{message&&<p role="status" className="daily-message">{message}</p>}</section>;
}
