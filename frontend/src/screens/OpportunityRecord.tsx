import React, { useEffect, useState } from 'react';
import { IconArrowRight, IconBriefcase, IconCalendar, IconCheck, IconChevronLeft, IconChevronRight, IconClock, IconPencil, IconPlus, IconUserCircle, IconWallet } from '../components/product-icons';
import { Button, DatePicker, Field, Input, Modal, Select } from '../components/ui';
import { AccountLogo } from '../components/crm';
import { stages, type Activity, type Contact, type Opportunity, type Task } from '../data/demo';
import { canonicalOpportunityStage } from '../lib/opportunity-views';
import {MeddicPanel} from '../components/MeddicPanel';
import {confirmedMeddic} from '../lib/meddic';
import './opportunity-record.css';
import { useRecordSubmission } from '../lib/record-submission';

type Props={opportunity:Opportunity|undefined;contacts:Contact[];activities:Activity[];tasks:Task[];onBack:()=>void;onOpenAccount:(name:string)=>void;onUpdate:(id:string,changes:Partial<Opportunity>,activityLabel?:string)=>void;onAddTask:(task:Task)=>void;onUpdateHosted?:(id:string,changes:Partial<Opportunity>,taskTitle?:string)=>Promise<void>;hosted?:boolean;readOnly?:boolean;notify:(message:string)=>void};
type Tab='overview'|'activity'|'fields'|'meetings'|'qualification';
const trackStages=stages.filter(stage=>stage!=='Lost');
const money=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const date=(iso:string,year=false)=>{if(!iso)return '—';const parsed=new Date(`${iso.slice(0,10)}T12:00:00`);return Number.isNaN(parsed.getTime())?'—':parsed.toLocaleDateString('en-US',{month:'short',day:'numeric',...(year?{year:'numeric'}:{})})};
const daysInStage=(iso?:string)=>{if(!iso)return 0;const days=Math.floor((Date.now()-new Date(iso).getTime())/86400000);return Number.isFinite(days)?Math.max(0,days):0};
const newId=()=>`mb-${Math.random().toString(36).slice(2,11)}`;

