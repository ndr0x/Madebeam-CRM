import React, { useEffect, useState } from 'react';
import { Button, DatePicker, EmptyState, Field, Input, Modal, Pill, SearchInput, SearchSelect, Segmented, Select, Surface, Switch } from '../components/ui';
import { MetricCard, ViewHeader } from '../components/crm';
import { MadebeamIcon, IconBriefcase, IconCalendar, IconPlus, IconWallet } from '../components/product-icons';
import { stages, type Activity, type Contact, type Opportunity, type Task } from '../data/demo';
import { getSalesSnapshot, updateOpportunityNextAction, validDueDate } from '../lib/sales-workflow';
import {
 filterOpportunities, moveOpportunityStage, opportunityColumns, sortOpportunities, canonicalOpportunityStage,
 type OpportunityRevenueFilter, type OpportunitySort, type OpportunityView
} from '../lib/opportunity-views';
import './opportunities.css';
import { useRecordSubmission } from '../lib/record-submission';

type Props = {
 hosted?:boolean;
 readOnly?:boolean;
 onUpdateHosted?:(id:string,changes:Partial<Opportunity>,taskTitle?:string)=>Promise<void>;
 contacts:Contact[];
 opportunities:Opportunity[];
 tasks:Task[];
 onAddTask:(task:Task)=>void;
 onToggleTask:(id:string)=>void;
 onAddActivity:(activity:Activity)=>void;
 focusOpportunityId?:string|null;
 onFocusCleared?:()=>void;
 setOpportunities:React.Dispatch<React.SetStateAction<Opportunity[]>>;
 onOpenAccount:(company:string)=>void;
 onOpenContact:(id:string)=>void;
 onOpenOpportunity:(id:string)=>void;
 notify:(message:string)=>void;
};
const money=(amount:number)=>amount.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const dateLabel=(date:string)=>date?new Date(`${date}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'No date';
const savedView=():OpportunityView=>{
 try{return localStorage.getItem('mb-opportunities-view')==='table'?'table':'kanban'}catch{return 'kanban'}
};

/** Opportunities has two representations of the same dataset, never separate pipelines. */
export function Opportunities({hosted,readOnly,onUpdateHosted,contacts,opportunities,tasks,onAddTask,onToggleTask,onAddActivity,focusOpportunityId,onFocusCleared,setOpportunities,onOpenAccount,onOpenContact,onOpenOpportunity,notify}:Props) {
 const {saving,submit}=useRecordSubmission(notify);
 const [view,setView]=useState<OpportunityView>(savedView);
 const [detailId,setDetailId]=useState<string|null>(focusOpportunityId||null);
 const [dealStage,setDealStage]=useState('Qualified');const [dealAction,setDealAction]=useState('');const [dealDate,setDealDate]=useState('');const [dealClose,setDealClose]=useState('');const [dealAmount,setDealAmount]=useState('');const [scheduleAction,setScheduleAction]=useState(false);
 const [mode,setMode]=useState<OpportunityRevenueFilter>('All');
 const [search,setSearch]=useState('');
 const [open,setOpen]=useState(false);
 const [picked,setPicked]=useState('');
 const [dragging,setDragging]=useState<string|null>(null);
 const [overStage,setOverStage]=useState<string|null>(null);
 const [sortKey,setSortKey]=useState<OpportunitySort>('closeDate');
 const [sortDirection,setSortDirection]=useState<'asc'|'desc'>('asc');
 const selectedDeal=opportunities.find(o=>o.id===detailId)||null;
 useEffect(()=>{if(focusOpportunityId)setDetailId(focusOpportunityId)},[focusOpportunityId]);
 useEffect(()=>{if(!selectedDeal)return;setDealStage(canonicalOpportunityStage(selectedDeal.stage));setDealAction(selectedDeal.nextAction);setDealDate(selectedDeal.nextActionDate);setDealClose(selectedDeal.closeDate);setDealAmount(String(selectedDeal.amount));setScheduleAction(false)},[detailId]);
 const filtered=filterOpportunities(opportunities,contacts,mode,search);
 const columns=opportunityColumns(filtered);
 const byContact=new Map(contacts.map(c=>[c.id,c]));
 const {openCount:openDeals,openPilotValue:pilotValue,wonRetainerValue:mrr}=getSalesSnapshot(opportunities);
 const stageOptions=[...stages,...columns.map(column=>column.stage).filter(stage=>!stages.includes(stage))].map(stage=>({label:stage,value:stage}));
 const hasActiveFilters=mode!=='All'||search.trim().length>0;
 const setCurrentView=(next:OpportunityView)=>{
  setView(next);
  try{localStorage.setItem('mb-opportunities-view',next)}catch{}
 };
 const updateStage=(id:string,stage:string)=>{
  const opportunity=opportunities.find(o=>o.id===id);
  if(!opportunity||canonicalOpportunityStage(opportunity.stage)===stage||!stages.includes(stage))return;
  if(readOnly){notify('This workspace is read-only.');return}
  if(onUpdateHosted){submit(()=>onUpdateHosted(id,{stage}),()=>notify(`${opportunity.name} moved to ${stage}`));return}
  const time=new Date().toISOString();
  setOpportunities(current=>moveOpportunityStage(current,id,stage).map(deal=>deal.id===id?{...deal,stageChangedAt:time,stageHistory:[...(deal.stageHistory||[]),{stage,time,label:`Stage changed: ${canonicalOpportunityStage(opportunity.stage)} → ${stage}`}]}:deal));
  onAddActivity({id:`stage-${Math.random().toString(36).slice(2,10)}`,contactId:opportunity.contactId,type:'opportunity',title:'Opportunity stage changed',detail:`${opportunity.name}: ${canonicalOpportunityStage(opportunity.stage)} → ${stage}`,time});
  notify(`${opportunity.name} moved to ${stage}`);
 };
 const closeDetail=()=>{setDetailId(null);onFocusCleared?.()};
 const saveDetails=()=>{
  if(!selectedDeal)return;const amount=Number(dealAmount);
  if(!Number.isFinite(amount)||amount<=0){notify('Enter a positive deal amount');return}
  if(dealClose&&!validDueDate(dealClose)){notify('Choose a valid target close date');return}
  if(dealDate&&!validDueDate(dealDate)){notify('Choose a valid next action date');return}
  if(scheduleAction&&(!dealAction.trim()||!dealDate)){notify('Add a next action and date before scheduling');return}
  if(!stages.includes(dealStage)){notify('Choose a valid pipeline stage');return}
  const changes={amount,stage:dealStage,nextAction:dealAction.trim(),nextActionDate:dealDate,closeDate:dealClose};
  if(readOnly){notify('This workspace is read-only.');return}
  if(onUpdateHosted){submit(()=>onUpdateHosted(selectedDeal.id,changes,scheduleAction?changes.nextAction:undefined),()=>{notify('Opportunity updated');closeDetail()});return}
  setOpportunities(current=>updateOpportunityNextAction(current,selectedDeal.id,changes));
  onAddActivity({id:`opp-${Math.random().toString(36).slice(2,10)}`,contactId:selectedDeal.contactId,type:'opportunity',title:'Opportunity updated',detail:`${selectedDeal.name} · ${dealStage} · ${money(amount)}`,time:new Date().toISOString()});
  if(scheduleAction)onAddTask({id:`task-${Math.random().toString(36).slice(2,10)}`,contactId:selectedDeal.contactId,title:dealAction.trim(),due:dealDate,done:false});
  notify(scheduleAction?'Deal updated and follow-up scheduled':'Opportunity updated');closeDetail();
 };
 const changeSort=(key:OpportunitySort)=>{
  if(sortKey===key)setSortDirection(v=>v==='asc'?'desc':'asc');
  else{setSortKey(key);setSortDirection(key==='amount'?'desc':'asc')}
 };
 const beginCreate=()=>{if(readOnly){notify('This workspace is read-only.');return}setPicked('');setOpen(true)};
 const handleDrop=(event:React.DragEvent<HTMLDivElement>,stage:string)=>{
  event.preventDefault();
  const id=event.dataTransfer.getData('text/plain')||dragging;
  if(id)updateStage(id,stage);
  setDragging(null);setOverStage(null);
 };

 return <div className="page-scroll opportunity-page">
  <ViewHeader title="Opportunities" right={<Button tone="solid" icon={<IconPlus size={17}/>} onClick={beginCreate}>Create opportunity</Button>}/>
  <div className="small-metric-grid">
   <MetricCard title="Open opportunities" value={openDeals} detail="Active conversations"/>
   <MetricCard title="Open pilot pipeline" value={money(pilotValue)} detail="Open deals only · one-time value"/>
   <MetricCard title="Won retainer value" value={`${money(mrr)}/mo`} detail="Deal value, not cash received"/>
  </div>
  <Surface className="opportunity-surface">
   <div className="opportunity-toolbar">
    <div className="opportunity-toolbar-filters">
     <Segmented value={mode} onChange={setMode} options={[{label:'All',value:'All'},{label:'Pilots',value:'Pilot'},{label:'Retainers',value:'Retainer'}]}/>
     <span className="opportunity-visible-count" aria-live="polite">{filtered.length} {filtered.length===1?'opportunity':'opportunities'}</span>
    </div>
    <div className="opportunity-toolbar-right">
     <SearchInput value={search} onChange={setSearch} placeholder="Search opportunities"/>
     <div className="opportunity-view-switch" role="group" aria-label="Opportunity view">
      <button type="button" className={view==='kanban'?'selected':''} onClick={()=>setCurrentView('kanban')} aria-pressed={view==='kanban'} title="Kanban view"><MadebeamIcon name="kanban" size={17}/> <span>Kanban</span></button>
      <button type="button" className={view==='table'?'selected':''} onClick={()=>setCurrentView('table')} aria-pressed={view==='table'} title="Table view"><MadebeamIcon name="table" size={17}/> <span>Table</span></button>
     </div>
    </div>
   </div>
   {view==='kanban'?<>
    <div className="opportunity-board-hint"><span>Drag cards between stages or use the stage selector on each card.</span><span>Scroll horizontally to see all stages</span></div>
    <div className="opportunity-board" aria-label="Opportunities Kanban board">
     {columns.map(({stage,items,count,pilotValue,retainerValue})=><div
      data-stage={stage} className={`opportunity-column opportunity-stage-colors ${overStage===stage&&dragging?'is-drop-target':''}`}
      key={stage}
      onDragOver={event=>{if(dragging){event.preventDefault();event.dataTransfer.dropEffect='move';setOverStage(stage)}}}
      onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOverStage(current=>current===stage?null:current)}}
      onDrop={event=>handleDrop(event,stage)}>
      <div className="opportunity-column-header">
       <div className="opportunity-column-title"><h2 className="opportunity-stage-pill">{stage}</h2><span className="opportunity-column-count">{count}</span></div>
       <div className="opportunity-column-total">{pilotValue?money(pilotValue):''}{pilotValue&&retainerValue?' · ':''}{retainerValue?`${money(retainerValue)}/mo`:''}</div>
      </div>
      <div className="opportunity-column-cards">
       {items.length===0?<div className="opportunity-column-empty">{hasActiveFilters?'No matches':'No opportunities'}<small>{hasActiveFilters?'Try another filter':'Drag a card here'}</small></div>:items.map(opportunity=>{
        const contact=byContact.get(opportunity.contactId);
        return <article key={opportunity.id} draggable
         onDragStart={event=>{event.dataTransfer.setData('text/plain',opportunity.id);event.dataTransfer.effectAllowed='move';setDragging(opportunity.id)}}
         onDragEnd={()=>{setDragging(null);setOverStage(null)}}
         className={`opportunity-deal-card ${dragging===opportunity.id?'dragging':''}`} aria-label={`${opportunity.name}, ${stage}`} role="group" tabIndex={0} onClick={event=>{if(!(event.target as HTMLElement).closest('button,a,input,[role="listbox"],[role="option"]'))onOpenOpportunity(opportunity.id)}} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();onOpenOpportunity(opportunity.id)}}}>
         <div className="opportunity-deal-top"><Pill tone={opportunity.revenueType==='Retainer'?'mint':'gray'}>{opportunity.revenueType}</Pill><span className="opportunity-deal-handle" aria-hidden="true"><MadebeamIcon name="kanban" size={16}/></span></div>
         <h3 title={opportunity.name}><button type="button" className="mb-deal-detail-link" onClick={()=>onOpenOpportunity(opportunity.id)} aria-label={`Open ${opportunity.name} details`}>{opportunity.name}</button></h3>
         {contact?<button className="opportunity-record-link" type="button" onClick={()=>onOpenAccount(contact.company)}>{contact.company}</button>:<span className="opportunity-deal-unknown">Unknown account</span>}
         <div className="opportunity-deal-value"><IconWallet size={17}/>{money(opportunity.amount)}{opportunity.revenueType==='Retainer'&&<span>/mo</span>}</div>
         <div className="opportunity-deal-meta"><IconCalendar size={15}/><span>{dateLabel(opportunity.closeDate)}</span></div>
         <div className="opportunity-deal-action" title={opportunity.nextAction}>{opportunity.nextAction||'No next action'}</div>
         <div className="opportunity-deal-footer">
          {contact?<button className="opportunity-person-link" onClick={()=>onOpenContact(contact.id)} type="button" title={`View ${contact.name}`}><span className="opportunity-person-avatar">{contact.initials}</span><span>{contact.name}</span></button>:<span className="opportunity-person-fallback">No contact</span>}
          <div className="opportunity-card-stage opportunity-stage-colors" data-stage={canonicalOpportunityStage(opportunity.stage)}><span className="visually-hidden" id={`stage-label-${opportunity.id}`}>Move {opportunity.name} to stage</span><Select compact value={canonicalOpportunityStage(opportunity.stage)} onChange={stage=>updateStage(opportunity.id,stage)} options={stageOptions}/></div>
         </div>
        </article>
       })}
      </div>
     </div>)}
    </div>
   </>:<div className="opportunity-table-scroll table-scroll">
    <table className="crm-table opportunity-table"><thead><tr>
     <th><button className="opportunity-sort" type="button" aria-label="Sort by opportunity" onClick={()=>changeSort('name')}>Opportunity {sortKey==='name'?sortDirection==='asc'?'↑':'↓':''}</button></th>
     <th>Account</th><th>Revenue type</th>
     <th><button className="opportunity-sort" type="button" aria-label="Sort by amount" onClick={()=>changeSort('amount')}>Amount {sortKey==='amount'?sortDirection==='asc'?'↑':'↓':''}</button></th>
     <th>Stage</th>
     <th><button className="opportunity-sort" type="button" aria-label="Sort by close date" onClick={()=>changeSort('closeDate')}>Close date {sortKey==='closeDate'?sortDirection==='asc'?'↑':'↓':''}</button></th>
     <th>Next action</th>
    </tr></thead><tbody>
     {sortOpportunities(filtered,sortKey,sortDirection).map(o=>{
      const c=byContact.get(o.contactId);
      return <tr key={o.id} className="opportunity-table-linkable" onClick={event=>{if(!(event.target as HTMLElement).closest('button,a,input'))onOpenOpportunity(o.id)}}><td><button type="button" className="mb-deal-table-link" onClick={()=>onOpenOpportunity(o.id)}>{o.name}</button></td><td>{c?<button type="button" className="record-table-link" onClick={()=>onOpenAccount(o.companyId||c.company)}>{c.company}</button>:'Unknown'}</td><td><Pill tone={o.revenueType==='Retainer'?'mint':'gray'}>{o.revenueType}</Pill></td><td><span className="opportunity-deal-value opportunity-table-amount"><IconWallet size={17}/>{money(o.amount)}{o.revenueType==='Retainer'&&<span>/mo</span>}</span></td><td><div className="opportunity-table-stage opportunity-stage-colors" data-stage={canonicalOpportunityStage(o.stage)}><Select compact value={canonicalOpportunityStage(o.stage)} onChange={stage=>updateStage(o.id,stage)} options={stageOptions}/></div></td><td>{dateLabel(o.closeDate)}</td><td className="opportunity-next-action">{o.nextAction||'—'}</td></tr>
     })}
    </tbody></table>
    {filtered.length===0&&<EmptyState title="No opportunities found" description={hasActiveFilters?'Try clearing your search or changing the revenue filter.':'Create a pilot or retainer opportunity to get started.'}/>}
   </div>}
   <div className="opportunity-bottom-bar"><span>{filtered.length} of {opportunities.length} opportunities</span><span>{hosted?'Both views show the same workspace pipeline.':'Changes to stages are saved locally and shared by both views.'}</span></div>
  </Surface>
  <Modal open={!!selectedDeal} onClose={closeDetail} title="Opportunity details" icon={<IconBriefcase size={18}/>} size="lg" footer={<><Button onClick={closeDetail}>Cancel</Button><Button tone="solid" disabled={saving||readOnly} onClick={saveDetails}>{scheduleAction?'Save & schedule':'Save changes'}</Button></>}>
   {selectedDeal&&<div className="mb-deal-inspector">
    <div className="mb-deal-inspector-summary"><div><span>OPPORTUNITY</span><h2>{selectedDeal.name}</h2><p>{contacts.find(c=>c.id===selectedDeal.contactId)?.company||'Unknown account'} · {selectedDeal.revenueType}</p></div><Pill tone={selectedDeal.revenueType==='Retainer'?'mint':'gray'}>{selectedDeal.revenueType}</Pill></div>
    <div className="mb-deal-inspector-form"><Field label="Stage"><Select value={dealStage} onChange={setDealStage} options={stageOptions}/></Field><Field label="Amount (USD)"><Input value={dealAmount} onChange={e=>setDealAmount(e.target.value)} inputMode="decimal" startIcon={<IconWallet size={17}/>}/></Field><Field label="Target close"><DatePicker value={dealClose} onChange={setDealClose}/></Field><Field label="Next action"><Input value={dealAction} onChange={e=>setDealAction(e.target.value)} placeholder="What happens next?"/></Field><Field label="Action due"><DatePicker value={dealDate} onChange={setDealDate}/></Field></div>
    <div className="mb-deal-schedule"><div><strong>Create linked task</strong><p>Also add this action to Next Actions and the contact timeline.</p></div><Switch checked={scheduleAction} onChange={setScheduleAction} label={scheduleAction?'On':'Off'}/></div>
    <div className="mb-deal-linked-actions"><div className="mb-deal-linked-header"><h3>Contact actions</h3><span>{tasks.filter(t=>t.contactId===selectedDeal.contactId&&!t.done).length} open</span></div>{tasks.filter(t=>t.contactId===selectedDeal.contactId&&!t.done).slice(0,4).map(t=><div key={t.id} className="mb-deal-linked-row"><button type="button" className="task-checkbox" onClick={()=>onToggleTask(t.id)} aria-label={`Complete ${t.title}`}/><span>{t.title}</span><small>{dateLabel(t.due)}</small></div>)}{!tasks.some(t=>t.contactId===selectedDeal.contactId&&!t.done)&&<p className="mb-deal-no-actions">No open actions for this contact.</p>}</div>
    {contacts.find(c=>c.id===selectedDeal.contactId)&&<button type="button" className="mb-deal-contact-link" onClick={()=>{onOpenContact(selectedDeal.contactId);closeDetail()}}>Open linked contact record →</button>}
   </div>}
  </Modal>
  <Modal open={open} onClose={()=>setOpen(false)} title="Select account" icon={<IconBriefcase size={18}/>} size="sm" footer={<><Button onClick={()=>setOpen(false)}>Cancel</Button><Button tone="solid" disabled={!picked} onClick={()=>{if(!picked)return;setOpen(false);window.dispatchEvent(new CustomEvent('mb-opportunity',{detail:{contactId:picked}}))}}>Continue</Button></>}>
   <div className="opportunity-form"><Field label="Account"><SearchSelect value={picked} onChange={setPicked} placeholder="Find an account or person" options={contacts.map(c=>({label:c.company,value:c.id,description:`${c.name} · ${c.role}`,searchText:`${c.name} ${c.domain} ${c.email}`}))}/></Field></div>
  </Modal>
 </div>
}
