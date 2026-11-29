import type {Answer} from './index.mjs';
export type TutorialState={step:'find'|'zoom'|'hint'|'complete';found:number[];zoomed:boolean;hintUsed:boolean;feedback:string};
export type TutorialEvent={type:'hit';x:number;y:number;side?:number}|{type:'zoom';z:number}|{type:'next'|'hint'};
export const TUTORIAL_ANSWERS:Answer[];
export function newTutorial():TutorialState;
export function tutorialEvent(state:TutorialState,event:TutorialEvent):TutorialState;