export function OpportunityRecord({opportunity:o,contacts,activities,tasks,onBack,onOpenAccount,onUpdate,onAddTask,onUpdateHosted,hosted,readOnly,notify}:Props){
 const {submit}=useRecordSubmission(notify);
 const [tab,setTab]=useState<Tab>('overview');
 const [edit,setEdit]=useState(false);
 const [lost,setLost]=useState(false);
 const [taskKind,setTaskKind]=useState<'task'|'meeting'|null>(null);
 const [taskTitle,setTaskTitle]=useState('');const [taskDate,setTaskDate]=useState('');
 const [draft,setDraft]=useState({name:'',revenueType:'Pilot' as 'Pilot'|'Retainer',amount:'',stage:'Qualified',closeDate:'',nextAction:'',nextActionDate:'',owner:'You',blocker:''});
 useEffect(()=>{setTab('overview');setEdit(false);setLost(false);setTaskKind(null)},[o?.id]);
 const contact=contacts.find(c=>c.id===o?.contactId);
 if(!o)return <div className="opportunity-record-missing"><h2>Opportunity not found</h2><p>This deal may have been removed.</p><Button onClick={onBack}>Back to Opportunities</Button></div>;
 const stage=canonicalOpportunityStage(o.stage);
 const stageIndex=trackStages.indexOf(stage);
 const requirements=o.qualifiedRequirements||{decisionMaker:false,nextStep:false,evidence:false};
 const reqs:[keyof typeof requirements,string][]= [['decisionMaker','Decision-maker identified'],['nextStep','Next step recorded'],['evidence','Evidence captured']];
 const completed=reqs.filter(([key])=>requirements[key]).length;
 const accountActivities=activities.filter(a=>a.contactId===o.contactId && (a.type==='opportunity'||a.type==='task'||a.type==='note'));
 const stageHistory=(o.stageHistory||[]).map((event,index)=>({id:`stage-${index}`,title:event.label,at:event.time,details:event.stage}));
 const timeline=[...stageHistory,...accountActivities.map(a=>({id:a.id,title:a.title,at:a.time,details:a.detail}))].sort((a,b)=>b.at.localeCompare(a.at));
 const editable=()=>{if(readOnly)notify('This workspace is read-only.');return !readOnly};
 const editDeal=(changes:Partial<Opportunity>,label:string|undefined,done:()=>void,taskTitle?:string)=>{
  if(!editable())return;
  submit(()=>onUpdateHosted?onUpdateHosted(o.id,changes,taskTitle):onUpdate(o.id,changes,label),done);
 };
 const startEdit=()=>{if(!editable())return;setDraft({name:o.name,revenueType:o.revenueType,amount:String(o.amount),stage,closeDate:o.closeDate,nextAction:o.nextAction,nextActionDate:o.nextActionDate,owner:o.owner||'You',blocker:o.blocker||''});setEdit(true)};
 const saveEdit=()=>{
  const amount=Number(draft.amount);
  if(!draft.name.trim()||!Number.isFinite(amount)||amount<=0){notify('Enter an opportunity name and a positive amount');return}
  if(draft.closeDate&&Number.isNaN(new Date(`${draft.closeDate}T12:00:00`).getTime())){notify('Choose a valid close date');return}
  editDeal({name:draft.name.trim(),revenueType:draft.revenueType,amount,stage:draft.stage,closeDate:draft.closeDate,nextAction:draft.nextAction.trim(),nextActionDate:draft.nextActionDate,owner:draft.owner.trim()||'You',blocker:draft.blocker.trim()},'Opportunity details updated',()=>{setEdit(false);notify('Opportunity updated')});
 };
 const advance=(next:string)=>{if(next===stage)return;editDeal({stage:next},`Stage changed: ${stage} → ${next}`,()=>{setLost(false);notify(`Moved to ${next==='Won'?'Closed won':next}`)})};
 const openTask=(kind:'task'|'meeting')=>{if(!editable())return;setTaskKind(kind);setTaskTitle(o.nextAction||'');setTaskDate(o.nextActionDate||'')};
 const saveTask=()=>{
  if(!taskTitle.trim()||!taskDate){notify('Enter an action and choose a date');return}
  const title=taskKind==='meeting'?`Meeting: ${taskTitle.trim()}`:taskTitle.trim();
  if(!hosted)onAddTask({id:newId(),contactId:o.contactId,title,due:taskDate,done:false});
  editDeal({nextAction:taskTitle.trim(),nextActionDate:taskDate},undefined,()=>{notify(taskKind==='meeting'?'Meeting follow-up added (no invite sent)':'Next step added');setTaskKind(null)},title);
 };
 const reqToggle=(key:keyof typeof requirements)=>editDeal({qualifiedRequirements:{...requirements,[key]:!requirements[key]}},undefined,()=>{});
 const saveMeddic=(meddic:Opportunity['meddic'])=>{
  if(!editable())throw Error('This workspace is read-only.');
  if(onUpdateHosted)return onUpdateHosted(o.id,{meddic});
  onUpdate(o.id,{meddic},'Qualification evidence updated');
 };
 const accountRows:[string,React.ReactNode][]=[['Account',contact?<button className="opportunity-record-link" type="button" onClick={()=>onOpenAccount(o.companyId||contact.company)}>{contact.company}<IconArrowRight size={13}/></button>:'—'],['Deal type',<span className="opp-record-stage-chip" data-stage={o.revenueType}>{o.revenueType}</span>],['Revenue',money(o.amount)],['Stage',<span className="opp-record-stage-chip" data-stage={stage}>{stage==='Won'?'Closed won':stage}</span>],['Owner',o.owner||'You'],['Next action',o.nextAction||'—'],['Next action date',date(o.nextActionDate)],['Blocker',o.blocker||'None recorded']];
 const ActivityItems=()=>timeline.length?<div className="opp-record-timeline">{timeline.map(item=><div className="opp-record-event" key={item.id}><span className="opp-record-event-icon"><IconClock size={16}/></span><div><strong>{item.title}</strong><small>{item.at?date(item.at,true):'—'}</small></div></div>)}</div>:<div className="opp-record-empty">No activity recorded</div>;
 return <div className="opp-record-page">
  <nav className="opp-record-breadcrumb" aria-label="Opportunity breadcrumbs"><button type="button" onClick={onBack}><IconChevronLeft size={16}/> Opportunities</button><IconChevronRight size={14}/><span>{o.name}</span></nav>
  <div className="opp-record-header"><span className="opp-record-header-icon"><IconBriefcase size={20}/></span><div className="opp-record-title"><h1>{o.name}</h1><p>{money(o.amount)} · Owned by {o.owner||'You'}</p></div><span className="opp-record-stage-chip" data-stage={stage}>{stage==='Won'?'Closed won':stage}</span><Button className="opp-record-edit-btn" icon={<IconPencil size={16}/>} tone="solid" onClick={startEdit}>Edit opportunity</Button></div>
  <div className="opp-record-tabs" role="tablist" aria-label="Opportunity sections">{(['overview','activity','qualification','fields','meetings'] as Tab[]).map(t=><button type="button" role="tab" aria-selected={tab===t} className={tab===t?'active':''} key={t} onClick={()=>setTab(t)}>{t[0].toUpperCase()+t.slice(1)}</button>)}</div>
  <div className="opp-record-content">
   {tab==='overview'&&<>
    <section className="opp-record-kpis" aria-label="Opportunity overview"><div><small>Amount</small><strong>{money(o.amount)}</strong></div><div><small>Close target</small><strong>{date(o.closeDate)}</strong></div><div><small>Days in stage</small><strong>{daysInStage(o.stageChangedAt)}d</strong></div><div><small>Next step date</small><strong>{date(o.nextActionDate)}</strong></div></section>
    <section className="opp-record-block"><div className="opp-record-heading"><h2>Stage tracker</h2><span>Select a stage to advance the opportunity</span></div><div className="opp-record-tracker"><div className="opp-record-stages">{trackStages.map((s,i)=><button type="button" key={s} className={`opp-record-stage ${i===stageIndex?'current':''} ${stage==='Won'||i<stageIndex?'complete':''}`} onClick={()=>advance(s)} aria-label={`Move to ${s==='Won'?'Closed won':s}`} aria-current={i===stageIndex?'step':undefined}><span className="opp-record-stage-circle">{stage==='Won'||i<stageIndex?<IconCheck size={12}/>:null}</span><strong>{s==='Won'?'Closed won':s}</strong><small>{i===stageIndex?'Current':stageIndex>=0&&i<stageIndex?'Completed':'Not started'}</small></button>)}</div><div className="opp-record-tracker-footer"><div><span className="opp-record-stage-chip" data-stage={stage}>Current stage: {stage==='Won'?'Closed won':stage}</span><span className="opp-record-stage-age">{daysInStage(o.stageChangedAt)}d</span></div><Button size="sm" icon={<IconPencil size={14}/>} onClick={startEdit}>Update stage details</Button></div><button type="button" className="opp-record-lost-action" onClick={()=>setLost(true)} disabled={stage==='Lost'}>{stage==='Lost'?'Closed lost':'Mark closed lost'}</button></div></section>
    {stage==='Qualified'&&<section className="opp-record-requirements"><div className="opp-record-heading"><div><h2>Qualified requirements</h2><p>Check only verified milestones. These notes follow the opportunity between stages.</p></div><span>{completed} of 3 complete</span></div><div className="opp-record-requirements-grid">{reqs.map(([key,label])=><label key={key}><input type="checkbox" checked={requirements[key]} onChange={()=>reqToggle(key)}/><span className="opp-record-check"><IconCheck size={12}/></span>{label}</label>)}</div><div className="opp-record-requirements-bottom"><span>Evidence is tracked on this opportunity, not inferred from a stage change.</span><Button size="sm" icon={<IconCalendar size={15}/>} onClick={()=>openTask('task')}>Add next step</Button></div></section>}
    <button className="mb-meddic-summary" type="button" onClick={()=>setTab('qualification')}><div><strong>MEDDIC qualification</strong><p>Open the evidence assessment</p></div><span>{confirmedMeddic(o.meddic)} of 6 confirmed <IconChevronRight size={15}/></span></button>
    <div className="opp-record-columns"><div className="opp-record-primary"><section className="opp-record-card"><div className="opp-record-heading"><h2>Current next step</h2><Button size="sm" icon={<IconPencil size={14}/>} onClick={startEdit}>Edit</Button></div><div className="opp-record-next-action">{o.nextAction||'No next step recorded'}</div><div className="opp-record-muted-date"><IconCalendar size={15}/>{date(o.nextActionDate)}</div></section><section className="opp-record-card opp-record-activity"><div className="opp-record-heading"><h2>Stage history and activity</h2><button className="opp-record-all" onClick={()=>setTab('activity')}>All activity <IconChevronRight size={15}/></button></div><ActivityItems/></section></div><aside className="opp-record-secondary"><section className="opp-record-card"><div className="opp-record-heading"><h2>Account</h2>{contact&&<button className="opp-record-icon-link" title="Open account" aria-label="Open linked account" onClick={()=>onOpenAccount(o.companyId||contact.company)}><IconArrowRight size={17}/></button>}</div>{contact&&<button type="button" className="opp-record-account-identity" onClick={()=>onOpenAccount(o.companyId||contact.company)}><AccountLogo contact={contact} size={28}/><span><strong>{contact.company}</strong><small>{contact.industry||'Account'}</small></span></button>}<dl className="opp-record-facts">{accountRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section><section className="opp-record-card opp-record-actions"><h2>Actions</h2><div><Button size="sm" icon={<IconCalendar size={16}/>} onClick={()=>openTask('meeting')}>Book meeting</Button><Button size="sm" icon={<IconCheck size={16}/>} onClick={()=>openTask('task')}>Task</Button></div></section></aside></div>
   </>}
   {tab==='qualification'&&<MeddicPanel value={o.meddic} activities={activities.filter(a=>hosted?a.companyId===o.companyId:contacts.find(c=>c.id===a.contactId)?.company===contact?.company)} onChange={saveMeddic} notify={notify}/>}
   {tab==='activity'&&<section className="opp-record-card opp-record-alone"><div className="opp-record-heading"><h2>Stage history and activity</h2></div><ActivityItems/></section>}
   {tab==='fields'&&<section className="opp-record-card opp-record-alone"><div className="opp-record-heading"><h2>Fields</h2><Button size="sm" icon={<IconPencil size={14}/>} onClick={startEdit}>Edit opportunity</Button></div><dl className="opp-record-facts">{accountRows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>}
   {tab==='meetings'&&<section className="opp-record-card opp-record-alone"><div className="opp-record-heading"><h2>Meetings</h2><Button size="sm" icon={<IconCalendar size={15}/>} onClick={()=>openTask('meeting')}>Book meeting</Button></div>{tasks.filter(t=>t.contactId===o.contactId&&t.title.startsWith('Meeting:')).length?tasks.filter(t=>t.contactId===o.contactId&&t.title.startsWith('Meeting:')).map(t=><div key={t.id} className="opp-record-meeting-row"><span>{t.title.replace(/^Meeting: /,'')}</span><small>{date(t.due,true)}</small></div>):<div className="opp-record-empty">No meetings recorded</div>}</section>}
  </div>
  <Modal open={edit} onClose={()=>setEdit(false)} title="Edit opportunity" icon={<IconPencil size={18}/>} size="lg" footer={<><Button onClick={()=>setEdit(false)}>Cancel</Button><Button tone="solid" onClick={saveEdit}>Save changes</Button></>}><div className="opp-record-editor"><Field label="Opportunity"><Input value={draft.name} onChange={e=>setDraft(d=>({...d,name:e.target.value}))}/></Field><div className="opp-record-editor-grid"><Field label="Amount"><Input type="number" min="0" value={draft.amount} onChange={e=>setDraft(d=>({...d,amount:e.target.value}))} startIcon={<IconWallet size={17}/>}/></Field><Field label="Deal type"><Select value={draft.revenueType} onChange={v=>setDraft(d=>({...d,revenueType:v as 'Pilot'|'Retainer'}))} options={[{value:'Pilot',label:'Pilot'},{value:'Retainer',label:'Retainer'}]}/></Field><Field label="Stage"><Select value={draft.stage} onChange={v=>setDraft(d=>({...d,stage:v}))} options={stages.map(v=>({value:v,label:v==='Won'?'Closed won':v}))}/></Field><Field label="Close target"><DatePicker value={draft.closeDate} onChange={v=>setDraft(d=>({...d,closeDate:v}))}/></Field></div><Field label="Current next step"><Input value={draft.nextAction} onChange={e=>setDraft(d=>({...d,nextAction:e.target.value}))}/></Field><Field label="Next step date"><DatePicker value={draft.nextActionDate} onChange={v=>setDraft(d=>({...d,nextActionDate:v}))}/></Field><Field label="Owner"><Input value={draft.owner} onChange={e=>setDraft(d=>({...d,owner:e.target.value}))}/></Field><Field label="Blocker"><Input value={draft.blocker} onChange={e=>setDraft(d=>({...d,blocker:e.target.value}))} placeholder="None recorded"/></Field></div></Modal>
  <Modal open={lost} onClose={()=>setLost(false)} title="Mark closed lost" icon={<IconBriefcase size={18}/>} size="sm" footer={<><Button onClick={()=>setLost(false)}>Cancel</Button><Button tone="solid" onClick={()=>advance('Lost')}>Mark closed lost</Button></>}><p className="opp-record-dialog-copy">Move this opportunity to Lost? The stage history will retain the change.</p></Modal>
  <Modal open={taskKind!==null} onClose={()=>setTaskKind(null)} title={taskKind==='meeting'?'Book meeting':'Add next step'} icon={<IconCalendar size={18}/>} size="sm" footer={<><Button onClick={()=>setTaskKind(null)}>Cancel</Button><Button tone="solid" disabled={!taskTitle.trim()||!taskDate} onClick={saveTask}>{taskKind==='meeting'?'Save meeting follow-up':'Add next step'}</Button></>}><div className="record-modal-fields"><Field label={taskKind==='meeting'?'Meeting purpose':'Next step'}><Input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)}/></Field><Field label="Date"><DatePicker value={taskDate} onChange={setTaskDate}/></Field>{taskKind==='meeting'&&<p className="record-muted">Prototype scheduling adds a linked task; no calendar invitation is sent.</p>}</div></Modal>
 </div>;
}
