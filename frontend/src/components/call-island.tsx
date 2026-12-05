import React, { useState } from 'react';
import { IconMicrophone, IconMicrophoneOff, IconUserCircle } from './product-icons';
import { formatCallDuration } from '../lib/call-island';

/** Exact stop silhouette from the Figma reference. */
export function IslandStopIcon() {
 return <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M0 7C0 3.7002 0 2.0503 1.0248 1.0248C2.051 0 3.7002 0 7 0C10.2998 0 11.9497 0 12.9745 1.0248C14 2.051 14 3.7002 14 7C14 10.2998 14 11.9497 12.9745 12.9745C11.9504 14 10.2998 14 7 14C3.7002 14 2.0503 14 1.0248 12.9745C0 11.9504 0 10.2998 0 7Z" fill="#F61C1C"/></svg>;
}

/** Exact pause silhouette from the Figma reference. */
export function IslandPauseIcon() {
 return <svg width="11" height="14" viewBox="0 0 11 14" fill="none" aria-hidden="true"><path d="M1.65 0C0.739062 0 0 0.783854 0 1.75V12.25C0 13.2161 0.739062 14 1.65 14H2.75C3.66094 14 4.4 13.2161 4.4 12.25V1.75C4.4 0.783854 3.66094 0 2.75 0H1.65ZM8.25 0C7.33906 0 6.6 0.783854 6.6 1.75V12.25C6.6 13.2161 7.33906 14 8.25 14H9.35C10.2609 14 11 13.2161 11 12.25V1.75C11 0.783854 10.2609 0 9.35 0H8.25Z" fill="white"/></svg>;
}

/** Provided phone glyph, reused in the compact island. */
export function IslandPhoneIcon() {
 return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m16.556 12.906l-.455.453s-1.083 1.076-4.038-1.862s-1.872-4.014-1.872-4.014l.286-.286c.707-.702.774-1.83.157-2.654L9.374 2.86C8.61 1.84 7.135 1.705 6.26 2.575l-1.57 1.56c-.433.432-.723.99-.688 1.61c.09 1.587.808 5 4.812 8.982c4.247 4.222 8.232 4.39 9.861 4.238c.516-.048.964-.31 1.325-.67l1.42-1.412c.96-.953.69-2.588-.538-3.255l-1.91-1.039c-.806-.437-1.787-.309-2.417.317"/></svg>;
}

/** Resume queue glyph: a play triangle cannot be mistaken for another call attempt. */
export function IslandResumeIcon() {
 return <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 1.45C3 .64 3.9.16 4.56.59L12.4 6.12C12.99 6.53 12.99 7.47 12.4 7.88L4.56 13.41C3.9 13.84 3 13.36 3 12.55V1.45Z" fill="white"/></svg>;
}

/** User-supplied hang-up handset. Kept at its native 24px geometry and 1.5px stroke. */
export function IslandHangUpIcon() {
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <path d="M20.3438 15.0534C19.566 15.8312 16.5962 15.8312 15.8184 15.0534C15.182 14.417 15.5002 13.1796 14.687 12.7906C13.0253 12.1189 10.9747 12.1189 9.31298 12.7906C8.49981 13.1796 8.818 14.417 8.18161 15.0534C7.40379 15.8312 4.43394 15.8312 3.65613 15.0534C2.8076 14.2049 2.73689 12.1543 3.76219 11.1289C7.93412 6.95702 16.0658 6.95702 20.2378 11.1289C21.2631 12.1543 21.1924 14.2049 20.3438 15.0534Z" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"/>
 </svg>;
}

/**
 * Illustrative mark for the catalogue only, traced from the screenshot's basic
 * geometry. It is not presented as a real prospect's logo.
 */
export function IslandDemoMark() {
 return <svg width="110" height="110" viewBox="0 0 110 110" fill="none" aria-hidden="true"><path fill="currentColor" d="M78.5 18C77 34.4 71.9 47.3 61.6 58.4 51.6 69.4 38.8 75.8 16 78.8L28.7 92.3C47.1 88.7 63 79.7 74.8 66.9 86.1 54.7 91 40.4 91.5 30.2L78.5 18Z"/><path fill="currentColor" d="M67.2 81.2H91.1L104 94H54.5L67.2 81.2Z"/></svg>;
}

export type IslandVisual =
 | { kind:'brand'; background:string; logoSrc?:string; name?:string; demoMark?:boolean }
 | { kind:'profile'; background?:string; avatarSrc?:string; name?:string };

