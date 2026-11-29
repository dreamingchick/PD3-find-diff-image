"use client";
import {useEffect,useState} from 'react';
const key='pd3-reading-size-v1';
type Size=100|150|200;
function valid(value:string|null):Size{return value==='150'?150:value==='200'?200:100}
export default function useReadingSize(){
 const [size,setSize]=useState<Size>(100),[saved,setSaved]=useState(true);
 useEffect(()=>{
  const root=document.documentElement;
  const apply=(value:Size)=>{setSize(value);root.style.fontSize=value===100?'':`${value}%`};
  try{apply(valid(localStorage.getItem(key)))}catch{setSaved(false)}
  // Content-sized text also changes when a user stylesheet adjusts text spacing.
  const meter=document.createElement('span');meter.setAttribute('aria-hidden','true');meter.textContent='Reading size';meter.style.cssText='position:fixed;visibility:hidden;pointer-events:none;width:max-content;height:auto;font-size:1rem;line-height:normal;white-space:nowrap;left:0;top:0';document.body.append(meter);
  const measure=()=>{
   const font=parseFloat(getComputedStyle(root).fontSize),style=getComputedStyle(meter);
   const spaced=parseFloat(style.letterSpacing)>=font*.1||parseFloat(style.wordSpacing)>=font*.15||parseFloat(style.lineHeight)>=font*1.5;
   const compact=innerWidth<=600&&innerHeight<=320;
   root.dataset.largeText=String(font>=20||spaced||compact);
  };
  const observer=new ResizeObserver(measure);observer.observe(meter);measure();
  window.addEventListener('resize',measure);
  const sync=(event:StorageEvent)=>{if(event.key===key||event.key===null)apply(valid(event.newValue))};window.addEventListener('storage',sync);
  return()=>{observer.disconnect();meter.remove();window.removeEventListener('resize',measure);window.removeEventListener('storage',sync);root.style.removeProperty('font-size');delete root.dataset.largeText};
 },[]);
 function change(value:Size){setSize(value);document.documentElement.style.fontSize=value===100?'':`${value}%`;try{localStorage.setItem(key,String(value));setSaved(true)}catch{setSaved(false)}}
 return {size,change,saved};
}
