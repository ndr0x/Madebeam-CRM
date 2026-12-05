import { useEffect, useMemo, useState } from 'react';
import { Button, Field, Input, Modal, Surface } from '../components/ui';
import { ViewHeader } from '../components/crm';
import { IconSettings, IconArrowUpRight, IconInfoCircle } from '../components/product-icons';
import { CallsChart, CommitmentChart, MetricGroup, OutcomeTiles, PanelTitle, PeriodControl, RevenueOverviewPanel } from '../components/analytics';
import type {SequenceEnrollment} from '../lib/sequences';
import type { Activity, Contact, Opportunity } from '../data/demo';
import type { CyclePeriod } from '../lib/analytics';
import { buildAcquisitionReport, DEFAULT_ANALYTICS_TARGETS, formatReportDate, metricPercent } from '../lib/analytics-page';
import type { AnalyticsTargets } from '../lib/analytics-page';
import './analytics-page.css';

type AnalyticsTab = 'input'|'output';
const num=(value:number)=>new Intl.NumberFormat('en-US').format(value);
const numberTarget=(value:string,defaultValue:number)=>{
 const parsed=Number(value);
 return Number.isFinite(parsed)&&parsed>=1&&parsed<=100000?Math.round(parsed):defaultValue;
};
function loadTargets():AnalyticsTargets{
 try{
  const stored=JSON.parse(localStorage.getItem('mb-analytics-targets-v1')||'null') as Partial<AnalyticsTargets>|null;
  if(stored)return {
   dialsPerDay:numberTarget(String(stored.dialsPerDay),DEFAULT_ANALYTICS_TARGETS.dialsPerDay),
   conversationsPerDay:numberTarget(String(stored.conversationsPerDay),DEFAULT_ANALYTICS_TARGETS.conversationsPerDay),
   retainersPerCycle:numberTarget(String(stored.retainersPerCycle),DEFAULT_ANALYTICS_TARGETS.retainersPerCycle),
  };
 }catch{}
 return DEFAULT_ANALYTICS_TARGETS;
}
function PaceRow({label,actual,goal,note}:{label:string;actual:number;goal:number;note:string}){
 const percent=goal>0?Math.min(100,actual/goal*100):0;
 return <div className="mb-report-pace-row">
  <div className="mb-report-pace-header"><span>{label}</span><strong>{num(actual)} <span>/ {num(goal)}</span></strong></div>
  <div className="mb-report-track" role="progressbar" aria-label={label} aria-valuenow={actual} aria-valuemin={0} aria-valuemax={Math.max(goal,actual)}><span style={{width:`${percent}%`}}/></div>
  <div className="mb-report-pace-caption">{note}</div>
 </div>;
}

