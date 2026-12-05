import { useRecordSubmission } from './lib/record-submission';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { IconHome, IconAccounts, IconBuilding, IconFolder, IconPhone, IconBolt, IconBriefcase, IconSearch, IconSettings, IconChevronDown, IconChevronRight, IconCalendar, IconCheck, IconX, IconPlus, IconFilter, IconClock, IconUserCircle, IconNotes, IconBrandLinkedin, IconMail, IconWorld, IconListDetails, IconPhoneOff, IconMicrophone, IconDots, IconCircleCheck, IconAlertCircle, IconLayoutGrid, IconLock, IconArrowRight, IconBook2, IconPalette, IconStack, IconFileText, IconExternalLink, IconCheckupList, IconTasksActivities, IconPhoneIncoming, IconPhoneX, IconShieldCheck, IconTrendingUp } from './components/product-icons';
import { IconPhone as PhoneIcon } from './components/product-icons';
import { DesignSystemPage } from './screens/DesignSystem';
import { AnalyticsPage } from './screens/Analytics';
import { RecordsPage } from './screens/Records';
import { CallingBatchesPage } from './screens/CallingBatches';
import { seedCallingBatches, membersOfBatch, planCallingImport, reviewContactForCalling, uniqueBatchName, type CallingBatch, type ImportRow } from './lib/calling-batches';
import type { HostedRecords, HostedSimulation, PreviewBatchImport, SendRecordCommand } from './lib/hosted-records';
import type { CompanyRecord } from './lib/records';
import {STARTER_SEQUENCES,advanceEnrollment,enrollContact,sequenceAfterLoggedCall,exitEnrollment,activeSequenceForContact,enrolledStep,dueSequenceSteps,type SequenceTemplate,type SequenceEnrollment} from './lib/sequences';
import { TasksActivityPage } from './screens/TasksActivity';
import { RecordDetail } from './screens/RecordDetail';
import { OpportunityRecord } from './screens/OpportunityRecord';
import { opportunityHref, parseOpportunityHref } from './lib/opportunity-routes';
import { RecordListDialog } from './components/RecordListDialog';
import { RecordListsManager } from './components/RecordListsManager';
import { addIdsToList,removeIdsFromList,validListName,type RecordList } from './lib/record-lists';
import { canonicalOpportunityStage } from './lib/opportunity-views';
import { Opportunities } from './screens/Opportunities';
import { parseRecordHref, recordHref, type RecordKind, type RecordLocation } from './lib/record-routes';
import { format, parseISO, addDays } from 'date-fns';
import { Button, Check, DatePicker, EmptyState, Field, HelperNotice, IconButton, Input, Keycap, Modal, Pill, Progress, SearchInput, Segmented, Select, Surface, Switch, Tabs, Textarea, Toast } from './components/ui';
import { Brand, CompanyLine, Person, MetricCard, ContactCard, InfoPair, ViewHeader } from './components/crm';
import { SessionControls, DispositionPicker } from './components/dialer';
import { CallIsland } from './components/call-island';
import { CallWrapUpDialog } from './components/CallWrapUpDialog';
import { LinkedInProspectCard } from './components/LinkedInProspectCard';
import { Notice, StatusDot } from './components/component-patterns';
import { AcquisitionActivityPanel, RevenueOverviewPanel } from './components/analytics';
import { getNextContactId, isCompatibleDisposition, summarizeCallActivity } from './lib/dialer';
import { createCallWrapUp, nextCallDueDate, prioritizeTasks, searchCrm, type NextCallInterval, type CallWrapUpCommand, type FocusFilter } from './lib/sales-workflow';
import { demoContacts, dispositions, seedActivity, seedOpportunities, seedTasks, stages, type Activity, type Contact, type Opportunity, type Task, type TaskPriority } from './data/demo';
import './screens/sales-workflow.css';
import './screens/record-lists.css';

type Page = 'overview'|'analytics'|'dialer'|'accounts'|'batches'|'opportunities'|'opportunity-detail'|'tasks'|'design'|'settings'|'record';
type CallPhase = 'idle'|'dialing'|'connected'|'wrap';
type DeskTab = 'activity'|'context'|'linkedin'|'notes'|'script';
type AccountFilter = 'All'|'Callable'|'Tier A';
const CONNECTED_PAGES = new Set<Page>(['accounts','record','tasks','overview','opportunities','opportunity-detail','batches','dialer']);
const CONNECTED_ROUTES = new Set(['#/tasks','#/overview','#/records','#/opportunities','#/sequences','#/batches','#/dialer']);
const isBatchRoute = (hash:string) => /^#\/batches(?:\/[^/]+)?$/.test(hash);
const PAGE_NAMES: Record<Page,string> = {overview:'Command center',analytics:'Analytics',dialer:'Call desk',accounts:'Records',batches:'Calling batches',opportunities:'Opportunities','opportunity-detail':'Opportunity detail',tasks:'Tasks & activities',design:'Design system',settings:'Settings',record:'Record detail'};
const currency=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const byDate=(s:string)=>s?format(new Date(`${s}T12:00:00`),'MMM d, yyyy'):'No date';
const today=()=>format(new Date(),'yyyy-MM-dd');
const uid=()=>Math.random().toString(36).slice(2,10);
function useStoredState<T>(key:string,seed:T,persist=true):[T,React.Dispatch<React.SetStateAction<T>>]{
 const [value,setValue]=useState<T>(()=>{if(!persist)return seed;try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw) as T:seed}catch{return seed}});
 useEffect(()=>{if(persist){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}},[key,value,persist]);return [value,setValue];
}




function SideNav({page,onNavigate,onSearch}:{page:Page;onNavigate:(p:Page)=>void;onSearch:()=>void}){
 const primary:{id:Page;label:string;icon:React.ReactNode}[]=[
  {id:'overview',label:'Command center',icon:<IconHome size={20} stroke={1.75}/>},
  {id:'analytics',label:'Analytics',icon:<IconTrendingUp size={20} stroke={1.75}/>},
  {id:'accounts',label:'Records',icon:<IconAccounts size={20} stroke={1.75}/>},
  {id:'batches',label:'Calling batches',icon:<IconFolder size={20} stroke={1.75}/>},
  {id:'dialer',label:'Call desk',icon:<IconPhone size={20} stroke={1.75}/>},
  {id:'tasks',label:'Tasks & activities',icon:<IconTasksActivities size={20}/>},
  {id:'opportunities',label:'Opportunities',icon:<IconBriefcase size={20} stroke={1.75}/>},
  {id:'design',label:'Design system',icon:<IconPalette size={20} stroke={1.75}/>}
 ];
 return <aside className="side-nav"><Brand/><nav aria-label="Main navigation">{primary.map(n=><button type="button" key={n.id} className={`side-nav-item ${n.id===(page==='record'?'accounts':page==='opportunity-detail'?'opportunities':page)?'active':''}`} onClick={()=>onNavigate(n.id)} data-mb-tooltip={n.label} aria-label={n.label}>{n.icon}</button>)}</nav><div className="side-nav-bottom"><button type="button" className="side-nav-item" data-mb-tooltip="Search" aria-label="Search" onClick={onSearch}><IconSearch size={21} stroke={1.75}/></button><button className={`side-nav-item ${page==='settings'?'active':''}`} type="button" onClick={()=>onNavigate('settings')} data-mb-tooltip="Settings" aria-label="Settings"><IconSettings size={21} stroke={1.75}/></button></div></aside>
}



function StatRow({label,value}:{label:string;value:string|number}){return <div className="stat-row"><span>{label}</span><strong>{value}</strong></div>}