export interface CallIslandProps {
 contactName:string;
 elapsedSeconds:number;
 status:'dialing'|'connected';
 visual: IslandVisual;
 queuePaused:boolean;
 muted:boolean;
 onEndCall:()=>void;
 onToggleQueuePause:()=>void;
 onToggleMute:()=>void;
 compact?:boolean;
 onToggleCompact?:()=>void;
 className?:string;
}

function ContactVisual({visual}:{visual:IslandVisual}) {
 const [imageFailed,setImageFailed]=useState(false);
 // Remount the tile when identity changes to clear the image-failure fallback.
 const img = visual.kind==='brand' ? visual.logoSrc : visual.avatarSrc;
 const showImg = Boolean(img && !imageFailed);
 return <div className={`call-island-visual ${visual.kind==='profile'?'is-profile':'is-brand'}`} style={{background:visual.background||'#32001F'}}>
  {showImg ? <img src={img} alt="" onError={()=>setImageFailed(true)}/> :
   visual.kind==='brand' ? visual.demoMark ? <IslandDemoMark/> : <span className="call-island-monogram">{(visual.name||'A').slice(0,1).toUpperCase()}</span>
   : <IconUserCircle size={94} stroke={1.65} aria-hidden="true"/>}
 </div>;
}

/**
 * One persistent island DOM is used for both modes.  All geometry is animated
 * in CSS so the shell, company tile, and hang-up button move continuously,
 * instead of swapping two detached layouts on a React render.
 */
export function CallIsland({contactName,elapsedSeconds,status,visual,queuePaused,muted,onEndCall,onToggleQueuePause,onToggleMute,compact=false,onToggleCompact,className=''}:CallIslandProps) {
 const duration=formatCallDuration(elapsedSeconds);
 return <section className={`call-island ${compact?'is-compact':''} ${className}`} data-status={status} data-size={compact?'compact':'expanded'} role="group" aria-label={`Current call with ${contactName}`}>
  <span className="sr-only" role="status" aria-live="polite">{status==='connected'?'Connected':'Dialing'} {contactName}{queuePaused?', queue paused after this call':''}{muted?', simulated microphone muted':''}</span>
  <div className="call-island-main">
   <div className="call-island-time"><span className={`call-island-led ${status==='dialing'?'is-dialing':''}`} aria-hidden="true"/><time aria-label={`Elapsed ${duration}`}>{duration}</time></div>
   <div className="call-island-name" title={contactName}>{contactName}</div>
  </div>
  <div className="call-island-controls" role="group" aria-label="Call controls">
   <button className="call-island-control is-stop" type="button" title={status==='dialing'?'Cancel unconnected call':'End call and log outcome'} aria-label={status==='dialing'?'Cancel unconnected call':'End call and log outcome'} onClick={onEndCall}>
    <span className="call-island-stop-expanded"><IslandStopIcon/></span><span className="call-island-stop-compact"><IslandHangUpIcon/></span>
   </button>
   <div className="call-island-secondary-actions" aria-hidden={compact}>
    <button className={`call-island-control ${queuePaused?'is-active':''}`} type="button" tabIndex={compact?-1:0} aria-pressed={queuePaused} title={queuePaused?'Resume queue after this call':'Pause queue after this call'} aria-label={queuePaused?'Resume queue after this call':'Pause queue after this call'} onClick={onToggleQueuePause}>{queuePaused ? <IslandResumeIcon/> : <IslandPauseIcon/>}</button>
    <button className={`call-island-control ${muted?'is-active':''}`} type="button" tabIndex={compact?-1:0} aria-pressed={muted} title={muted?'Unmute simulated microphone':'Mute simulated microphone'} aria-label={muted?'Unmute simulated microphone':'Mute simulated microphone'} onClick={onToggleMute}>{muted?<IconMicrophoneOff size={20} stroke={2.2}/>:<IconMicrophone size={20} stroke={2.2}/>}</button>
    <button className="call-island-control is-hangup" type="button" title={status==='dialing'?'Cancel unconnected call':'Hang up and log outcome'} aria-label={status==='dialing'?'Cancel unconnected call':'Hang up and log outcome'} onClick={onEndCall}><IslandHangUpIcon/></button>
   </div>
  </div>
  {onToggleCompact ? <button type="button" className="call-island-visual-trigger" title={compact?'Expand call island':'Minimize call island'} aria-label={compact?'Expand call island':'Minimize call island'} aria-expanded={!compact} onClick={onToggleCompact}><ContactVisual key={`${contactName}-${visual.kind}`} visual={visual}/></button> : <div className="call-island-visual-trigger is-static"><ContactVisual key={`${contactName}-${visual.kind}`} visual={visual}/></div>}
 </section>;
}
