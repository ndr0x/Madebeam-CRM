import {useState} from 'react';
import type {Contact} from '../data/demo';
import {Button,Field,Modal,Select,Textarea} from './ui';
import {SequenceChannelIcon} from './SequenceChannelIcon';
import {enrolledStep,CHANNEL_LABEL,type SequenceEnrollment,type SequenceTemplate} from '../lib/sequences';
import '../screens/sequences.css';

function dateLabel(day:string){if(!day)return '—';const d=new Date(`${day}T12:00:00`);return Number.isNaN(d.getTime())?day:d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}

export function ProspectOutreach({contact,templates,enrollments,onEnroll,onPatch,onAdvance,onDial}:
{contact:Contact;templates:SequenceTemplate[];enrollments:SequenceEnrollment[];onEnroll:(templateId:string,contactId:string)=>void;onPatch:(id:string,changes:Partial<SequenceEnrollment>)=>void;onAdvance:(id:string,action:'done'|'skipped',note:string)=>void;onDial:()=>void}){
 const [templateId,setTemplateId]=useState(templates[0]?.id||'');
 const [logging,setLogging]=useState(false);const [note,setNote]=useState('');
 const enrollment=enrollments.find(e=>e.status==='active'||e.status==='paused')||enrollments[0];
 const template=templates.find(t=>t.id===enrollment?.templateId);
 const step=enrollment?enrolledStep(enrollment,template):undefined;
 const active=enrollment?.status==='active';
 const unverified=step?.condition==='linkedin-connected'&&!enrollment?.linkedInConnected;
 const canStart=contact.status!=='Do not call'&&!!templates.find(t=>t.id===templateId&&t.steps.length>0)&&!enrollment;
 return <section className="mb-prospect-sequence" aria-label="Prospect outreach">
  <div className="mb-prospect-sequence-top"><div><h2>Outreach</h2><p>{template?.name||'Multichannel cadence'}</p></div>{enrollment&&<span className={`mb-prospect-sequence-state is-${enrollment.status}`}>{enrollment.status}</span>}</div>
  {!enrollment ? <div className="mb-prospect-sequence-empty"><strong>Not started</strong><p>The cadence starts on the first logged call, then advances as touches are recorded.</p>{contact.status==='Do not call'?<p>Outreach is disabled for this prospect.</p>:<div className="mb-prospect-sequence-start">{templates.length>1&&<Field label="Cadence"><Select value={templateId} onChange={setTemplateId} options={templates.filter(t=>t.steps.length).map(t=>({value:t.id,label:t.name}))}/></Field>}<Button size="sm" disabled={!canStart} onClick={()=>onEnroll(templateId,contact.id)}>Start manually</Button></div>}</div> : <>
   <div className="mb-prospect-sequence-summary"><span>{enrollment.stepIndex} / {template?.steps.length||0} steps logged</span><span>{enrollment.nextDue?`Next · ${dateLabel(enrollment.nextDue)}`:enrollment.exitReason||'No next step'}</span></div>
   <div className="mb-prospect-sequence-progress" aria-label="Sequence progress"><span style={{width:`${Math.round(100*enrollment.stepIndex/Math.max(1,template?.steps.length||1))}%`}}/></div>
   <div className="mb-prospect-sequence-actions">
    {active&&step?.channel==='call'&&<Button tone="solid" size="sm" onClick={onDial}>Open Call Desk</Button>}
    {active&&step?.channel!=='call'&&<Button tone="solid" size="sm" disabled={!!unverified} onClick={()=>{setNote('');setLogging(true)}}>Log touch</Button>}
    {active&&unverified&&<Button size="sm" onClick={()=>onPatch(enrollment.id,{linkedInConnected:true})}>Mark LinkedIn connected</Button>}
    {active&&step&&<Button size="sm" onClick={()=>onAdvance(enrollment.id,'skipped','Skipped manually')}>Skip step</Button>}
    {active&&<Button size="sm" onClick={()=>onPatch(enrollment.id,{status:'paused',exitReason:'Paused manually'})}>Pause</Button>}
    {enrollment.status==='paused'&&<Button size="sm" onClick={()=>onPatch(enrollment.id,{status:'active',exitReason:''})}>Resume</Button>}
    {['active','paused'].includes(enrollment.status)&&<Button size="sm" onClick={()=>onPatch(enrollment.id,{status:'exited',exitReason:'Exited manually',nextDue:''})}>End outreach</Button>}
   </div>
   <div className="mb-prospect-sequence-steps">{template?.steps.map((item,index)=>{const log=enrollment.history.find(h=>h.stepId===item.id);const isNow=active&&index===enrollment.stepIndex;return <div className={`mb-prospect-sequence-step ${index<enrollment.stepIndex?'is-past':''} ${isNow?'is-now':''}`} key={item.id}>
     <div className="mb-prospect-sequence-channel"><SequenceChannelIcon channel={item.channel} size={20}/></div>
     <div className="mb-prospect-sequence-step-body"><div className="mb-prospect-sequence-step-title"><strong>{item.title}</strong><span>{CHANNEL_LABEL[item.channel]}</span></div><small>{log ? `${log.action==='done'?'Logged':'Skipped'} · ${new Date(log.at).toLocaleDateString('en-US',{month:'short',day:'numeric'})}` : index===enrollment.stepIndex&&enrollment.nextDue?`Due ${dateLabel(enrollment.nextDue)}`:`Day ${item.day+1}`}</small>{log?.note&&<p>{log.note}</p>}{isNow&&<p>{item.detail}</p>}</div>
     <span className="mb-prospect-sequence-step-state">{log?.action==='done'?'Done':log?.action==='skipped'?'Skipped':isNow?'Current':''}</span>
    </div>})}</div>
   {enrollment.status!=='active'&&enrollment.exitReason&&<p className="mb-prospect-sequence-reason">{enrollment.exitReason}</p>}
  </>}
  <Modal open={logging} onClose={()=>setLogging(false)} title="Log outreach touch" icon={step?<SequenceChannelIcon channel={step.channel} size={19}/>:undefined} footer={<><Button onClick={()=>setLogging(false)}>Cancel</Button><Button tone="solid" onClick={()=>{if(!enrollment)return;onAdvance(enrollment.id,'done',note);setLogging(false)}}>Complete step</Button></>}><div className="mb-prospect-sequence-log"><strong>{step?.title}</strong><Field label="What happened?"><Textarea value={note} onChange={e=>setNote(e.target.value)} rows={4} placeholder="Add an outcome or context"/></Field><p>Only log an action that occurred. This does not send LinkedIn messages or emails.</p></div></Modal>
 </section>
}
