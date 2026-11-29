// Device-local practice goals. Clock/records never authorize ranked rewards.
export const DAILY_GOALS=Object.freeze([
 Object.freeze({id:'daily-clear',title:'오늘의 발견',description:'오늘 그림 1개 완성',field:'completed',coins:25,hints:0,reward:'25코인'}),
 Object.freeze({id:'daily-perfect',title:'반짝이는 하루',description:'오늘 그림 1개에서 별 3개 달성',field:'perfect',coins:0,hints:1,reward:'보유 힌트 1개'}),
 Object.freeze({id:'daily-challenge',title:'작은 용기',description:'오늘 도전 모드로 그림 1개 완성',field:'challenge',coins:25,hints:0,reward:'25코인'}),
]);
const stageId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function dailyDate(now=new Date()){
 const date=new Date(now.getTime()+9*60*60*1000).toISOString().slice(0,10);
 if(!validDate(date))throw Error('Invalid daily date');return date;
}
export function validateDaily(value){
 if(value===undefined)return undefined;
 if(!value||typeof value!=='object'||Array.isArray(value)||!validDate(value.date))throw Error('Invalid daily goals');
 for(const key of ['completed','perfect','challenge','claimed']){
  const list=value[key];if(!Array.isArray(list)||list.length>10000||new Set(list).size!==list.length||!list.every(key==='claimed'?id=>DAILY_GOALS.some(g=>g.id===id):stageId))throw Error('Invalid daily records');
 }
 if(!value.perfect.every(id=>value.completed.includes(id))||!value.challenge.every(id=>value.completed.includes(id))||value.claimed.some(id=>!value[DAILY_GOALS.find(g=>g.id===id).field].length))throw Error('Inconsistent daily goals');
 return {date:value.date,completed:[...value.completed],perfect:[...value.perfect],challenge:[...value.challenge],claimed:[...value.claimed]};
}
export function currentDaily(value,date){
 if(!validDate(date))throw Error('Invalid daily date');const old=validateDaily(value);
 return old&&date<=old.date?old:{date,completed:[],perfect:[],challenge:[],claimed:[]};
}
export function dailyClear(value,date,id,mode,stars){
 if(!stageId(id)||!['normal','challenge'].includes(mode)||!Number.isInteger(stars)||stars<1||stars>3)throw Error('Clear required for daily goals');
 const daily=currentDaily(value,date);if(daily.date!==date)return daily;
 return {...daily,completed:[...new Set([...daily.completed,id])],perfect:stars===3?[...new Set([...daily.perfect,id])]:daily.perfect,challenge:mode==='challenge'?[...new Set([...daily.challenge,id])]:daily.challenge};
}
export function dailyView(value,date){
 const daily=currentDaily(value,date);
 return {daily,clockBackwards:daily.date!==date,goals:DAILY_GOALS.map(g=>({...g,ready:daily[g.field].length>0,claimed:daily.claimed.includes(g.id)}))};
}
export function claimDaily(value,date,wallet,id){
 const daily=currentDaily(value,date),goal=DAILY_GOALS.find(g=>g.id===id);
 if(!goal)throw Error('Unknown daily goal');
 if(daily.date!==date||daily.claimed.includes(id)||!daily[goal.field].length)return {daily,wallet,ok:false};
 const coins=wallet.coins+goal.coins,hints=wallet.hints+goal.hints;if(!Number.isSafeInteger(coins)||coins<0||!Number.isSafeInteger(hints)||hints<0)throw Error('Daily wallet overflow');
 return {daily:{...daily,claimed:[...daily.claimed,id]},wallet:{...wallet,coins,hints},ok:true};
}
