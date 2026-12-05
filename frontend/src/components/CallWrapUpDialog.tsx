import React from 'react';
import { IconArrowRight, IconCalendar, IconPhone } from './product-icons';
import { Button, Field, Input, Modal, Pill, Switch, Textarea } from './ui';
import { DispositionPicker } from './dialer';
import { NEXT_CALL_INTERVALS, nextCallDueDate, type NextCallInterval } from '../lib/sales-workflow';
import type { Contact } from '../data/demo';

/** One post-call dialog for both connected and unanswered attempts. */
export function CallWrapUpDialog({
 open,onClose,contact,answered,disposition,onDispositionChange,qualification,onQualificationChange,note,onNoteChange,
 scheduleNextCall,onScheduleNextCallChange,nextCallDays,onNextCallDaysChange,
 nextCallTitle,onNextCallTitleChange,autoAdvance,onAutoAdvanceChange,onSave,busy
}:{
 open:boolean;onClose:()=>void;contact:Contact;answered:boolean;
 disposition:string;onDispositionChange:(id:string)=>void;
 qualification:''|'qualified'|'unqualified';onQualificationChange:(value:''|'qualified'|'unqualified')=>void;
 note:string;onNoteChange:(value:string)=>void;
 scheduleNextCall:boolean;onScheduleNextCallChange:(value:boolean)=>void;
 nextCallDays:NextCallInterval;onNextCallDaysChange:(value:NextCallInterval)=>void;
 nextCallTitle:string;onNextCallTitleChange:(value:string)=>void;
 autoAdvance:boolean;onAutoAdvanceChange:(value:boolean)=>void;
 onSave:()=>void;busy?:boolean;
}) {
 const callbackAllowed=disposition!=='dnc'&&disposition!=='not-fit';
 return <Modal open={open} onClose={onClose} title="Call wrap-up" icon={<IconPhone size={18}/>} size="md" footer={
  <div className="mb-wrap-modal-actions">
   <Switch checked={autoAdvance} onChange={onAutoAdvanceChange} label="Advance after logging"/>
   <Button tone="solid" disabled={busy||!disposition||(scheduleNextCall&&callbackAllowed&&!nextCallTitle.trim())} onClick={onSave}>Save &amp; continue <IconArrowRight size={16}/></Button>
  </div>
 }>
  <div className="mb-wrap-workspace mb-wrap-modal">
   <div className="mb-wrap-contact"><div className="mb-wrap-contact-name"><strong>{contact.name}</strong><span>{contact.company}</span></div><Pill tone="gray">Call ended</Pill></div>
   <div className="mb-wrap-section"><div className="mb-wrap-field-label">Outcome</div><DispositionPicker answered={answered} value={disposition} onChange={onDispositionChange}/></div>
   {answered&&!'gatekeeper dnc'.split(' ').includes(disposition)&&<div className="mb-wrap-section"><div className="mb-wrap-field-label">Prospect qualification <span className="mb-wrap-optional">Optional</span></div><div className="mb-wrap-qualification" role="group" aria-label="Prospect qualification"><button type="button" aria-pressed={qualification==='qualified'} className={`outcome-chip ${qualification==='qualified'?'chosen':''}`} onClick={()=>onQualificationChange(qualification==='qualified'?'':'qualified')}>Qualified</button><button type="button" aria-pressed={qualification==='unqualified'} className={`outcome-chip ${qualification==='unqualified'?'chosen':''}`} onClick={()=>onQualificationChange(qualification==='unqualified'?'':'unqualified')}>Unqualified</button></div><p className="mb-wrap-qualification-note">Separate from the call outcome. Does not create or close an opportunity.</p></div>}
   <Field label="Call notes"><Textarea rows={3} value={note} onChange={e=>onNoteChange(e.target.value)} placeholder="Notes from this conversation"/></Field>
   <div className="mb-wrap-followup">
    <div className="mb-wrap-followup-title"><div><IconCalendar size={18}/><strong>Next call</strong></div>{callbackAllowed?<Switch checked={scheduleNextCall} onChange={onScheduleNextCallChange} label={scheduleNextCall?'Schedule callback':'No callback'}/>:<span className="mb-wrap-no-callback">No callback</span>}</div>
    {scheduleNextCall&&callbackAllowed&&<div className="mb-wrap-followup-content">
     <fieldset className="mb-wrap-presets"><legend className="mb-wrap-field-label">Call again in</legend><div className="mb-wrap-presets-row">{NEXT_CALL_INTERVALS.map(days=><button key={days} type="button" className={`mb-wrap-preset ${nextCallDays===days?'selected':''}`} aria-pressed={nextCallDays===days} onClick={()=>onNextCallDaysChange(days)}>{days} {days===1?'day':'days'}</button>)}</div></fieldset>
     <Field label="Action"><Input value={nextCallTitle} onChange={e=>onNextCallTitleChange(e.target.value)} placeholder="Call back"/></Field>
     <p className="mb-wrap-next-date">Next call · <strong>{new Date(`${nextCallDueDate(nextCallDays)}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</strong></p>
    </div>}
   </div>
  </div>
 </Modal>;
}