function OpportunityDialog({open,onClose,contact,onSave,notify=()=>{}}:{open:boolean;onClose:()=>void;contact:Contact;onSave:(o:Opportunity)=>void|Promise<void>;notify?:(message:string)=>void}){
 const {saving,submit}=useRecordSubmission(notify);
 const [name,setName]=useState('Campaign production pilot');const [revenueType,setRevenueType]=useState<'Pilot'|'Retainer'>('Pilot');const [amount,setAmount]=useState('1800');const [stage,setStage]=useState('Qualified');const [closeDate,setCloseDate]=useState('2026-11-27');const [nextAction,setNextAction]=useState('Review preview with decision-maker');const [nextDate,setNextDate]=useState(today());
 useEffect(()=>{if(open){setName('Campaign production pilot');setRevenueType('Pilot');setAmount('1800');setStage('Qualified');setCloseDate(format(addDays(new Date(),14),'yyyy-MM-dd'));setNextDate(format(addDays(new Date(),1),'yyyy-MM-dd'));setNextAction('Review preview with decision-maker')}},[open]);
 return <Modal open={open} onClose={onClose} title="Create opportunity" icon={<IconBriefcase size={18}/>} footer={<><Button onClick={onClose}>Cancel</Button><Button tone="solid" disabled={saving} onClick={()=>{if(!name.trim()||!Number(amount)||!contact)return;submit(()=>onSave({id:uid(),contactId:contact.id,name:name.trim(),revenueType,amount:Number(amount),stage,closeDate,nextAction,nextActionDate:nextDate}),onClose)}}>Create opportunity</Button></>}><div className="opportunity-form"><Field label="Opportunity name"><Input value={name} onChange={e=>setName(e.target.value)} placeholder="Opportunity name"/></Field><div className="form-grid-2"><Field label="Account"><Input readOnly value={contact?.company||''}/></Field><Field label="Revenue type"><Select value={revenueType} onChange={v=>{setRevenueType(v as 'Pilot'|'Retainer');setAmount(v==='Pilot'?'1800':'5000')}} options={[{label:'Pilot',value:'Pilot'},{label:'Retainer',value:'Retainer'}]}/></Field></div><div className="form-grid-2"><Field label="Deal size"><Input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} startIcon={<span>$</span>}/></Field><Field label="Stage"><Select value={stage} onChange={setStage} options={stages.map(s=>({label:s,value:s}))}/></Field></div><Field label="Target close date"><DatePicker value={closeDate} onChange={setCloseDate}/></Field><Field label="Next action"><Input value={nextAction} onChange={e=>setNextAction(e.target.value)}/></Field><Field label="Next action date"><DatePicker value={nextDate} onChange={setNextDate}/></Field></div></Modal>
}
function ScheduleDialog({open,onClose,contact,onSave,notify,kind='task'}:{open:boolean;onClose:()=>void;contact:Contact;onSave:(t:Task)=>void|Promise<void>;notify:(message:string)=>void;kind?:'task'|'meeting'}){
 const {saving,submit}=useRecordSubmission(notify);
 const [title,setTitle]=useState(kind==='meeting'?'Follow-up conversation':'Review campaign opportunity');const [date,setDate]=useState(format(addDays(new Date(),1),'yyyy-MM-dd'));
 useEffect(()=>{if(open)setTitle(kind==='meeting'?'Follow-up conversation':'Review campaign opportunity')},[open,kind]);
 return <Modal open={open} onClose={onClose} title={kind==='meeting'?'Book a follow-up':'Schedule a task'} icon={<IconCalendar size={18}/>} size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button tone="solid" disabled={saving} onClick={()=>{if(!title.trim()||!date)return;submit(()=>onSave({id:uid(),contactId:contact.id,title:title.trim(),due:date,done:false}),onClose)}}>{kind==='meeting'?'Book follow-up':'Schedule task'}</Button></>}><div className="opportunity-form"><Field label="Contact"><Input readOnly value={`${contact.name} · ${contact.company}`}/></Field><Field label={kind==='meeting'?'Meeting purpose':'Action'}><Input value={title} onChange={e=>setTitle(e.target.value)}/></Field><Field label="Date"><DatePicker value={date} onChange={setDate}/></Field>{kind==='meeting'&&<HelperNotice>Prototype booking creates a follow-up task; it does not send an invitation.</HelperNotice>}</div></Modal>
}
function Dashboard({contacts,activities,tasks,opportunities,selectedBatch,batchContactIds,onNavigate,onStart,onOpenContact,onToggleTask}:{contacts:Contact[];activities:Activity[];tasks:Task[];opportunities:Opportunity[];calls:number;connections:number;selectedBatch:string;batchContactIds:string[];onNavigate:(p:Page)=>void;onSelectBatch:(s:string)=>void;onStart:()=>void;onOpenContact:(id:string)=>void;onToggleTask:(id:string)=>void}){
 const [focusFilter,setFocusFilter]=useState<FocusFilter>('Due');
 const due=prioritizeTasks(tasks,today(),'Due');
 const upcoming=prioritizeTasks(tasks,today(),'Upcoming');
 const shown=prioritizeTasks(tasks,today(),focusFilter).slice(0,5);
 const overdue=due.filter(t=>t.due<today()).length;
 const batchSet=new Set(batchContactIds);
 const eligible=contacts.filter(c=>c.status==='Ready'&&batchSet.has(c.id)&&!!c.phone.trim()).length;
 const batchSize=batchContactIds.length;
 const batchAttempted=new Set(activities.filter(a=>a.type==='call'&&batchSet.has(a.contactId)).map(a=>a.contactId)).size;
 return <div className="page-scroll mb-overview-page">
  <ViewHeader title="Command center" right={<><Button tone="neutral" onClick={()=>onNavigate('tasks')}>All next actions</Button><Button tone="solid" onClick={onStart} icon={<IconPhone size={17}/>}>Start dialing</Button></>}/>
  <section className="mb-focus-intro" aria-label="Today at a glance"><div><h2>Today's focus</h2></div><div className="mb-focus-stats"><div><strong>{overdue}</strong><span>Overdue</span></div><div><strong>{due.length-overdue}</strong><span>Due today</span></div><div><strong>{upcoming.length}</strong><span>Upcoming</span></div></div></section>
  <div className="mb-focus-grid">
   <Surface className="mb-focus-actions"><div className="mb-focus-card-heading"><div><h2>Next actions</h2></div><Segmented value={focusFilter} onChange={v=>setFocusFilter(v as FocusFilter)} options={[{label:'Due',value:'Due'},{label:'Upcoming',value:'Upcoming'},{label:'All',value:'All'}]}/></div>
    {shown.length?<div className="mb-focus-list">{shown.map(t=>{const c=contacts.find(c=>c.id===t.contactId);const past=t.due<today();return <div className="mb-focus-row" key={t.id}><button className="task-checkbox" aria-label={`Complete ${t.title}`} title="Mark complete" type="button" onClick={()=>onToggleTask(t.id)}/><div className="mb-focus-task-copy"><strong>{t.title}</strong><span>{c?`${c.name} · ${c.company}`:'Unknown contact'}</span></div><span className={`mb-focus-due ${past?'overdue':''}`}>{past?'Overdue · ':''}{byDate(t.due)}</span>{c&&<button type="button" className="mb-focus-open" onClick={()=>onOpenContact(c.id)}>Open <IconChevronRight size={14}/></button>}</div>})}</div>:<div className="mb-focus-empty"><IconCheckupList size={23}/><strong>{focusFilter==='Due'?'Nothing due right now':'No actions in this view'}</strong></div>}
    <div className="mb-focus-card-footer"><span>{focusFilter==='Due'?due.length:focusFilter==='Upcoming'?upcoming.length:due.length+upcoming.length} open actions</span><Button size="sm" onClick={()=>onNavigate('tasks')}>View all <IconChevronRight size={15}/></Button></div>
   </Surface>
   <Surface className="mb-focus-session"><div className="mb-focus-card-heading"><div><h2>Ready to call</h2><p>{selectedBatch}</p></div></div><div className="mb-session-number">{eligible}<span>eligible {eligible===1?'contact':'contacts'}</span></div><Progress value={batchAttempted} max={Math.max(1,batchSize)}/><div className="mb-session-progress"><span>{batchAttempted} contacted</span><span>{batchSize} total</span></div><Button tone="solid" onClick={onStart}>Open Call Desk <IconArrowRight size={16}/></Button><p className="mb-session-disclaimer"><IconShieldCheck size={14}/> Demo mode · No live calls</p></Surface>
  </div>
  <div className="mb-analytics-dashboard mb-analytics-lower"><AcquisitionActivityPanel activities={activities} opportunities={opportunities} onOpenDialer={onStart}/><RevenueOverviewPanel opportunities={opportunities} onOpenPipeline={()=>onNavigate('opportunities')}/></div>
 </div>;
}
type DialerSimulation = {
 session: HostedSimulation['session']; batchId?:string; readOnly:boolean;
 run:(action:string,data?:Record<string,unknown>)=>Promise<void>;
};
function Dialer({simulation,onSaveLinkedIn,sequenceTemplates,enrollments,contacts,setContacts,activities,onActivity,tasks,onTask,onOpportunity,onWrapUp,selectedBatch,batchContactIds,batchNames,onSelectBatch,phase,setPhase:setLocalPhase,calls,setCalls,connections,setConnections,selectedId,setSelectedId,notify,onNavigate,onOpenContact,onOpenAccount}:{simulation?:DialerSimulation;onSaveLinkedIn?:(id:string,url:string)=>Promise<void>;sequenceTemplates:SequenceTemplate[];enrollments:SequenceEnrollment[];contacts:Contact[];setContacts:React.Dispatch<React.SetStateAction<Contact[]>>;activities:Activity[];onActivity:(a:Activity)=>void|Promise<void>;tasks:Task[];onTask:(t:Task)=>void|Promise<void>;onOpportunity:(o:Opportunity)=>void|Promise<void>;onWrapUp:(command:CallWrapUpCommand)=>void;selectedBatch:string;batchContactIds:string[];batchNames:string[];onSelectBatch:(v:string)=>void|Promise<void>;phase:CallPhase;setPhase:(v:CallPhase)=>void;calls:number;setCalls:React.Dispatch<React.SetStateAction<number>>;connections:number;setConnections:React.Dispatch<React.SetStateAction<number>>;selectedId:string;setSelectedId:(s:string)=>void;notify:(s:string)=>void;onNavigate:(p:Page)=>void;onOpenContact:(id:string)=>void;onOpenAccount:(company:string)=>void}){
 const [makeFollowUp,setMakeFollowUp]=useState(false);const [followUpTitle,setFollowUpTitle]=useState('');const [followUpDays,setFollowUpDays]=useState<NextCallInterval>(1);const [wrapOpen,setWrapOpen]=useState(false);
 const [deskTab,setDeskTab]=useState<DeskTab>('activity');const [filter,setFilter]=useState<AccountFilter>('All');const [search,setSearch]=useState('');const [notes,setNotes]=useState('');const [callMemo,setCallMemo]=useState('');const [disposition,setDisposition]=useState('');const [qualification,setQualification]=useState<''|'qualified'|'unqualified'>('');const [opportunityOpen,setOpportunityOpen]=useState(false);const [taskKind,setTaskKind]=useState<'task'|'meeting'|null>(null);const [seconds,setSeconds]=useState(0);const [autoAdvance,setAutoAdvance]=useStoredState('mb-auto-advance',true);const [muted,setMuted]=useState(false);const [islandCompact,setIslandCompact]=useState(false);const [localConnected,setWasConnected]=useState(false);const [localSessionActive,setSessionActive]=useState(false);const [localSessionPaused,setSessionPaused]=useState(false);const [localAttemptedIds,setAttemptedIds]=useState<string[]>([]);const [localSessionIds,setSessionIds]=useState<string[]>([]);const [pace]=useStoredState('mb-pace','Manual');
 const {saving,submit}=useRecordSubmission(notify);
 const attempt=simulation?.session?.attempt;
 const wasConnected=simulation?Boolean(attempt?.connected):localConnected;
 const sessionActive=simulation?Boolean(simulation.session?.active):localSessionActive;
 const sessionPaused=simulation?Boolean(simulation.session?.paused):localSessionPaused;
 const attemptedIds=simulation?simulation.session?.attemptedIds||[]:localAttemptedIds;
 const sessionIds=simulation?simulation.session?.queue||[]:localSessionIds;
 const run=(action:string,data?:Record<string,unknown>,after:()=>void=()=>{})=>{
  if(simulation)submit(()=>simulation.run(action,data),after);
 };
 const setPhase=(next:CallPhase)=>{
  if(!simulation)setLocalPhase(next);
  else if(next==='wrap')run('end');
 };
 const selected=contacts.find(c=>c.id===selectedId&&batchContactIds.includes(c.id))||contacts.find(c=>batchContactIds.includes(c.id))||contacts[0];
 const activeEnrollment=activeSequenceForContact(selected.id,enrollments);
 const activeTemplate=sequenceTemplates.find(t=>t.id===activeEnrollment?.templateId);
 const activeStep=activeEnrollment&&enrolledStep(activeEnrollment,activeTemplate);
 const batchIdSet=new Set(batchContactIds);
 const filtered=contacts.filter(c=>batchIdSet.has(c.id)&&(filter==='All'||(filter==='Callable'?c.status==='Ready':c.tier==='A'))&&(`${c.name} ${c.company} ${c.role}`.toLowerCase().includes(search.toLowerCase())));
 const available=filtered.filter(c=>c.status==='Ready'&&!!c.phone.trim());const eligible=sessionActive?sessionIds.map(id=>contacts.find(c=>c.id===id)).filter((c):c is Contact=>!!c&&c.status==='Ready'):available;const remaining=eligible.filter(c=>!attemptedIds.includes(c.id));const contactActivities=activities.filter(a=>a.contactId===selected.id).sort((a,b)=>b.time.localeCompare(a.time));const contactTasks=tasks.filter(t=>t.contactId===selected.id&&!t.done);
 useEffect(()=>{if(phase!=='dialing'&&phase!=='connected')return;const tick=setInterval(()=>setSeconds(s=>s+1),1000);return()=>clearInterval(tick)},[phase]);
 useEffect(()=>{
  if(!attempt){if(phase==='idle')setSeconds(0);return;}
  const elapsed=Date.parse(attempt.endedAt||new Date().toISOString())-Date.parse(attempt.startedAt);
  setSeconds(Math.max(0,Math.floor(elapsed/1000)));
 },[phase,attempt?.id,attempt?.startedAt,attempt?.endedAt]);
 useEffect(()=>{
  if(!attempt)return;
  setDisposition('');setQualification('');setCallMemo('');setMakeFollowUp(false);setFollowUpTitle('');setFollowUpDays(1);
  setMuted(false);setIslandCompact(false);
 },[attempt?.id]);
 useEffect(()=>{setWrapOpen(phase==='wrap')},[phase]);
 const startCall=useCallback(()=>{
  if(simulation){
   if(phase!=='idle'||sessionPaused||selected.status!=='Ready'||!simulation.batchId){notify('Choose a reviewed person in a calling batch.');return}
   if(sessionActive)run('dial',{contactId:selected.id});else run('begin',{batchId:simulation.batchId,contactId:selected.id});
   return;
  }
  if(phase!=='idle'){notify('Finish the active call before starting another');return}if(sessionPaused){notify('Resume this session before dialing');return}if(sessionActive&&attemptedIds.includes(selected.id)){notify('This prospect was already attempted in the current session');return}if(!sessionActive){setAttemptedIds([]);setSessionIds([...new Set([...available.map(c=>c.id),selected.id])]);}if(!batchIdSet.has(selected.id)){notify('Select a person in this calling batch');return}if(selected.status!=='Ready'||!selected.phone.trim()){notify(selected.status==='Do not call'?'This contact is suppressed from dialing':'Review the number and eligibility before dialing');return}setSessionActive(true);setWasConnected(false);setMuted(false);setIslandCompact(false);setSeconds(0);setCallMemo('');setDisposition('');setQualification('');setPhase('dialing');setCalls(n=>n+1);
 },[selected,phase,sessionPaused,sessionActive,attemptedIds,available,notify,setPhase,setCalls,run,simulation]);
 const beginSession=()=>{if(simulation){if(simulation.batchId)run('begin',{batchId:simulation.batchId});return}if(phase!=='idle'){notify('Finish the current call first');return}const next=available.find(c=>!!c.phone.trim());if(!next){notify('No verified callable contacts in this batch');return}setAttemptedIds([]);setSessionIds(available.map(c=>c.id));setSessionActive(true);setSessionPaused(false);setSelectedId(next.id);setWasConnected(false);setMuted(false);setIslandCompact(false);setCallMemo('');setDisposition('');setQualification('');setSeconds(0);setPhase('dialing');setCalls(n=>n+1);};
 const moveNext=useCallback(()=>{if(phase!=='idle')return;const nextId=getNextContactId(eligible.map(c=>c.id),attemptedIds,selected.id);const next=eligible.find(c=>c.id===nextId);if(next){if(simulation?.session){run('select',{contactId:next.id},()=>{setDeskTab('activity');setNotes('')});return}setSelectedId(next.id);setDeskTab('activity');setNotes('')}else if(!attemptedIds.includes(selected.id)&&selected.status==='Ready'){notify('This is the final unattempted prospect. Dial it or end the session.')}else{setSessionActive(false);notify('Queue complete. Start a new session to revisit contacts.')}setDisposition('');setCallMemo('')},[eligible,selected.id,attemptedIds,setSelectedId,phase,notify,simulation,run]);
 const chooseDisposition=(id:string)=>{
  setDisposition(id);
  if(['gatekeeper','dnc','no-answer','voicemail'].includes(id))setQualification('');
  const suggestions:Record<string,string>={preview:'Call to review preview',meeting:'Call to confirm meeting','not-now':'Call back','no-answer':'Retry call',voicemail:'Call back after voicemail',connected:'Call back',gatekeeper:'Retry decision-maker call'};
  setMakeFollowUp(Boolean(suggestions[id]));setFollowUpTitle(suggestions[id]||'');
  setFollowUpDays(1);
 };
 const saveOutcome=useCallback(()=>{
  const d=dispositions.find(d=>d.id===disposition);
  if(!d){notify('Choose a call outcome first');return}
  if(!isCompatibleDisposition(disposition,wasConnected)){notify('This outcome is inconsistent with whether the call was answered');return}
  const shouldSchedule=makeFollowUp&&!['dnc','not-fit'].includes(disposition);
  const followUpDate=shouldSchedule?nextCallDueDate(followUpDays):'';
  if(simulation){
   run('outcome',{attemptId:attempt?.id,contactId:selected.id,dispositionId:disposition,qualification:qualification||undefined,
    note:callMemo,followUp:shouldSchedule?{title:followUpTitle,due:followUpDate}:undefined,advance:autoAdvance,assisted:pace==='Assisted'},
    ()=>{setWrapOpen(false);setDisposition('');setQualification('');setCallMemo('');setMakeFollowUp(false);notify(shouldSchedule?'Simulation logged and follow-up saved':'Simulation logged');});
   return;
  }
  try{
   onWrapUp({contactId:selected.id,dispositionId:disposition,connected:wasConnected,qualification:qualification||undefined,note:callMemo,followUp:shouldSchedule?{title:followUpTitle,due:followUpDate}:undefined});
  }catch(error){notify(error instanceof Error?error.message:'Could not save call wrap-up');return}
  const connected=wasConnected||disposition==='gatekeeper';if(connected)setConnections(n=>n+1);
  notify(shouldSchedule?`Call logged · follow-up created for ${byDate(followUpDate)}`:`Call logged: ${d.label}`);
  const completed=[...attemptedIds,selected.id];setAttemptedIds(completed);
  const nextId=getNextContactId(eligible.map(c=>c.id),completed,selected.id);const next=eligible.find(c=>c.id===nextId);
  setWrapOpen(false);setDisposition('');setQualification('');setCallMemo('');setMakeFollowUp(false);setFollowUpTitle('');setFollowUpDays(1);setWasConnected(false);setMuted(false);setSeconds(0);
  if(autoAdvance&&!sessionPaused&&next){setSelectedId(next.id);setDeskTab('activity');setNotes('');if(pace==='Assisted'&&sessionActive){setPhase('dialing');setCalls(n=>n+1)}else setPhase('idle')}
  else{setPhase('idle');if(!next&&sessionActive){setSessionActive(false);notify('All callable prospects in this session have been processed')}}
 },[disposition,qualification,wasConnected,selected.id,callMemo,makeFollowUp,followUpTitle,followUpDays,onWrapUp,notify,attemptedIds,eligible,autoAdvance,sessionPaused,pace,sessionActive,setConnections,setPhase,setSelectedId,setCalls,simulation,attempt?.id,run]);
 /** A cancelled pre-connect simulation is neither a logged dial nor an attempted queue member. */
 const cancelBeforeConnection=useCallback(()=>{
  if(phase!=='dialing')return;
  if(simulation){run('cancel',{},()=>notify('Call cancelled · no attempt logged'));return}
  setPhase('idle');setCalls(n=>Math.max(0,n-1));setSeconds(0);setMuted(false);setWasConnected(false);
  setDisposition('');setQualification('');setCallMemo('');setWrapOpen(false);
  notify('Call cancelled · no attempt logged');
 },[phase,setPhase,setCalls,notify,simulation,run]);
 /** Hosted simulations collect an optional dated callback before advancing. */
 const logNoAnswer=useCallback(()=>{
  if(phase!=='dialing')return;
  if(simulation){run('no-answer',{},()=>chooseDisposition('no-answer'));return}
  try{onWrapUp({contactId:selected.id,dispositionId:'no-answer',connected:false,note:''});}
  catch(error){notify(error instanceof Error?error.message:'Could not log the attempt');return;}
  const completed=[...attemptedIds,selected.id];setAttemptedIds(completed);
  const nextId=getNextContactId(eligible.map(c=>c.id),completed,selected.id);
  const next=eligible.find(c=>c.id===nextId);
  setDisposition('');setQualification('');setCallMemo('');setWrapOpen(false);setWasConnected(false);setMuted(false);setSeconds(0);
  notify('No answer logged');
  if(autoAdvance&&!sessionPaused&&next){setSelectedId(next.id);setDeskTab('activity');setNotes('');
   if(pace==='Assisted'&&sessionActive){setPhase('dialing');setCalls(n=>n+1);}else setPhase('idle');}
  else{setPhase('idle');if(!next&&sessionActive){setSessionActive(false);notify('All callable prospects in this session have been processed');}}
 },[phase,selected.id,onWrapUp,notify,attemptedIds,eligible,autoAdvance,sessionPaused,pace,sessionActive,setPhase,setSelectedId,setCalls,simulation,run]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{const el=e.target as HTMLElement;if(['INPUT','TEXTAREA','SELECT','BUTTON'].includes(el?.tagName)||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('[role="dialog"]'))return;if(e.key.toLowerCase()==='d'&&phase==='idle'){e.preventDefault();startCall()}if(e.key.toLowerCase()==='n'&&phase==='idle'){e.preventDefault();moveNext()}if(e.key==='Escape'&&phase==='dialing')cancelBeforeConnection()};document.addEventListener('keydown',handler);return()=>document.removeEventListener('keydown',handler)},[phase,startCall,moveNext,cancelBeforeConnection]);
 const togglePause=()=>{if(simulation)run('pause',{value:!sessionPaused});else setSessionPaused(v=>!v)};
 const stopSession=()=>{
  if(phase!=='idle'){notify('Finish and log the call before ending the session');return}
  if(simulation){run('stop',{},()=>notify('Session ended'));return}
  setSessionActive(false);setSessionPaused(false);notify('Session ended');
 };
 const choosePerson=(id:string)=>{
  if(phase!=='idle'){notify('Log or end the current call before switching contacts');return}
  if(simulation?.session){run('select',{contactId:id},()=>setNotes(''));return}
  setSelectedId(id);setNotes('');
 };
 const saveDeskNote=(title:string)=>{
  if(!notes.trim()){notify('Write a note before saving');return;}
  submit(()=>onActivity({id:uid(),contactId:selected.id,type:'note',title,detail:notes,time:new Date().toISOString()}),()=>{
   setNotes('');setDeskTab('activity');notify('Note saved');
  });
 };
 const callLabel=phase==='dialing'?'Calling':phase==='connected'?'Connected':phase==='wrap'?'Call ended':'Ready to call';
 return <div className="dialer-page">{(phase==='dialing'||phase==='connected')&&<div className="call-island-dock"><CallIsland
   contactName={selected.name}
   elapsedSeconds={seconds}
   status={phase}
   visual={selected.avatar?{kind:'profile',avatarSrc:selected.avatar,background:'#30001D',name:selected.name}:{kind:'brand',background:selected.brandColor,name:selected.company,logoSrc:`https://www.google.com/s2/favicons?domain=${encodeURIComponent(selected.domain)}&sz=128`}}
   queuePaused={sessionPaused}
   muted={muted}
   onEndCall={()=>phase==='dialing'?cancelBeforeConnection():setPhase('wrap')}
   onToggleQueuePause={togglePause}
   onToggleMute={()=>setMuted(v=>!v)}
   compact={islandCompact}
   onToggleCompact={()=>setIslandCompact(v=>!v)}
  /></div>}<div className="dialer-topline"><div className="topline-labels"><button type="button" onClick={()=>setTaskKind('task')}>Needs attention {contactTasks.length}</button><Pill tone="gray">Calling list {filtered.length}</Pill></div><div className="topline-actions"><Button tone="neutral" size="sm" onClick={()=>onNavigate('batches')}>Build list</Button><Button tone="blue" size="sm" onClick={()=>onNavigate('settings')} icon={<IconSettings size={17}/>}>Settings</Button></div></div><div className="dialer-columns"><Surface className="prospects-panel"><div className="prospect-head"><h2>Prospects</h2><div><span>{filtered.length} shown</span><IconButton label="New prospect" icon={<IconPlus size={17}/>} onClick={()=>onNavigate('accounts')}/></div></div><div className="prospects-filters"><div className="prospect-chip-row"><button className={`filter-chip ${filter==='All'?'active':''}`} onClick={()=>setFilter('All')}>All</button><button className={`filter-chip mint ${filter==='Callable'?'active':''}`} onClick={()=>setFilter('Callable')}>Callable</button><button className={`filter-chip ${filter==='Tier A'?'active':''}`} onClick={()=>setFilter('Tier A')}><IconFilter size={14}/> Tier A</button></div><SearchInput value={search} onChange={setSearch} placeholder="Search people or agencies"/></div><SessionControls active={sessionActive} paused={sessionPaused} attempted={attemptedIds.length} total={sessionActive?sessionIds.length:eligible.length} remaining={remaining.length} disabled={phase!=='idle'||saving||Boolean(simulation?.readOnly)} onStart={beginSession} onPause={togglePause} onStop={stopSession}/><div className="prospects-list">{filtered.length?filtered.map(c=><ContactCard key={c.id} contact={c} active={selected.id===c.id} onClick={()=>choosePerson(c.id)}/>):<EmptyState icon={<IconSearch/>} title="No matching contacts" description="Try a different search or list filter."/>}</div><div className="prospect-bottom"><span>Batch</span><Select compact value={selectedBatch} onChange={v=>{if(phase!=='idle'){notify('Finish this call before changing batches');return}submit(()=>onSelectBatch(v),()=>{setSessionActive(false);setSessionPaused(false);setAttemptedIds([]);setSessionIds([])})}} options={batchNames.map(v=>({label:v,value:v}))}/></div></Surface><Surface className="call-workspace"><div className="workspace-head"><div className="workspace-ident"><Person contact={selected} size={49}/><div><div className="contact-name-line"><strong><button type="button" className="record-text-link" onClick={()=>onOpenContact(selected.id)}>{selected.name}</button></strong><span>{selected.phone}</span></div><button type="button" className="record-text-link" onClick={()=>onOpenAccount(selected.companyId||selected.company)}><CompanyLine contact={selected}/></button></div></div><div className="workspace-commands"><Button tone="pink" disabled={phase!=='idle'||saving||simulation?.readOnly} onClick={startCall} icon={<PhoneIcon style={{width:16,height:16}}/>}>{phase==='idle'?'Call':phase==='wrap'?'Outcome pending':'In call'}</Button><Button tone="neutral" onClick={()=>setTaskKind('task')} icon={<IconCircleCheck size={18}/>}>Schedule task</Button><Button tone="neutral" onClick={()=>onOpenContact(selected.id)} icon={<IconUserCircle size={18}/>}>Open</Button><Button tone="blue" onClick={()=>setTaskKind('meeting')} icon={<IconCalendar size={18}/>}>Book</Button><IconButton label="More actions" icon={<IconDots size={21}/>} onClick={()=>setOpportunityOpen(true)}/></div></div><div className="workspace-stage-row"><button type="button" className={`ui-pill stage-select-pill pill-${selected.status==='Ready'?'blue':selected.status==='Do not call'?'pink':'yellow'}`} onClick={()=>setOpportunityOpen(true)} aria-label={`Open options for ${selected.status==='Ready'?'Prospecting':selected.status}`}><span>{selected.status==='Ready'?'Prospecting':selected.status}</span><IconChevronDown size={14} aria-hidden="true"/></button>{(selected.buyerStage==='Qualified'||selected.buyerStage==='Unqualified')&&<Pill tone={selected.buyerStage==='Qualified'?'mint':'gray'}>{selected.buyerStage}</Pill>}</div><Tabs className="desk-tabs" value={deskTab} onChange={setDeskTab} options={[{value:'activity',label:'Activity',icon:<IconClock size={17}/>},{value:'context',label:'Account context',icon:<IconUserCircle size={17}/>},{value:'linkedin',label:'LinkedIn',icon:<IconBrandLinkedin size={16}/>},{value:'notes',label:'Notes',icon:<IconFileText size={17}/>},{value:'script',label:'Call guide',icon:<IconBook2 size={17}/>}]} /><div className="desk-content">{phase!=='idle'&&<div className="active-call-surface"><div className="call-header"><span className={`call-dot ${phase==='connected'?'connected':''}`}/><span>{callLabel}</span><strong>{Math.floor(seconds/60).toString().padStart(2,'0')}:{(seconds%60).toString().padStart(2,'0')}</strong></div>{phase==='dialing'&&<div className="call-actions"><Button tone="mint" disabled={saving||simulation?.readOnly} onClick={()=>{if(simulation)run('connect');else{setWasConnected(true);setPhase('connected')}}} icon={<IconPhoneIncoming size={17}/>}>Simulate connection</Button><Button onClick={logNoAnswer} disabled={saving||simulation?.readOnly} icon={<IconPhoneX size={17}/>}>No answer</Button>{simulation&&<Button disabled={saving||simulation.readOnly} onClick={()=>run('voicemail',{},()=>chooseDisposition('voicemail'))}>Voicemail</Button>}<Button disabled={saving||simulation?.readOnly} onClick={cancelBeforeConnection}>Cancel</Button></div>}{phase==='connected'&&<div className="call-actions"><span className="tiny-muted">Use the floating Call Island to mute, pause the queue, or end this simulated call.</span></div>}{phase==='wrap'&&<div className="mb-wrap-pending"><span>Outcome not logged</span><Button tone="solid" size="sm" onClick={()=>setWrapOpen(true)}>Complete wrap-up <IconArrowRight size={15}/></Button></div>}</div>}
 {deskTab==='activity'&&(contactActivities.length?<div className="activity-feed">{contactActivities.map(a=><div className="activity-item" key={a.id}><span className="activity-symbol">{a.type==='call'?<IconPhone size={18}/>:a.type==='task'?<IconCalendar size={18}/>:a.type==='opportunity'?<IconBriefcase size={18}/>:<IconNotes size={18}/>}</span><div><strong>{a.title}</strong><p>{a.detail}</p><span>{format(parseISO(a.time),'MMM d · h:mm a')}</span></div></div>)}</div>:<EmptyState icon={<IconListDetails size={22}/>} title="No activity recorded yet" description="Call outcomes, notes, and scheduled work will appear here as you engage this account." action={<Button onClick={()=>setDeskTab('context')} icon={<IconUserCircle size={16}/>}>Open account brief</Button>}/>)}
 {deskTab==='context'&&<div className="desk-context"><div className="desk-section-title">Account intelligence <Pill tone="outline">{simulation?'CRM':'Demo'}</Pill></div><div className="context-two-col"><div><span>Commercial signal</span><p>{selected.signal}</p></div><div><span>Potential production constraint</span><p>{selected.pain}</p></div><div><span>Tier and location</span><p>Tier {selected.tier} · {selected.city}</p></div><div><span>Last touch</span><p>{selected.lastTouch}</p></div></div>{!simulation&&<HelperNotice>These account observations are illustrative, not verified sales intelligence.</HelperNotice>}<div className="desk-section-title mt-5">Next actions</div>{contactTasks.length?contactTasks.map(t=><div className="context-task" key={t.id}><IconCalendar size={17}/>{t.title}<span>{byDate(t.due)}</span></div>):<p className="muted mt-3">No upcoming actions for this account.</p>}</div>}
 {deskTab==='linkedin'&&<LinkedInProspectCard contact={selected} readOnly={simulation?.readOnly} onSave={onSaveLinkedIn||((id,url)=>setContacts(items=>items.map(item=>item.id===id?{...item,linkedin:url}:item)))} notify={notify}/>}
 {deskTab==='notes'&&<div className="desk-notes"><h3>Account notes</h3><p className="muted">Capture what the prospect said and what it means commercially.</p><Textarea rows={7} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="The prospect mentioned..."/><Button tone="solid" disabled={saving||simulation?.readOnly} onClick={()=>saveDeskNote('New account note')}>Save note</Button></div>}
 {deskTab==='script'&&<div className="call-guide"><div className="guide-top"><h3>Campaign conversation guide</h3><Pill tone="gray">Agency production</Pill></div><div className="guide-block"><span>Opening</span><p>“Hi [Name], calling about the web production side of your campaigns. Is now an okay moment for half a minute?”</p></div><div className="guide-block"><span>Relevance</span><p>“We work behind performance agencies. When a campaign needs another landing page or a few variants, we handle the structure, copy direction, production, and QA without adding load to your team.”</p></div><div className="guide-block"><span>Qualify</span><p>“How do you currently handle those pages? What gets difficult when multiple campaigns need to go live at once?”</p></div><div className="guide-block"><span>Concrete next step</span><p>“If there's an active campaign, we can put together a short Post-Click Preview showing three key sections and the reasoning behind them.”</p></div></div>}
 </div><div className="workspace-footer"><div><strong>{phase==='idle'?(sessionPaused?'Session paused':sessionActive?'Ready for next prospect':'Ready for next call'):phase==='wrap'?'Outcome required':'Simulated dialing session'}</strong><p>{phase==='idle'?selected.status==='Ready'?'Review account context, then place a simulated call.':'Contact must be eligible before calling.':phase==='wrap'?'Choose a disposition to update your acquisition record.':'No real call is being placed.'}</p></div><Button tone="neutral" disabled={phase!=='idle'||sessionPaused||remaining.length===0} onClick={moveNext}>Next <IconChevronRight size={18}/></Button></div></Surface><Surface className="person-panel"><div className="person-top"><Person contact={selected} size={78}/><h2><button type="button" className="record-text-link" onClick={()=>onOpenContact(selected.id)}>{selected.name}</button></h2><p>{selected.role} at <button type="button" className="record-text-link" onClick={()=>onOpenAccount(selected.companyId||selected.company)}><CompanyLine contact={selected}/></button></p><div className="person-actions"><IconButton label="Call" icon={<IconPhone size={19}/>} disabled={phase!=='idle'||sessionPaused||saving||simulation?.readOnly} onClick={startCall}/><IconButton label="Schedule" icon={<IconCalendar size={19}/>} onClick={()=>setTaskKind('task')}/><IconButton label="Create opportunity" icon={<IconCircleCheck size={19}/>} onClick={()=>setOpportunityOpen(true)}/><IconButton label="Account context" icon={<IconUserCircle size={19}/>} onClick={()=>setDeskTab('context')}/></div></div>{activeEnrollment&&<div className="mb-dialer-sequence"><span>Sequence</span><strong>{activeTemplate?.name} · {activeEnrollment.status}</strong><small>{activeStep?`Next: ${activeStep.title} · ${activeEnrollment.nextDue}`:'No next step'}</small></div>}<div className="person-facts"><InfoPair icon={<IconBuilding size={17}/>} label="Company"><CompanyLine contact={selected}/></InfoPair><InfoPair icon={<IconUserCircle size={17}/>} label="Role">{selected.role}</InfoPair><InfoPair icon={<IconPhone size={17}/>} label="Phone">{selected.phone}</InfoPair><InfoPair icon={<IconMail size={17}/>} label="E-mail">{selected.email}</InfoPair><InfoPair icon={<IconWorld size={17}/>} label="Website"><a href={`https://${selected.website}`} target="_blank" rel="noopener noreferrer">{selected.website}</a></InfoPair><InfoPair icon={<IconFilter size={17}/>} label="Tier"><Pill tone={selected.tier==='A'?'blue':'gray'}>Tier {selected.tier}</Pill></InfoPair><InfoPair icon={<IconClock size={17}/>} label="Status"><Pill tone={selected.status==='Ready'?'gray':'yellow'}>{selected.status}</Pill></InfoPair></div><div className="quick-note"><Textarea rows={3} placeholder="Write a note..." value={notes} onChange={e=>setNotes(e.target.value)}/><div className="quick-note-footer"><span><IconNotes size={18}/> Notes</span><IconButton label="Add note" icon={<IconChevronRight size={18}/>} disabled={saving||simulation?.readOnly} onClick={()=>saveDeskNote('Note added')}/></div></div></Surface></div><div className="dialer-status-note"><IconLock size={14}/> {simulation?'Simulation only. Outcomes and follow-ups stay in the simulated Call Desk.':'Prototype mode: call simulation only. Demo numbers are not real verified leads.'} <span><Keycap>D</Keycap> Call &nbsp;<Keycap>N</Keycap> Next</span></div><OpportunityDialog open={opportunityOpen} onClose={()=>setOpportunityOpen(false)} contact={selected} onSave={onOpportunity} notify={notify}/><ScheduleDialog open={taskKind!==null} onClose={()=>setTaskKind(null)} contact={selected} onSave={onTask} notify={notify} kind={taskKind||'task'}/><CallWrapUpDialog open={phase==='wrap'&&wrapOpen} busy={saving||simulation?.readOnly} onClose={()=>setWrapOpen(false)} contact={selected} answered={wasConnected} disposition={disposition} onDispositionChange={chooseDisposition} qualification={qualification} onQualificationChange={setQualification} note={callMemo} onNoteChange={setCallMemo} scheduleNextCall={makeFollowUp} onScheduleNextCallChange={setMakeFollowUp} nextCallDays={followUpDays} onNextCallDaysChange={setFollowUpDays} nextCallTitle={followUpTitle} onNextCallTitleChange={setFollowUpTitle} autoAdvance={autoAdvance} onAutoAdvanceChange={setAutoAdvance} onSave={saveOutcome}/></div>
}
function SettingsView({notify}:{notify:(s:string)=>void}){
 const [autoAdvance,setAutoAdvance]=useStoredState('mb-auto-advance',true);const [sound,setSound]=useStoredState('mb-sound',false);const [pace,setPace]=useStoredState('mb-pace','Manual');const [confirm,setConfirm]=useState(false);
 return <div className="page-scroll settings-page"><ViewHeader title="Settings"/><Notice tone="info" title="Design and workflow simulation only">Telephony, authentication, and real-world compliance screening are not connected.</Notice><Surface className="settings-surface"><h2>Calling behavior</h2><div className="setting-row"><div><strong>Auto-advance after disposition</strong><p>Move to the next eligible prospect after logging the call.</p></div><Switch checked={autoAdvance} onChange={setAutoAdvance}/></div><div className="setting-row"><div><strong>Sound cues</strong><p>Control future audio notifications. No telephone audio is connected.</p></div><Switch checked={sound} onChange={setSound}/></div><div className="setting-row"><div><strong>Dialing pace</strong><p>Manual waits for your click. Assisted starts the next simulated attempt after an outcome is saved. Neither mode places real calls.</p></div><Segmented value={pace} onChange={v=>{setPace(v);notify('Dialing pace saved for future simulation sessions')}} options={[{value:'Manual',label:'Manual'},{value:'Assisted',label:'Assisted'}]}/></div></Surface><Surface className="settings-surface"><h2>Data and safety</h2><div className="setting-row"><div><strong>Prototype data</strong><p>Contacts, notes, tasks, outcomes, and opportunities are stored in browser localStorage.</p></div><Button onClick={()=>setConfirm(true)}>Reset demo data</Button></div><div className="setting-row"><div><strong>Live dialing</strong><p>Disabled. Real calls require telephony, compliance, authentication, and a verified contact source.</p></div><Pill tone="pink">Not connected</Pill></div></Surface><Modal open={confirm} onClose={()=>setConfirm(false)} title="Reset workspace" icon={<IconAlertCircle size={19}/>} size="sm" footer={<><Button onClick={()=>setConfirm(false)}>Cancel</Button><Button tone="solid" onClick={()=>{localStorage.clear();window.location.reload()}}>Reset everything</Button></>}><p className="muted">This removes all simulated call logs, notes, opportunities, tasks and settings stored by this prototype in your browser.</p></Modal></div>
}
export default function App({ hosted, sendRecordCommand, previewBatchImport }: { hosted?: HostedRecords; sendRecordCommand?: SendRecordCommand; previewBatchImport?: PreviewBatchImport } = {}){
 const connected=Boolean(hosted);
 const readOnly=connected&&!sendRecordCommand;
 const hostedCompany=useCallback((value:string)=>{
  const exact=hosted?.companies.find(company=>company.id===value);
  if(exact)return exact;
  const matches=hosted?.companies.filter(company=>[company.name,...(company.aliases||[])].some(name=>name.trim().toLowerCase()===value.trim().toLowerCase()));
  return matches?.length===1?matches[0]:undefined;
 },[hosted]);
 const [page,setPage]=useState<Page>(()=>connected?(window.location.hash==='#/dialer'?'dialer':isBatchRoute(window.location.hash)?'batches':parseRecordHref(window.location.hash)?'record':parseOpportunityHref(window.location.hash)?'opportunity-detail':window.location.hash==='#/opportunities'?'opportunities':window.location.hash==='#/tasks'?'tasks':window.location.hash==='#/overview'?'overview':'accounts'):window.location.hash.startsWith('#/batches/')?'batches':['#/records','#/sequences'].includes(window.location.hash)?'accounts':parseRecordHref(window.location.hash)?'record':parseOpportunityHref(window.location.hash)?'opportunity-detail':(['overview','analytics','dialer','accounts','batches','opportunities','tasks','design','settings'].includes(window.location.hash.slice(2))?window.location.hash.slice(2) as Page:'overview'));
const [record,setRecord]=useState<RecordLocation|null>(()=>parseRecordHref(window.location.hash));
 useEffect(()=>{
  if(!connected)return;
  const location=parseRecordHref(window.location.hash);
  if(!location){if(!CONNECTED_ROUTES.has(window.location.hash)&&!isBatchRoute(window.location.hash)&&!parseOpportunityHref(window.location.hash))window.history.replaceState(null,'','#/records');return;}
  if(location.kind==='account'){
   const company=hostedCompany(location.id);
   if(company?.id&&company.id!==location.id){
    setRecord({kind:'account',id:company.id});
    window.history.replaceState(null,'',recordHref('account',company.id));
   }
  }
 },[hostedCompany,connected]);
 const [opportunityId,setOpportunityId]=useState<string|null>(()=>parseOpportunityHref(window.location.hash));
 const [localContacts,setContacts]=useStoredState<Contact[]>('mb-contacts',demoContacts,!connected);
 const contacts=hosted?hosted.people:localContacts;
 const simulation=hosted?.simulation;
 const session=simulation?.session;
 const simContacts=useMemo(()=>{
  if(!simulation)return contacts;
  const suppressed=new Set(simulation.suppressedIds);
  return contacts.map(contact=>({...contact,status:contact.status==='Do not call'||suppressed.has(contact.id)
   ?'Do not call' as const:contact.simulationReady?'Ready' as const:'Needs review' as const}));
 },[contacts,simulation]);
 const [localActivities,setActivities]=useStoredState<Activity[]>('mb-activity',seedActivity,!connected);
 const activities=hosted?hosted.activities:localActivities;
 const [localTasks,setTasks]=useStoredState<Task[]>('mb-tasks',seedTasks,!connected);
 const tasks=hosted?hosted.tasks:localTasks;
 const [localOpportunities,setOpportunities]=useStoredState<Opportunity[]>('mb-opportunities',seedOpportunities,!connected);
 const opportunities=hosted?hosted.opportunities:localOpportunities;
 const [sequenceTemplates,setSequenceTemplates]=useStoredState<SequenceTemplate[]>('mb-sequence-templates-v1',connected?[]:STARTER_SEQUENCES,!connected);
 const [enrollments,setEnrollments]=useStoredState<SequenceEnrollment[]>('mb-sequence-enrollments-v1',[],!connected);
 const [localRecordLists,setRecordLists]=useStoredState<RecordList[]>('mb-record-lists',[],!connected);
 const recordLists=hosted?hosted.lists:localRecordLists;
 const [localSavedCompanies,setSavedCompanies]=useStoredState<CompanyRecord[]>('mb-companies-v1',[],!connected);
 const savedCompanies=hosted?hosted.companies:localSavedCompanies;
 const [recordsTab,setRecordsTab]=useState<'companies'|'people'>('companies');
 const [recordStartTab,setRecordStartTab]=useState<'overview'|'sequences'>('overview');
 useEffect(()=>{if(window.location.hash==='#/sequences')window.history.replaceState(null,'','#/records')},[]);
 const [calls,setCalls]=useStoredState<number>('mb-call-count',0,!connected);
 const [connections,setConnections]=useStoredState<number>('mb-connections',0,!connected);
 const [selectedBatch,setSelectedBatch]=useStoredState<string>('mb-batch',hosted?.batches.find(batch=>batch.id===session?.batchId)?.name||hosted?.batches[0]?.name||(connected?'':'Agency expansion'),!connected);
 const [localCallingBatches,setCallingBatches]=useStoredState<CallingBatch[]>('mb-calling-batches-v1',connected?[]:seedCallingBatches(contacts),!connected);
 const callingBatches=hosted?hosted.batches:localCallingBatches;
 const [openedBatchId,setOpenedBatchId]=useState<string|null>(()=>{const m=window.location.hash.match(/^#\/batches\/([^/]+)$/);return m?decodeURIComponent(m[1]):null});
 const batchContactIds=membersOfBatch(selectedBatch,callingBatches,contacts).map(c=>c.id);
 const batchNames=callingBatches.map(b=>b.name);
 const selectedBatchId=callingBatches.find(batch=>batch.name===selectedBatch)?.id;
 const [selectedId,setSelectedId]=useState(session?.selectedId||'c1');const [localPhase,setPhase]=useState<CallPhase>('idle');
 const phase=connected?session?.attempt?.phase||'idle':localPhase;
 const attemptPersonId=session?.attempt?.contactId;
 const deskBatchIds=attemptPersonId&&!batchContactIds.includes(attemptPersonId)?[...batchContactIds,attemptPersonId]:batchContactIds;
 const deskContacts=attemptPersonId&&!simContacts.some(person=>person.id===attemptPersonId)
  ?[...simContacts,{id:attemptPersonId,name:'Unavailable person',role:'',company:'',phone:'',status:'Do not call',domain:'',email:'',website:'',city:'',tier:'B',initials:'—',avatar:'',brandColor:'#222',signal:'',pain:'',lastTouch:'',batch:'',notes:''} satisfies Contact]
  :simContacts;
 useEffect(()=>{setEnrollments(current=>{let changed=false;const safe=current.map(item=>{const c=contacts.find(c=>c.id===item.contactId);if(c?.status==='Do not call'&&['active','paused'].includes(item.status)){changed=true;return exitEnrollment(item,'exited','Do not call')}return item});return changed?safe:current})},[contacts,setEnrollments]);
 const [focusedOpportunityId,setFocusedOpportunityId]=useState<string|null>(null);
 const [toast,setToast]=useState('');const [palette,setPalette]=useState(false);const [paletteSearch,setPaletteSearch]=useState('');const [opportunityContact,setOpportunityContact]=useState<string|null>(null);
 const notify=useCallback((message:string)=>setToast(message),[]);
 const runSimulation=async(action:string,data:Record<string,unknown>={})=>{
  if(!sendRecordCommand)throw Error('The workspace is read-only.');
  if(action==='begin')await sendRecordCommand({method:'POST',path:'simulation',data:{action,...data}});
  else if(session)await sendRecordCommand({method:'PATCH',path:'simulation/'+encodeURIComponent(session.id),data:{action,...data}});
  else throw Error('Start a simulation session first.');
 };
 const addActivity=useCallback((activity:Activity)=>setActivities(as=>[activity,...as]),[setActivities]);
 const addTask=useCallback((task:Task)=>{setTasks(ts=>[task,...ts]);addActivity({id:uid(),contactId:task.contactId,type:'task',title:'Next action created',detail:`${task.title} · ${byDate(task.due)}`,time:new Date().toISOString()})},[setTasks,addActivity]);
 const onCallWrapUp=useCallback((command:CallWrapUpCommand)=>{
  const result=createCallWrapUp(command,dispositions,uid,new Date().toISOString());
  setActivities(as=>[result.activity,...(result.task?[{id:uid(),contactId:command.contactId,type:'task' as const,title:'Follow-up scheduled',detail:`${result.task.title} · ${byDate(result.task.due)}`,time:new Date().toISOString()}]:[]),...as]);
  if(result.task)setTasks(ts=>[result.task!,...ts]);
  setContacts(cs=>cs.map(c=>{if(c.id!==command.contactId)return c;const mayReclassify=!c.buyerStage||['Prospecting','Engaged','Qualified','Unqualified'].includes(c.buyerStage);return {...c,lastTouch:result.changes.lastTouch,status:result.changes.status,...(mayReclassify&&result.changes.buyerStage?{buyerStage:result.changes.buyerStage}:{})};}));
  setEnrollments(items=>sequenceAfterLoggedCall(items,sequenceTemplates,contacts.find(c=>c.id===command.contactId),command.dispositionId,!!result.task,result.activity.time));
 },[setActivities,setTasks,setContacts,setEnrollments,sequenceTemplates,contacts]);
 const enrollProspect=(templateId:string,contactId:string)=>{const t=sequenceTemplates.find(x=>x.id===templateId);const c=contacts.find(x=>x.id===contactId);if(!t||!c){notify('Select a valid prospect');return}try{const entry=enrollContact(t,c,enrollments);setEnrollments(items=>[entry,...items]);addActivity({id:uid(),contactId,type:'task',title:'Enrolled in sequence',detail:t.name,time:new Date().toISOString()});notify(`${c.name} enrolled`)}catch(err){notify(err instanceof Error?err.message:'Could not enroll prospect')}};
 const patchEnrollment=(id:string,changes:Partial<SequenceEnrollment>)=>{const prev=enrollments.find(e=>e.id===id);setEnrollments(items=>items.map(item=>item.id===id?{...item,...changes}:item));if(prev&&(changes.status&&changes.status!==prev.status||changes.linkedInConnected===true&&!prev.linkedInConnected)){addActivity({id:uid(),contactId:prev.contactId,type:'note',title:changes.linkedInConnected?'LinkedIn connection confirmed':'Sequence status changed',detail:changes.linkedInConnected?'Connection accepted (manually recorded)':`${prev.status} → ${changes.status}`,time:new Date().toISOString()})}};
 const advanceSequence=(id:string,action:'done'|'skipped',note:string)=>{const e=enrollments.find(x=>x.id===id);const t=sequenceTemplates.find(x=>x.id===e?.templateId);if(!e||!t)return;try{const next=advanceEnrollment(e,t,action,note);setEnrollments(items=>items.map(item=>item.id===id?next:item));const event=next.history.at(-1);if(event)addActivity({id:uid(),contactId:e.contactId,type:event.channel==='task'?'task':'note',title:`Sequence: ${event.title} · ${action}`,detail:note||`Manual ${event.channel} step`,time:new Date().toISOString()});notify(next.status==='completed'?'Sequence completed':`Step ${action}`)}catch(err){notify(err instanceof Error?err.message:'Step could not be logged')}};
 const sequenceDue=dueSequenceSteps(enrollments,sequenceTemplates,contacts,today());
 const toggleLocalTask=useCallback((id:string)=>{
  const item=tasks.find(t=>t.id===id);if(!item)return;
  setTasks(ts=>ts.map(t=>t.id===id?{...t,done:!t.done}:t));
  addActivity({id:uid(),contactId:item.contactId,type:'task',title:item.done?'Action reopened':'Action completed',detail:item.title,time:new Date().toISOString()});
 },[tasks,setTasks,addActivity]);
 const addOpportunity=useCallback((opportunity:Opportunity)=>{setOpportunities(os=>[opportunity,...os]);addActivity({id:uid(),contactId:opportunity.contactId,type:'opportunity',title:'Opportunity created',detail:`${opportunity.name} · ${currency(opportunity.amount)}${opportunity.revenueType==='Retainer'?'/mo':''}`,time:new Date().toISOString()});notify('Opportunity created')},[setOpportunities,addActivity,notify]);
 const onAddToList=useCallback((listId:string,ids:string[])=>{if(sendRecordCommand)return sendRecordCommand({method:'PATCH',path:'lists/'+encodeURIComponent(listId),data:{action:'add',personIds:ids}}).then(()=>notify('Records added to list'));setRecordLists(current=>addIdsToList(current,listId,ids));notify(`${ids.length} ${ids.length===1?'record':'records'} added to list`)},[setRecordLists,notify,sendRecordCommand]);
 const onCreateList=useCallback((name:string,ids:string[])=>{if(!validListName(name,recordLists)){notify('Choose a unique list name');return}if(sendRecordCommand)return sendRecordCommand({method:'POST',path:'lists',data:{name,personIds:ids}}).then(()=>notify('List created'));const created:RecordList={id:`list-${uid()}`,name:name.trim(),contactIds:[...new Set(ids)],createdAt:new Date().toISOString()};setRecordLists(current=>[...current,created]);notify(`${created.name} created`)},[recordLists,setRecordLists,notify,sendRecordCommand]);
 const onRenameList=(id:string,name:string)=>{if(!validListName(name,recordLists,id)){notify('Choose a unique list name');return}if(sendRecordCommand)return sendRecordCommand({method:'PATCH',path:'lists/'+encodeURIComponent(id),data:{action:'rename',name}}).then(()=>notify('List renamed'));setRecordLists(ls=>ls.map(l=>l.id===id?{...l,name:name.trim()}:l));notify('List renamed')};
 const onDeleteList=(id:string)=>{if(sendRecordCommand)return sendRecordCommand({method:'PATCH',path:'lists/'+encodeURIComponent(id),data:{action:'archive'}}).then(()=>notify('List archived'));setRecordLists(ls=>ls.filter(l=>l.id!==id));notify('List deleted')};
 const onRemoveFromList=(id:string,ids:string[])=>{if(sendRecordCommand)return sendRecordCommand({method:'PATCH',path:'lists/'+encodeURIComponent(id),data:{action:'remove',personIds:ids}}).then(()=>notify('Records removed from list'));setRecordLists(ls=>removeIdsFromList(ls,id,ids));notify('Records removed from list')};
 const updateDeal=useCallback((id:string,patch:Partial<Opportunity>,activityLabel?:string)=>{
  const previous=opportunities.find(o=>o.id===id);if(!previous)return;
  const oldStage=canonicalOpportunityStage(previous.stage);const newStage=patch.stage?canonicalOpportunityStage(patch.stage):oldStage;
  const changed=oldStage!==newStage;const now=new Date().toISOString();
  setOpportunities(deals=>deals.map(deal=>deal.id===id?{...deal,...patch,...(changed?{stageChangedAt:now,stageHistory:[...(deal.stageHistory||[]),{stage:newStage,time:now,label:`Stage changed: ${oldStage} → ${newStage}` }]}:{})}:deal));
  if(activityLabel)addActivity({id:uid(),contactId:previous.contactId,type:'opportunity',title:activityLabel,detail:previous.name,time:now});
 },[opportunities,setOpportunities,addActivity]);
 const selectBatch=(b:string)=>{setSelectedBatch(b);const members=membersOfBatch(b,callingBatches,contacts);const first=members.find(c=>c.status==='Ready'&&!!c.phone.trim())||members[0];if(first)setSelectedId(first.id)};
 const openBatch=(id:string|null)=>{setOpenedBatchId(id);setPage('batches');window.location.hash=id?`/batches/${encodeURIComponent(id)}`:'/batches'};
 const updateHostedBatch=async(id:string,action:'add'|'remove'|'archive',personIds?:string[])=>{
  await sendRecordCommand?.({method:'PATCH',path:'batches/'+encodeURIComponent(id),data:{action,personIds}});
 };
 const newBatch=(name:string):string|null|Promise<string>=>{const trimmed=name.trim();if(!uniqueBatchName(trimmed,callingBatches)){notify('Choose a unique batch name');return null}if(sendRecordCommand)return sendRecordCommand({method:'POST',path:'batches',data:{name:trimmed}}).then(result=>{notify('Batch created');return result.id});const id=`batch-${uid()}`;setCallingBatches(items=>[...items,{id,name:trimmed,contactIds:[],createdAt:new Date().toISOString()}]);notify('Batch created');return id};
 const addBatchMembers=(id:string,ids:string[])=>{if(sendRecordCommand)return updateHostedBatch(id,'add',ids).then(()=>notify(`${ids.length} added to batch`));setCallingBatches(items=>items.map(batch=>batch.id===id?{...batch,contactIds:[...new Set([...batch.contactIds,...ids])]}:batch));notify(`${ids.length} added to batch`)};
 const removeBatchMember=(id:string,contactId:string)=>{if(sendRecordCommand)return updateHostedBatch(id,'remove',[contactId]).then(()=>notify('Removed from batch; CRM record preserved'));setCallingBatches(items=>items.map(b=>b.id===id?{...b,contactIds:b.contactIds.filter(x=>x!==contactId)}:b));notify('Removed from batch; CRM record preserved')};
 const deleteBatch=(id:string)=>{if(sendRecordCommand)return updateHostedBatch(id,'archive').then(()=>notify('Batch archived'));const b=callingBatches.find(b=>b.id===id);if(!b)return;setCallingBatches(items=>items.filter(x=>x.id!==id));if(selectedBatch===b.name){const next=callingBatches.find(x=>x.id!==id);setSelectedBatch(next?.name||'')}notify('Batch deleted; people and call history preserved')};
 const reviewForBatch=(id:string)=>{
  if(sendRecordCommand&&openedBatchId)return sendRecordCommand({method:'PATCH',path:'batches/'+encodeURIComponent(openedBatchId),data:{action:'review',personId:id}}).then(()=>notify('Contact marked ready for simulation'));
  const current=contacts.find(c=>c.id===id);if(!current)return;
  try{const updated=reviewContactForCalling(current);setContacts(items=>items.map(c=>c.id===id?updated:c));notify('Contact marked ready')}catch(e){notify(e instanceof Error?e.message:'Cannot mark contact ready')}
 };
 const commitHostedBatchImport=sendRecordCommand?async(draftId:string,reviewed:boolean,acceptSkipped:boolean)=>{
  const result=await sendRecordCommand({method:'PATCH',path:'batch-imports/'+encodeURIComponent(draftId),data:{reviewed,acceptSkipped}});
  if(result.counts)notify(`${result.counts.newCount} imported · ${result.counts.existingCount} linked`);
  openBatch(result.id);
 }:undefined;
 const importBatchContacts=(id:string|null,name:string,rows:ImportRow[],reviewed:boolean,source:string)=>{
  const existing=id?callingBatches.find(b=>b.id===id):null;
  if(id&&!existing){notify('Batch no longer exists');return false}
  const trimmed=(existing?.name||name).trim();if(!id&&!uniqueBatchName(trimmed,callingBatches)){notify('A batch with that name already exists. Open it to append contacts.');return false}
  const plan=planCallingImport(rows,contacts,trimmed,reviewed,()=>`c-${uid()}`);
  const batchId=id||`batch-${uid()}`;
  if(plan.newContacts.length)setContacts(items=>[...items,...plan.newContacts]);
  setCallingBatches(items=>id?items.map(b=>b.id===id?{...b,contactIds:[...new Set([...b.contactIds,...plan.linkedIds])],source}:b):[...items,{id:batchId,name:trimmed,contactIds:plan.linkedIds,createdAt:new Date().toISOString(),source}]);
  notify(`${plan.newCount} imported · ${plan.existingCount} linked${plan.duplicateCount?` · ${plan.duplicateCount} duplicates skipped`:''}`);
  openBatch(batchId);
  return true;
 };
 const switchSimulationBatch=async(name:string,personId?:string)=>{
  const batch=callingBatches.find(item=>item.name===name);
  if(!batch)return;
  if(session?.attempt){notify('Finish the active simulated call before switching batches.');return;}
  if(session&&session.batchId!==batch.id)await runSimulation('stop');
  else if(session&&personId&&session.selectedId!==personId)await runSimulation('select',{contactId:personId});
  setSelectedBatch(name);
  if(personId)setSelectedId(personId);
 };
 const dialBatch=(name:string)=>{
  const group=membersOfBatch(name,callingBatches,simContacts);const callable=group.find(c=>c.status==='Ready'&&!!c.phone.trim());
  if(!callable){notify('Review at least one contact with a phone number before dialing');return}
  if(connected){void switchSimulationBatch(name,callable.id).then(()=>navigate('dialer')).catch(error=>notify(error.message));return;}
  setSelectedBatch(name);setSelectedId(callable.id);setPhase('idle');navigate('dialer')
 };
 const navigate=(p:Page)=>{if(connected&&!CONNECTED_PAGES.has(p)){notify('This workflow is not connected in the workspace preview.');return}if(p==='batches')setOpenedBatchId(null);if(p==='accounts')setRecordStartTab('overview');if(page==='dialer'&&p!=='dialer'&&phase!=='idle'){notify('Finish and log the active call before leaving the call desk');return}setRecord(null);setPage(p);setPalette(false);if(p!=='record')window.location.hash=p==='accounts'?'/records':`/${p}`};
const openRecord=(kind:RecordKind,id:string,startingTab:'overview'|'sequences'='overview')=>{setRecordStartTab(startingTab);setRecordsTab(kind==='contact'?'people':'companies');if(page==='dialer'&&phase!=='idle'){notify('Finish and log the active call before leaving the call desk');return}setRecord({kind,id});setPage('record');setPalette(false);window.location.hash=recordHref(kind,id).slice(1)};
const openOpportunity=(id:string)=>{if(page==='dialer'&&phase!=='idle'){notify('Finish and log the active call before leaving the call desk');return}setOpportunityId(id);setRecord(null);setPage('opportunity-detail');setPalette(false);window.location.hash=opportunityHref(id).slice(1)};
 const openDialerContact=(id:string)=>{const selected=contacts.find(c=>c.id===id);if(!selected)return;const mapped=callingBatches.find(b=>b.contactIds.includes(id));if(connected){if(!mapped){notify('Add this person to a calling batch first.');return;}void switchSimulationBatch(mapped.name,id).then(()=>navigate('dialer')).catch(error=>notify(error.message));return;}setSelectedBatch(mapped?.name||selected.batch);setSelectedId(id);setPhase('idle');navigate('dialer')};
 const selectContact=(id:string)=>openRecord('contact',id);
const selectAccount=(company:string)=>{if(!connected){openRecord('account',company);return;}const matched=hostedCompany(company);if(matched)openRecord('account',matched.id);else notify('Open the exact company from Records.');};
 const startFromDashboard=()=>{if(connected){navigate('dialer');return;}const selected=contacts.find(c=>c.id===selectedId);const next=selected&&selected.status==='Ready'&&batchContactIds.includes(selected.id)?selected:contacts.find(c=>c.status==='Ready'&&batchContactIds.includes(c.id));if(!next){notify('No verified callable contacts in this batch');navigate('dialer');return}setSelectedId(next.id);setPhase('idle');navigate('dialer');notify('Select Start session or Call to simulate dialing')};
 useEffect(()=>{const onHashChange=()=>{if(page==='dialer'&&phase!=='idle'&&window.location.hash!=='#/dialer'){window.history.replaceState(null,'','#/dialer');notify('Finish and log the active call before leaving the call desk');return}if(connected&&!CONNECTED_ROUTES.has(window.location.hash)&&!isBatchRoute(window.location.hash)&&!parseRecordHref(window.location.hash)&&!parseOpportunityHref(window.location.hash)){window.history.replaceState(null,'','#/records');setRecord(null);setPage('accounts');return}const nextOpportunity=parseOpportunityHref(window.location.hash);if(nextOpportunity){setOpportunityId(nextOpportunity);setRecord(null);setPage('opportunity-detail');return}const nextRecord=parseRecordHref(window.location.hash);if(nextRecord){if(connected&&nextRecord.kind==='account'){const company=hostedCompany(nextRecord.id);if(company){nextRecord.id=company.id;window.history.replaceState(null,'',recordHref('account',company.id));}}setRecordsTab(nextRecord.kind==='contact'?'people':'companies');setRecord(nextRecord);setPage('record');return}const id=window.location.hash.slice(2);if(id.startsWith('batches/')){setOpenedBatchId(decodeURIComponent(id.slice('batches/'.length)));setRecord(null);setPage('batches');return}if(id==='batches')setOpenedBatchId(null);if(id==='records'||id==='sequences'){if(id==='sequences')window.history.replaceState(null,'','#/records');setRecord(null);setOpportunityId(null);setRecordsTab('people');setPage('accounts');return}if(['overview','analytics','dialer','accounts','batches','opportunities','tasks','design','settings'].includes(id)){setRecord(null);setOpportunityId(null);setPage(id as Page)}else{setRecord(null);setPage('overview')}};window.addEventListener('hashchange',onHashChange);return()=>window.removeEventListener('hashchange',onHashChange)},[page,phase,notify,hostedCompany,connected]);
useEffect(()=>{const handle=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setPalette(v=>!v)}if(e.key==='Escape')setPalette(false)};document.addEventListener('keydown',handle);return()=>document.removeEventListener('keydown',handle)},[]);
 useEffect(()=>{const onCreate=(e:Event)=>{const c=(e as CustomEvent).detail?.contactId;if(c&&!readOnly)setOpportunityContact(c)};window.addEventListener('mb-opportunity',onCreate);return()=>window.removeEventListener('mb-opportunity',onCreate)},[readOnly]);
 const updateHostedOpportunity=sendRecordCommand?async(id:string,changes:Partial<Opportunity>,taskTitle?:string)=>{
  await sendRecordCommand({method:'PATCH',path:'opportunities/'+encodeURIComponent(id),data:{...changes,taskTitle}});
 }:undefined;
 const createOpportunity=sendRecordCommand?async(deal:Opportunity)=>{
  const {contactId,name,revenueType,amount,stage,closeDate,nextAction,nextActionDate}=deal;
  await sendRecordCommand({method:'POST',path:'opportunities',data:{contactId,name,revenueType,amount,stage,closeDate,nextAction,nextActionDate}});
  notify('Opportunity created');
 }:addOpportunity;
 const saveActivityLog=sendRecordCommand?async(activity:Activity)=>{
  await sendRecordCommand({method:'POST',path:'activities',data:{...recordLinks(activity.contactId,activity.companyId,activity.accountName),title:activity.title,detail:activity.detail,type:activity.type}});
 }:addActivity;
 const patchTaskPriority=sendRecordCommand?async(id:string,priority:TaskPriority)=>{
  await sendRecordCommand({method:'PATCH',path:'tasks/'+encodeURIComponent(id),data:{priority}});
 }:(id:string,priority:TaskPriority)=>setTasks(items=>items.map(item=>item.id===id?{...item,priority}:item));
 const archiveTask=sendRecordCommand?async(id:string)=>{
  await sendRecordCommand({method:'PATCH',path:'tasks/'+encodeURIComponent(id),data:{archive:true}});
 }:(id:string)=>setTasks(items=>items.filter(item=>item.id!==id));
 const hostedCompanies=hosted?.companies.filter(company=>[company.name,company.domain].some(value=>value.toLowerCase().includes(paletteSearch.trim().toLowerCase()))).slice(0,8);
 const editCompany=sendRecordCommand?async(id:string,record:Partial<CompanyRecord>&{signal?:string})=>{
  const {name,domain,city,countryCode,timeZone,industry,tier,signal}=record;
  await sendRecordCommand({method:'PATCH',path:'companies/'+encodeURIComponent(id),data:{name,domain,city,countryCode,timeZone,industry,tier,signal}});
 }:undefined;
 const createCompany=sendRecordCommand?async(record:CompanyRecord)=>{
  const {name,domain,city,countryCode,timeZone,industry,tier}=record;
  const saved=await sendRecordCommand({method:'POST',path:'companies',data:{name,domain,city,countryCode,timeZone,industry,tier}});
  return saved.id;
 }:undefined;
 const createPerson=sendRecordCommand?async(contact:Contact)=>{
  const {companyId,name,role,email,phone,city,countryCode,timeZone,status}=contact;
  await sendRecordCommand({method:'POST',path:'people',data:{companyId,name,role,email,phone,city,countryCode,timeZone,status}});
 }:undefined;
 const editPerson=sendRecordCommand?async(id:string,contact:Partial<Contact>)=>{
  const {name,role,email,phone,city,countryCode,timeZone,linkedin}=contact;
  await sendRecordCommand({method:'PATCH',path:'people/'+encodeURIComponent(id),data:{name,role,email,phone,city,countryCode,timeZone,linkedin}});
 }:undefined;
 const recordLinks=(contactId:string,companyId?:string,accountName?:string)=>{
  const person=contacts.find(contact=>contact.id===contactId);
  return record?.kind==='account'?{companyId:record.id}:{companyId:companyId||person?.companyId||(accountName?hostedCompany(accountName)?.id:undefined),contactId};
 };
 const saveRecordNote=sendRecordCommand?async(activity:Activity)=>{
  await sendRecordCommand({method:'POST',path:'notes',data:{...recordLinks(activity.contactId),text:activity.detail}});
 }:addActivity;
 const saveRecordTask=sendRecordCommand?async(task:Task)=>{
  await sendRecordCommand({method:'POST',path:'tasks',data:{...recordLinks(task.contactId,task.companyId,task.accountName),title:task.title,due:task.due,priority:task.priority}});
 }:addTask;
 const toggleRecordTask=sendRecordCommand?async(id:string)=>{
  const task=tasks.find(item=>item.id===id);
  if(task)await sendRecordCommand({method:'PATCH',path:'tasks/'+encodeURIComponent(id),data:{done:!task.done}});
 }:toggleLocalTask;
 const toggleTask=(id:string)=>{if(!readOnly)void Promise.resolve(toggleRecordTask(id)).catch((error:unknown)=>notify(error instanceof Error?error.message:"Could not update the task."))};
 const matchedPages=(Object.keys(PAGE_NAMES) as Page[]).filter(p=>p!=='record'&&p!=='opportunity-detail'&&PAGE_NAMES[p].toLowerCase().includes(paletteSearch.toLowerCase()));const matched=searchCrm(contacts,tasks,opportunities,paletteSearch);
 return <div className="app-shell"><SideNav page={page} onNavigate={navigate} onSearch={()=>setPalette(true)}/><main className={`workspace-shell ${page==='dialer'?'workspace-dialer':''} ${page==='opportunity-detail'?'workspace-opportunity-record':''}`}><div className="app-context-header"><div className="app-breadcrumb"><span>Madebeam</span><IconChevronRight size={14}/><strong>{PAGE_NAMES[page]}</strong></div><div className="context-header-right"><span className="demo-mode"><span/> {connected?(readOnly?'Read-only workspace preview':'Connected workspace preview'):'Prototype workspace'}</span><button className="command-trigger" type="button" onClick={()=>setPalette(true)} title="Search workspace"><IconSearch size={16}/> <span>Search</span><Keycap>⌘ K</Keycap></button></div></div>{page==='overview'&&<Dashboard contacts={contacts} calls={summarizeCallActivity(activities).dials} connections={summarizeCallActivity(activities).connections} activities={activities} tasks={tasks} opportunities={opportunities} selectedBatch={selectedBatch} batchContactIds={batchContactIds} onNavigate={navigate} onSelectBatch={selectBatch} onStart={startFromDashboard} onOpenContact={selectContact} onToggleTask={toggleTask}/>}  {page==='analytics'&&<AnalyticsPage enrollments={enrollments} contacts={contacts} activities={activities} opportunities={opportunities} onOpenCallDesk={()=>navigate('dialer')} onOpenPipeline={()=>navigate('opportunities')}/>} {page==='dialer'&&(deskContacts.some(contact=>deskBatchIds.includes(contact.id))?<Dialer simulation={connected?{session:session||null,batchId:selectedBatchId,run:runSimulation,readOnly}:undefined} onSaveLinkedIn={editPerson?((id,url)=>editPerson(id,{linkedin:url})):undefined} sequenceTemplates={sequenceTemplates} enrollments={enrollments} contacts={deskContacts} setContacts={setContacts} activities={simulation?[...simulation.activities,...activities]:activities} onActivity={readOnly?()=>{throw Error('The workspace is read-only.')}:saveRecordNote} tasks={simulation?[...simulation.tasks,...tasks]:tasks} onTask={readOnly?()=>{throw Error('The workspace is read-only.')}:saveRecordTask} onOpportunity={readOnly?()=>{throw Error('The workspace is read-only.')}:createOpportunity} onWrapUp={onCallWrapUp} selectedBatch={selectedBatch} batchContactIds={deskBatchIds} batchNames={batchNames} onSelectBatch={connected?switchSimulationBatch:selectBatch} phase={phase} setPhase={setPhase} calls={calls} setCalls={setCalls} connections={connections} setConnections={setConnections} selectedId={session?.attempt?.contactId||session?.selectedId||selectedId} setSelectedId={setSelectedId} notify={notify} onNavigate={navigate} onOpenContact={selectContact} onOpenAccount={selectAccount}/>:<EmptyState title="No people in this batch" description="Add reviewed people to a calling batch to start a simulation." action={<Button onClick={()=>navigate('batches')}>Open Calling Batches</Button>}/>)} {page==='accounts'&&<RecordsPage readOnly={readOnly} hosted={connected} onCreateHostedCompany={createCompany} onCreateHostedPerson={createPerson} initialTab={recordsTab} onTabChange={setRecordsTab} contacts={contacts} setContacts={setContacts} savedCompanies={savedCompanies} setSavedCompanies={setSavedCompanies} activities={activities} tasks={tasks} opportunities={opportunities} templates={sequenceTemplates} enrollments={enrollments} lists={recordLists} onOpenPerson={selectContact} onOpenCompany={selectAccount} notify={notify} onAddToList={onAddToList} onCreateList={onCreateList} onRenameList={onRenameList} onDeleteList={onDeleteList} onRemoveFromList={onRemoveFromList}/>} {page==='record'&&record&&<RecordDetail readOnly={readOnly} hosted={connected} sequenceTemplates={sequenceTemplates} enrollments={enrollments} onEnrollSequence={enrollProspect} onPatchEnrollment={patchEnrollment} onAdvanceSequence={advanceSequence} initialTab={recordStartTab} savedCompanies={savedCompanies} onUpdateCompany={editCompany||((id,updates)=>setSavedCompanies(items=>items.map(c=>c.id===id?{...c,...updates}:c)))} kind={record.kind} recordId={record.id} contacts={contacts} activities={activities} tasks={tasks} opportunities={opportunities} onBack={()=>navigate('accounts')} onOpenRecord={openRecord} onDial={openDialerContact} onUpdateContacts={(ids,updates)=>{if(editCompany&&editPerson){if(record.kind==='account')return editCompany(record.id,{...updates,name:updates.company});if(ids.length!==1)throw Error('Choose one person to edit.');return editPerson(ids[0],updates);}const original=contacts.find(c=>ids.includes(c.id));if(record.kind==='account'&&original){setSavedCompanies(items=>items.map(item=>item.name.toLowerCase()===original.company.toLowerCase()?{...item,...(updates.company?{name:updates.company}:{}),...(updates.domain?{domain:updates.domain}:{}),...(updates.city?{city:updates.city}:{}),...(updates.countryCode?{countryCode:updates.countryCode}:{}),...(updates.timeZone?{timeZone:updates.timeZone}:{}),...(updates.industry?{industry:updates.industry}:{}),...(updates.tier?{tier:updates.tier}:{})}:item));}if(record.kind==='account'&&original&&updates.company&&updates.company!==original.company){setTasks(items=>items.map(t=>t.accountName===original.company?{...t,accountName:updates.company}:t));setActivities(items=>items.map(a=>a.accountName===original.company?{...a,accountName:updates.company}:a))}setContacts(cs=>cs.map(c=>ids.includes(c.id)?{...c,...updates}:c))}} onAddContact={createPerson||(c=>setContacts(cs=>[...cs,c]))} onAddActivity={saveRecordNote} onAddTask={saveRecordTask} onToggleTask={toggleRecordTask} onNewOpportunity={setOpportunityContact} onOpenOpportunity={openOpportunity} lists={recordLists} onAddToList={onAddToList} onCreateList={onCreateList} notify={notify}/>} {page==='batches'&&<CallingBatchesPage hosted={connected} readOnly={readOnly} onPreviewImport={previewBatchImport} onCommitImport={commitHostedBatchImport} contacts={simContacts} activities={simulation?[...simulation.activities,...activities]:activities} batches={callingBatches} openedId={openedBatchId} selectedBatch={selectedBatch} onOpen={openBatch} onCreate={newBatch} onImport={importBatchContacts} onAddMembers={addBatchMembers} onRemoveMember={removeBatchMember} onDelete={deleteBatch} onReview={reviewForBatch} onDial={dialBatch} onOpenPerson={selectContact} notify={notify}/>} {page==='opportunities'&&<Opportunities hosted={connected} readOnly={readOnly} onUpdateHosted={updateHostedOpportunity} contacts={contacts} opportunities={opportunities} setOpportunities={setOpportunities} tasks={tasks} onAddTask={addTask} onToggleTask={toggleTask} onAddActivity={addActivity} focusOpportunityId={focusedOpportunityId} onFocusCleared={()=>setFocusedOpportunityId(null)} onOpenAccount={selectAccount} onOpenContact={selectContact} onOpenOpportunity={openOpportunity} notify={notify}/>} {page==='opportunity-detail'&&<OpportunityRecord hosted={connected} readOnly={readOnly} onUpdateHosted={updateHostedOpportunity} opportunity={opportunities.find(o=>o.id===opportunityId)} contacts={contacts} activities={activities} tasks={tasks} onBack={()=>navigate('opportunities')} onOpenAccount={selectAccount} onUpdate={updateDeal} onAddTask={addTask} notify={notify}/>} {page==='tasks'&&<TasksActivityPage readOnly={readOnly} companies={hosted?.companies} sequenceDue={sequenceDue} onOpenSequenceContact={id=>openRecord('contact',id,'sequences')} onSequenceCall={openDialerContact} contacts={contacts} tasks={tasks} activities={activities} onAddTask={saveRecordTask} onAddActivity={saveActivityLog} onToggleTask={toggleRecordTask} onChangePriority={patchTaskPriority} onDeleteTask={archiveTask} onOpenContact={selectContact} onOpenAccount={selectAccount} notify={notify}/>} {page==='design'&&<DesignSystemPage notify={notify}/>} {page==='settings'&&<SettingsView notify={notify}/>}</main><Toast message={toast} onDismiss={()=>setToast('')}/><Modal open={palette} onClose={()=>setPalette(false)} title="Search workspace" icon={<IconSearch size={19}/>} size="sm"><div className="command-palette"><SearchInput value={paletteSearch} onChange={setPaletteSearch} placeholder="Search pages, accounts, people, deals, tasks..."/>
 <div className="palette-group"><span>Pages</span>{matchedPages.slice(0,4).map(p=><button key={p} onClick={()=>navigate(p)}><IconLayoutGrid size={17}/>{PAGE_NAMES[p]}<IconArrowRight size={16}/></button>)}</div>
 {(hostedCompanies?.length||(!connected&&matched.accounts.length))?<div className="palette-group"><span>Companies</span>{(hostedCompanies||matched.accounts.map(name=>({id:name,name}))).map(company=><button key={company.id} onClick={()=>selectAccount(company.id)}><IconAccounts size={18}/>{company.name}<IconArrowRight size={16}/></button>)}</div>:null}
 {matched.people.length>0&&<div className="palette-group"><span>Contacts</span>{matched.people.map(c=><button key={c.id} onClick={()=>selectContact(c.id)}><Person contact={c} size={29}/>{c.name}<small>{c.company}</small><IconArrowRight size={16}/></button>)}</div>}
 {matched.deals.length>0&&<div className="palette-group"><span>Opportunities</span>{matched.deals.map(o=><button key={o.id} onClick={()=>{if(page==='dialer'&&phase!=='idle'){notify('Log the current call before leaving');return}openOpportunity(o.id)}}><IconBriefcase size={18}/>{o.name}<small>{o.stage}</small><IconArrowRight size={16}/></button>)}</div>}
 {matched.actions.length>0&&<div className="palette-group"><span>Next actions</span>{matched.actions.map(t=><button key={t.id} onClick={()=>selectContact(t.contactId)}><IconCalendar size={18}/>{t.title}<small>{byDate(t.due)}</small><IconArrowRight size={16}/></button>)}</div>}
 {!matchedPages.length&&!(hostedCompanies?.length??matched.accounts.length)&&!matched.people.length&&!matched.deals.length&&!matched.actions.length&&<div className="mb-palette-empty">No matching records found.</div>}
 </div></Modal><OpportunityDialog open={!!opportunityContact} onClose={()=>setOpportunityContact(null)} contact={contacts.find(c=>c.id===opportunityContact)||contacts[0]} onSave={createOpportunity} notify={notify}/></div>
}
