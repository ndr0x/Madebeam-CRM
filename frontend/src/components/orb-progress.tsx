import React, { useEffect, useRef, useState } from 'react';
import { IconCheck, IconAlertTriangle } from './product-icons';
import { orbFrameAt, ORB_REST_FRAME, ORB_LOOP_SECONDS, resolveOrbFrame } from '../lib/orb-motion';
import type { OrbFrame, OrbSpeed } from '../lib/orb-motion';
import './orb-progress.css';

export type OrbActionStatus = 'idle' | 'working' | 'success' | 'error';
export interface OrbCharacterProps {
 status?:OrbActionStatus;
 size?:number;
 speed?:OrbSpeed;
 eyeMotion?:number; // 0 = no gaze; 1 = full sketch amplitude
 className?:string;
}

const three=<T,>(values:T[])=>values as [T,T,T];

/** Vector animation; all positions are sourced from the original mark. */
export function OrbCharacter({status='working',size=56,speed='balanced',eyeMotion=.68,className=''}:OrbCharacterProps) {
 const [reducedMotion,setReducedMotion]=useState(false);
 const root=useRef<SVGSVGElement>(null);
 const core=useRef<SVGCircleElement>(null);
 const face=useRef<SVGGElement>(null);
 const left=useRef<SVGEllipseElement>(null);
 const right=useRef<SVGEllipseElement>(null);
 const dots=useRef<(SVGCircleElement|null)[]>([]);
 const orb=useRef<SVGGElement>(null);
 const frame=useRef<OrbFrame>(ORB_REST_FRAME);
 const elapsed=useRef(0);
 const previousSpeed=useRef<OrbSpeed>(speed);
 const previousStatus=useRef<OrbActionStatus>(status);

 useEffect(()=>{
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const onChange=()=>setReducedMotion(query.matches);
  onChange();query.addEventListener('change',onChange);
  return()=>query.removeEventListener('change',onChange);
 },[]);

 useEffect(()=>{
  if(previousSpeed.current!==speed){
   const oldDuration=ORB_LOOP_SECONDS[previousSpeed.current];
   elapsed.current=((elapsed.current%oldDuration)/oldDuration)*ORB_LOOP_SECONDS[speed];
   previousSpeed.current=speed;
  }
 },[speed]);
 useEffect(()=>{
  if(status==='working' && previousStatus.current!=='working')elapsed.current=0;
  previousStatus.current=status;
 },[status]);

 useEffect(()=>{
  const paint=(next:OrbFrame)=>{
   frame.current=next;
   if(!root.current)return;
   const fixed=(v:number)=>v.toFixed(3);
   core.current?.setAttribute('r',fixed(next.coreRadius));
   face.current?.setAttribute('opacity',fixed(next.eyes.opacity));
   left.current?.setAttribute('cx',fixed(next.eyes.leftX));
   right.current?.setAttribute('cx',fixed(next.eyes.rightX));
   left.current?.setAttribute('cy',fixed(next.eyes.y));
   right.current?.setAttribute('cy',fixed(next.eyes.y));
   left.current?.setAttribute('ry',fixed(next.eyes.ry));
   right.current?.setAttribute('ry',fixed(next.eyes.ry));
   orb.current?.setAttribute('transform',`translate(${fixed(next.offsetX)} ${fixed(next.offsetY)}) rotate(${fixed(next.rotation)})`);
   // The front dot always overlays the rear dots in a perspective orbit.
   const order=three(next.dots.map((d,i)=>({d,i}))).sort((a,b)=>a.d.depth-b.d.depth);
   order.forEach(({d,i})=>{
    const el=dots.current[i];if(!el)return;
    el.setAttribute('cx',fixed(d.x));el.setAttribute('cy',fixed(d.y));el.setAttribute('r',fixed(d.r));
    el.parentNode?.appendChild(el);
   });
  };
  let id=0;
  if(reducedMotion || status==='idle') {paint(ORB_REST_FRAME);return;}
  if(status==='success'||status==='error'){
   const from=frame.current;let started:number|undefined;
   const settle=(now:number)=>{
    if(started===undefined)started=now;
    const fraction=Math.min(1,(now-started)/450);
    paint(resolveOrbFrame(from,fraction));
    if(fraction<1)id=requestAnimationFrame(settle);
   };
   id=requestAnimationFrame(settle);
   return()=>cancelAnimationFrame(id);
  }
  // Reset the time only when a new action starts. Speed changes retime the
  // animation without a visible jump because elapsed time is accumulated.
  let last:number|undefined;
  const tick=(now:number)=>{
   if(last!==undefined && document.visibilityState==='visible') elapsed.current+=Math.min(.055,(now-last)/1000);
   last=now;
   paint(orbFrameAt(elapsed.current,speed,eyeMotion));
   id=requestAnimationFrame(tick);
  };
  if(status==='working')id=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(id);
 },[status,reducedMotion,speed,eyeMotion]);

 return <svg ref={root} className={`orb-character ${className}`} style={{width:size,height:size}} viewBox="-152 -152 304 304" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g ref={orb}>
   <circle ref={core} r="115" fill="black"/>
   <g fill="black">
    {[0,1,2].map(i=><circle key={i} ref={el=>{dots.current[i]=el}} r="0"/>) }
   </g>
   <g ref={face} fill="white">
    <ellipse ref={left} cx="0" cy="-12" rx="18.5" ry="25.5"/>
    <ellipse ref={right} cx="74" cy="-12" rx="18.5" ry="25.5"/>
   </g>
  </g>
 </svg>;
}

