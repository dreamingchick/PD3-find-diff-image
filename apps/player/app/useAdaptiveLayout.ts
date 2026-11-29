"use client";
import {useEffect} from 'react';
// Observe browser/user layout preferences without providing an app font setting.
export default function useAdaptiveLayout(){
 useEffect(()=>{
  const root=document.documentElement;
  try{localStorage.removeItem('pd3-reading-size-v1')}catch{/* An obsolete preference must never affect rendering. */}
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
  return()=>{observer.disconnect();meter.remove();window.removeEventListener('resize',measure);delete root.dataset.largeText};
 },[]);
}
