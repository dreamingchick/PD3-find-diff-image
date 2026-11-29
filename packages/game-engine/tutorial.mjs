// Public sample targets only; tutorial events never touch game progress/rewards.
import {answers,judge} from './index.mjs';
export const TUTORIAL_ANSWERS=answers.slice(0,2);
export const newTutorial=()=>({step:'find',found:[],zoomed:false,hintUsed:false,feedback:''});
export function tutorialEvent(state,event){
 if(event.type==='zoom'&&state.step==='zoom'&&Number.isFinite(event.z)&&event.z>=1.5&&event.z<=4)return {...state,zoomed:true,feedback:'zoom'};
 if(event.type==='next'&&state.step==='zoom'&&state.zoomed)return {...state,step:'hint',feedback:''};
 if(event.type==='hint'&&state.step==='hint')return {...state,hintUsed:true,feedback:'hint'};
 if(event.type!=='hit'||state.step==='complete'||state.step==='zoom')return state;
 const target=state.step==='find'?TUTORIAL_ANSWERS[0]:TUTORIAL_ANSWERS[1];
 if(state.step==='hint'&&!state.hintUsed)return {...state,feedback:'need-hint'};
 const result=judge(event.x,event.y,state.found,TUTORIAL_ANSWERS,event.side??0);
 if(result.kind!=='correct'||result.id!==target.id)return {...state,feedback:'try-again'};
 return {...state,found:[...state.found,target.id],step:state.step==='find'?'zoom':'complete',feedback:'correct'};
}