export interface OrbProgressActionProps extends OrbCharacterProps {
 title:string;
 description?:string;
 progress?:number|null; // undefined/null = indeterminate, never a made-up percent
 layout?:'horizontal'|'vertical';
 showStateIcon?:boolean;
}

/** Status-aware progress composition; no progress is inferred from elapsed time. */
export function OrbProgressAction({title,description,progress=null,status='working',layout='horizontal',size=54,speed='balanced',eyeMotion=.68,className='',showStateIcon=true}:OrbProgressActionProps) {
 const determinate=(status==='working'||(status==='success'&&progress===100))&&Number.isFinite(progress);
 const percentage=determinate?Math.max(0,Math.min(100,progress as number)):0;
 return <div className={`orb-action is-${layout} ${className}`} role="status" aria-live="polite" aria-busy={status==='working'}>
  <div className="orb-action-mark"><OrbCharacter status={status} size={size} speed={speed} eyeMotion={eyeMotion}/></div>
  <div className="orb-action-body">
   <div className="orb-action-heading"><strong>{title}</strong>{showStateIcon&&status==='success'&&<IconCheck size={18} stroke={2.2} color="#2A5FFF" aria-hidden="true"/>}{showStateIcon&&status==='error'&&<IconAlertTriangle size={18} color="#D82C35" stroke={2} aria-hidden="true"/>}</div>
   {description && <p>{description}</p>}
   {determinate&&<div className="orb-action-progress-row"><div className="orb-action-progress" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}><div style={{width:`${percentage}%`}}/></div><span>{Math.round(percentage)}%</span></div>}
  </div>
 </div>;
}

export interface OrbActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, OrbCharacterProps {
 children:React.ReactNode;
}
export function OrbActionButton({children,status='idle',size=30,speed='balanced',eyeMotion=.68,className='',disabled,...rest}:OrbActionButtonProps){
 return <button {...rest} type={rest.type||'button'} className={`orb-button ${className}`} disabled={disabled||status==='working'} aria-busy={status==='working'}>
  {status==='working'?<OrbCharacter status="working" size={size} speed={speed} eyeMotion={eyeMotion}/>:status==='success'?<IconCheck size={17} color="#2A5FFF"/>:status==='error'?<IconAlertTriangle size={17} color="#D82C35"/>:null}
  <span>{children}</span>
 </button>;
}