export function AnalyticsPage({enrollments,activities,contacts,opportunities,onOpenCallDesk,onOpenPipeline}:{
 enrollments:SequenceEnrollment[];
 activities:Activity[];contacts:Contact[];opportunities:Opportunity[];
 onOpenCallDesk:()=>void;onOpenPipeline:()=>void;
}){
 const [tab,setTab]=useState<AnalyticsTab>('input');
 const [period,setPeriod]=useState<CyclePeriod>('cycle');
 const [targets,setTargets]=useState<AnalyticsTargets>(loadTargets);
 const [draft,setDraft]=useState<AnalyticsTargets>(targets);
 const [targetDialog,setTargetDialog]=useState(false);
 const now=new Date();
 const dayStamp=`${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
 const report=useMemo(()=>buildAcquisitionReport(activities,contacts,opportunities,period,new Date()),[activities,contacts,opportunities,period,dayStamp]);
 const cycle=useMemo(()=>buildAcquisitionReport(activities,contacts,opportunities,'cycle',new Date()),[activities,contacts,opportunities,dayStamp]);
 useEffect(()=>{try{localStorage.setItem('mb-analytics-targets-v1',JSON.stringify(targets))}catch{}},[targets]);
 const workdays=report.workdays;
 const periodLabel=`${formatReportDate(report.dates[0])} – ${formatReportDate(report.dates.at(-1)!)} · ${workdays} working days`;
 return <div className="page-scroll mb-report-page">
  <div className="mb-report-content">
   <ViewHeader title="Analytics" right={<><Button size="sm" onClick={()=>{setDraft({...targets});setTargetDialog(true)}} icon={<IconSettings size={16}/>}>Targets</Button><PeriodControl period={period} onChange={setPeriod}/></>}/>
   <div className="mb-report-toolbar"><div className="mb-report-tabs" role="tablist" aria-label="Analytics perspective">
    <button type="button" role="tab" aria-selected={tab==='input'} className={tab==='input'?'active':''} onClick={()=>setTab('input')}>Activity</button>
    <button type="button" role="tab" aria-selected={tab==='output'} className={tab==='output'?'active':''} onClick={()=>setTab('output')}>Results</button>
   </div><span className="mb-report-period-label">{periodLabel}</span></div>
   {tab==='input'?<div className="mb-analytics-dashboard" role="tabpanel" aria-label="Activity metrics">
    <Surface className="mb-analytics-panel mb-report-hero">
     <PanelTitle title="Calling volume" info="Call attempts are completed, logged call activities. Connected and decision-maker conversations are subsets, not additional dials." actions={<Button size="sm" onClick={onOpenCallDesk}>Call desk <IconArrowUpRight size={15}/></Button>}/>
     <MetricGroup className="mb-acquisition-metrics" items={[
      {label:'Dial attempts',value:num(report.dials),note:`${workdays?num(Math.round(report.dials/workdays)):'0'} / working day`},
      {label:'Connections',value:num(report.connections),note:`${metricPercent(report.connections,report.dials)} connect rate`},
      {label:'Decision-maker conversations',value:num(report.decisionMakers),note:`${metricPercent(report.decisionMakers,report.connections)} of connections`},
     ]}/>
     <CallsChart records={report.dailyCalls}/>
    </Surface>
    <div className="mb-report-secondary-grid">
     <Surface className="mb-analytics-panel mb-report-secondary-panel">
      <PanelTitle title="Execution" info="Account reach counts each company once. Activity completion is dated from the logged task event; callbacks count only wrap-up scheduling events."/>
      <OutcomeTiles items={[
       {label:'Accounts reached',value:num(report.uniqueAccountsReached),note:'Unique companies called'},
       {label:'Calling days',value:`${report.activeCallingDays} / ${workdays}`,note:'Weekdays with logged dials'},
       {label:'Actions completed',value:num(report.completedActions),note:'Logged task completions'},
       {label:'Callbacks scheduled',value:num(report.scheduledCallbacks),note:'From call wrap-up'},
      ]}/>
     </Surface>
     <Surface className="mb-analytics-panel mb-report-secondary-panel mb-report-pace">
      <PanelTitle title="Operating pace" info="Targets are editable. Expected volume is daily target multiplied by working days in the selected window; weekends are excluded, public holidays are not."/>
      <PaceRow label="Dial attempts" actual={report.dials} goal={targets.dialsPerDay*workdays} note={`${num(targets.dialsPerDay)} per working day`}/>
      <PaceRow label="Decision-maker conversations" actual={report.decisionMakers} goal={targets.conversationsPerDay*workdays} note={`${num(targets.conversationsPerDay)} per working day`}/>
     </Surface>
    </div>
   </div>:<div className="mb-analytics-dashboard" role="tabpanel" aria-label="Results metrics">
    <Surface className="mb-analytics-panel mb-report-hero">
     <PanelTitle title="Buyer commitments" info="Unique company counts within the selected window. Qualified means an explicit call qualification when recorded; historical records without a qualification value still use preview acceptance or meeting booking. This is not a formal MEDDIC score. Events in the chart can repeat across dates."/>
     <MetricGroup className="mb-acquisition-metrics" items={[
      {label:'Qualified accounts',value:num(report.qualifiedAccounts),note:'Explicit qualification, or legacy commitments'},
      {label:'Previews accepted',value:num(report.previewsAccepted),note:'Unique accounts'},
      {label:'Meetings booked',value:num(report.meetingsBooked),note:'Unique accounts'},
     ]}/>
     <CommitmentChart records={report.dailyCommitments}/>
    </Surface>
    <div className="mb-report-secondary-grid mb-report-output-grid">
     <Surface className="mb-analytics-panel mb-report-secondary-panel">
      <PanelTitle title="Closed-won" info="Only deals with a dated transition to Won can be counted in the selected window. This is deal status, not evidence of payment or signed MRR."/>
      <OutcomeTiles items={[
       {label:'Pilots won',value:num(report.wonPilotsInPeriod),note:'Dated wins in period'},
       {label:'Retainers won',value:num(report.wonRetainersInPeriod),note:'Dated wins in period'},
      ]}/>
      {report.unattributedWonDeals>0&&<p className="mb-report-data-warning"><IconInfoCircle size={15}/>{report.unattributedWonDeals} won {report.unattributedWonDeals===1?'deal has':'deals have'} no win date and {report.unattributedWonDeals===1?'is':'are'} excluded from this period.</p>}
     </Surface>
     <Surface className="mb-analytics-panel mb-report-secondary-panel mb-report-cycle">
      <PanelTitle title="Cycle target" info="The 22-weekday acquisition cycle is tracked independently of the 7-day and 30-day date filters. It counts dated retainer wins only."/>
      <div className="mb-report-cycle-value"><strong>{cycle.wonRetainersInPeriod}</strong><span>/ {targets.retainersPerCycle} retainers</span></div>
      <div className="mb-report-track" role="progressbar" aria-label="Retainer wins against 22-day target" aria-valuenow={cycle.wonRetainersInPeriod} aria-valuemin={0} aria-valuemax={Math.max(cycle.wonRetainersInPeriod,targets.retainersPerCycle)}><span style={{width:`${Math.min(100,cycle.wonRetainersInPeriod/targets.retainersPerCycle*100)}%`}}/></div>
      <p className="mb-report-cycle-note">{formatReportDate(cycle.dates[0])} – {formatReportDate(cycle.dates.at(-1)!)} · 22 working days</p>
     </Surface>
    </div>
    <Surface className="mb-analytics-panel mb-report-secondary-panel"><PanelTitle title="Sequence pipeline" info="Current enrollment statuses, all-time. These totals are independent of the selected analytics date window; they are not verified replies or paid outcomes."/><OutcomeTiles items={[{label:'Active prospects',value:num(enrollments.filter(e=>e.status==='active').length),note:'In outreach cadence'},{label:'Paused',value:num(enrollments.filter(e=>e.status==='paused').length),note:'Awaiting manual follow-up'},{label:'Engaged',value:num(enrollments.filter(e=>e.status==='engaged').length),note:'Relevant call or manual engagement'},{label:'Completed cadences',value:num(enrollments.filter(e=>e.status==='completed').length),note:'All steps logged or skipped'}]}/></Surface>
    <RevenueOverviewPanel opportunities={opportunities} onOpenPipeline={onOpenPipeline}/>
   </div>}
  </div>
  <Modal open={targetDialog} onClose={()=>setTargetDialog(false)} title="Acquisition targets" icon={<IconSettings size={18}/>} size="sm" footer={<><Button onClick={()=>setTargetDialog(false)}>Cancel</Button><Button tone="solid" onClick={()=>{setTargets({dialsPerDay:numberTarget(String(draft.dialsPerDay),targets.dialsPerDay),conversationsPerDay:numberTarget(String(draft.conversationsPerDay),targets.conversationsPerDay),retainersPerCycle:numberTarget(String(draft.retainersPerCycle),targets.retainersPerCycle)});setTargetDialog(false)}}>Save targets</Button></>}>
   <div className="mb-report-target-form">
    <Field label="Dial attempts / working day"><Input type="number" min="1" max="100000" value={String(draft.dialsPerDay)} onChange={event=>setDraft(current=>({...current,dialsPerDay:Number(event.target.value)}))}/></Field>
    <Field label="Decision-maker conversations / working day"><Input type="number" min="1" max="100000" value={String(draft.conversationsPerDay)} onChange={event=>setDraft(current=>({...current,conversationsPerDay:Number(event.target.value)}))}/></Field>
    <Field label="Retainers won / 22 working days"><Input type="number" min="1" max="100000" value={String(draft.retainersPerCycle)} onChange={event=>setDraft(current=>({...current,retainersPerCycle:Number(event.target.value)}))}/></Field>
   </div>
  </Modal>
 </div>;
}
