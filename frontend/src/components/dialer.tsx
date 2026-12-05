import React from 'react';
import { Button } from './ui';
import { dispositions } from '../data/demo';

/** The same compact queue status component is used in the live desk and design catalogue. */
export function SessionControls({active,paused,attempted,total,remaining,disabled,onStart,onPause,onStop}:{
 active:boolean;paused:boolean;attempted:number;total:number;remaining:number;disabled:boolean;
 onStart:()=>void;onPause:()=>void;onStop:()=>void;
}) {
 return <section className="dialer-session" aria-label="Dialing session">
  <div className="dialer-session-heading"><span className={`session-led ${active&&!paused?'on':''}`}/><span>{active?(paused?'Session paused':'Session active'):'Dialing session'}</span><strong>{attempted}/{total}</strong></div>
  <div className="session-progress-track" role="progressbar" aria-label="Session completed" aria-valuemin={0} aria-valuemax={total||1} aria-valuenow={attempted}><span style={{width:`${total?Math.min(100,attempted/total*100):0}%`}}/></div>
  <div className="session-buttons">{!active?<Button size="sm" tone="solid" onClick={onStart} disabled={disabled||total===0}>Start session</Button>:<><Button size="sm" onClick={onPause}>{paused?'Resume':'Pause'}</Button><Button size="sm" onClick={onStop}>End session</Button></>}<span>{remaining} left</span></div>
 </section>;
}

/** A disposition must reflect the connection state; selecting it never dials. */
export function DispositionPicker({answered,value,onChange}:{answered:boolean;value:string;onChange:(next:string)=>void}){
 const options=dispositions.filter(d=>answered?!['no-answer','voicemail'].includes(d.id):!['connected','preview','meeting','not-now','not-fit'].includes(d.id));
 return <div className="outcome-grid" role="group" aria-label="Call disposition">{options.map(d=><button type="button" key={d.id} onClick={()=>onChange(d.id)} aria-pressed={value===d.id} className={`outcome-chip ${value===d.id?'chosen':''}`}>{d.label}</button>)}</div>;
}
