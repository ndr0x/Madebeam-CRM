import { stages as opportunityStages } from '../data/demo';
import { canonicalOpportunityStage } from '../lib/opportunity-views';
import React, { useMemo, useState } from 'react';
import { IconArrowUpRight, IconChevronRight, IconInfoCircle } from './product-icons';
import { Button, Surface } from './ui';
import type { Activity, Opportunity } from '../data/demo';
import { aggregateDailyCalls, cycleDates, eventDayKey, shiftDay, dayKey } from '../lib/analytics';
import type { CyclePeriod, DailyCallRecord } from '../lib/analytics';
import type { DailyCommitmentRecord } from '../lib/analytics-page';
export type { CyclePeriod, DailyCallRecord } from '../lib/analytics';

/**
 * Madebeam data-display components.
 * Pure presentation/data-derivation: no fetches, localStorage or backend coupling.
 * Blue family: #2A5FFF / #9AB3FF / #E0E8FF. 14–24px shared Port Sans Regular scale.
 */
export const ANALYTICS_COLORS = {
 primary: '#2A5FFF', secondary: '#9AB3FF', tertiary: '#E0E8FF', total: '#D6D6D6',
 ink: '#202020', muted: '#888888', line: '#E6E6E6',
} as const;
export type Metric = {label: string; value: string | number; note?: string; title?: string};
export type CommercialFacts = {
 /** Cross-channel unique account qualification count, supplied by the CRM reporting layer. */
 qualifiedAccounts?: number;
 /** Cross-channel unique accepted previews, supplied by the CRM reporting layer. */
 previewsAccepted?: number;
 /** Confirmed paid pilots, supplied by invoice/payment records. */
 paidPilots?: number;
 /** Signed retainers from the reporting layer, not raw contact activity. */
 retainersWon?: number;
};
export type RevenueFacts = {
 /** Cash actually received. Do NOT derive from stage === 'Won'. */
 pilotPayments?: number | null;
 /** Signed in the reporting cycle, based on a signature date. */
 newSignedMrr?: number | null;
 /** Requires an active subscription / contract status. */
 activeMrr?: number | null;
};
const usMoney=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const numeric=(n:number)=>new Intl.NumberFormat('en-US').format(n);
const labelDay=(key:string)=>new Date(`${key}T12:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric'});

/** Shared chart hover treatment: metrics use the corresponding legend/series tone.
 * Totals use neutral grey, since they contain multiple stacked series. */
function ChartTooltip({date,items,right=false}:{date:string;items:{label:string;value:number;color:string}[];right?:boolean}) {
 return <div className={`mb-chart-tooltip${right?' right':''}`} role="status">
  <strong>{labelDay(date)}</strong>
  {items.map(item=><div className="mb-chart-tooltip-row" key={item.label}>
   <span className="mb-chart-tooltip-label"><i className="mb-chart-tooltip-dot" style={{backgroundColor:item.color}} aria-hidden="true"/>{item.label}</span>
   <b>{item.value}</b>
  </div>)}
 </div>;
}

/** A continuous three-segment metric component, matching the supplied Figma-like hand sketch. */
export function MetricGroup({items,className=''}:{items:Metric[];className?:string}) {
 return <div className={`mb-metric-group ${className}`} style={{'--group-count':items.length} as React.CSSProperties}>
  {items.map((item,i)=><div key={`${item.label}-${i}`} className="mb-metric-group-cell" title={item.title}>
   <div className="mb-metric-group-label">{item.label}</div>
   <div className="mb-metric-group-value" aria-label={`${item.label}: ${item.value}`}>{item.value}</div>
   {item.note&&<div className="mb-metric-group-note">{item.note}</div>}
  </div>)}
 </div>;
}

export function PanelTitle({title,subtitle,actions,info}:{title:string;subtitle?:string;actions?:React.ReactNode;info?:string}) {
 return <div className="mb-panel-head">
  <div className="mb-panel-head-copy"><div className="mb-panel-title-row"><h2>{title}</h2>{info&&<span className="mb-info" tabIndex={0} role="note" aria-label={info}><IconInfoCircle size={16}/><span className="mb-info-popover">{info}</span></span>}</div>{subtitle&&<p>{subtitle}</p>}</div>
  {actions&&<div className="mb-panel-actions">{actions}</div>}
 </div>;
}

export function PeriodControl({period,onChange}:{period:CyclePeriod;onChange:(next:CyclePeriod)=>void}) {
 return <div className="mb-period-control" role="group" aria-label="Chart reporting period">
  {([{key:'7d',label:'7 days'},{key:'30d',label:'30 days'},{key:'cycle',label:'Cycle'}] as const).map(item=><button key={item.key} type="button" aria-pressed={period===item.key} className={period===item.key?'selected':''} onClick={()=>onChange(item.key)}>{item.label}</button>)}
 </div>;
}

/** Interactive daily stacked bars: answered and unanswered are disjoint subsets of dials. */
export function CallsChart({records}:{records:DailyCallRecord[]}) {
 const [hovered,setHovered]=useState<string|null>(null);
 const [showConnected,setShowConnected]=useState(true);
 const [showOther,setShowOther]=useState(true);
 const max=Math.max(1,...records.map(r=>(showConnected?r.connections:0)+(showOther?Math.max(0,r.dials-r.connections):0)));
 const visible=records.filter((_,i)=>i===0||i===records.length-1||i%Math.max(1,Math.ceil(records.length/7))===0);
 const hasActivity=records.some(r=>r.dials>0);
 return <div className="mb-chart-block">
  <div className="mb-chart-legend" aria-label="Toggle chart data series">
   <button type="button" aria-pressed={showConnected} className={!showConnected?'off':''} onClick={()=>setShowConnected(x=>!x)}><i className="mb-dot" style={{background:ANALYTICS_COLORS.primary}}/> Connected</button>
   <button type="button" aria-pressed={showOther} className={!showOther?'off':''} onClick={()=>setShowOther(x=>!x)}><i className="mb-dot" style={{background:ANALYTICS_COLORS.tertiary,border:'1px solid #D3DFFF'}}/> Not connected</button>
   <span className="mb-legend-note">Daily call attempts</span>
  </div>
  <div className="mb-chart-frame">
   <div className="mb-axis-rows" aria-hidden="true"><span>{max}</span><span>{Math.round(max/2)}</span><span>0</span></div>
   <div className="mb-bar-plot" role="group" aria-label="Daily phone outcomes">
    <div className="mb-plot-grid" aria-hidden="true"><span/><span/><span/></div>
    {records.map((record,index)=>{
     const answered=showConnected?record.connections:0;
     const other=showOther?Math.max(0,record.dials-record.connections):0;
     const height=(answered+other)/max*100;
     const active=hovered===record.date;
     return <div key={record.date} className={`mb-bar-column ${active?'is-hovered':''}`} onMouseEnter={()=>setHovered(record.date)} onMouseLeave={()=>setHovered(null)}>
      <button className="mb-bar-hit" type="button" aria-label={`${labelDay(record.date)}: ${record.dials} dials, ${record.connections} connections, ${record.decisionMakers} decision-maker conversations`} onFocus={()=>setHovered(record.date)} onBlur={()=>setHovered(null)}>
       <span className="mb-stacked-bar" style={{height:`${height}%`}}>
        {other>0&&<span className="mb-bar-segment other" style={{height:`${other/(answered+other)*100}%`}}/>}
        {answered>0&&<span className="mb-bar-segment connected" style={{height:`${answered/(answered+other)*100}%`}}/>}
       </span>
      </button>
      {active&&<ChartTooltip date={record.date} right={index>records.length*.72} items={[{label:'Dials',value:record.dials,color:ANALYTICS_COLORS.total},{label:'Connections',value:record.connections,color:ANALYTICS_COLORS.primary},{label:'Decision makers',value:record.decisionMakers,color:ANALYTICS_COLORS.secondary}]}/>}
     </div>;
    })}
   </div>
  </div>
  <div className="mb-chart-ticks" aria-hidden="true">{visible.map(row=><span key={row.date}>{labelDay(row.date)}</span>)}</div>
  {!hasActivity&&<p className="mb-chart-empty">No call attempts have been logged in this period.</p>}
  {!showConnected&&!showOther&&hasActivity&&<p className="mb-chart-choose-series">Select a legend series to display the chart.</p>}
 </div>;
}

/** Same keyboard-accessible interactive bar language as CallsChart, for recorded buyer commitments. */
export function CommitmentChart({records}:{records:DailyCommitmentRecord[]}) {
 const [focused,setFocused]=useState<string|null>(null);
 const [showPreviews,setShowPreviews]=useState(true);
 const [showMeetings,setShowMeetings]=useState(true);
 const max=Math.max(1,...records.map(record=>(showPreviews?record.previews:0)+(showMeetings?record.meetings:0)));
 const visible=records.filter((_,index)=>index===0||index===records.length-1||index%Math.max(1,Math.ceil(records.length/7))===0);
 const any=records.some(record=>record.previews+record.meetings>0);
 return <div className="mb-chart-block mb-commitment-chart">
  <div className="mb-chart-legend" aria-label="Toggle commercial event series">
   <button type="button" aria-pressed={showPreviews} className={!showPreviews?'off':''} onClick={()=>setShowPreviews(value=>!value)}><i className="mb-dot" style={{background:ANALYTICS_COLORS.primary}}/> Previews accepted</button>
   <button type="button" aria-pressed={showMeetings} className={!showMeetings?'off':''} onClick={()=>setShowMeetings(value=>!value)}><i className="mb-dot" style={{background:ANALYTICS_COLORS.secondary}}/> Meetings booked</button>
   <span className="mb-legend-note">Logged events by day</span>
  </div>
  <div className="mb-chart-frame"><div className="mb-axis-rows" aria-hidden="true"><span>{max}</span><span>{Math.round(max/2)}</span><span>0</span></div>
   <div className="mb-bar-plot" role="group" aria-label="Daily buyer commitment events"><div className="mb-plot-grid" aria-hidden="true"><span/><span/><span/></div>
    {records.map((record,index)=>{
     const previews=showPreviews?record.previews:0;
     const meetings=showMeetings?record.meetings:0;
     const total=previews+meetings;
     return <div key={record.date} className={`mb-bar-column ${focused===record.date?'is-hovered':''}`} onMouseEnter={()=>setFocused(record.date)} onMouseLeave={()=>setFocused(null)}>
      <button className="mb-bar-hit" type="button" aria-label={`${labelDay(record.date)}: ${record.previews} preview acceptances and ${record.meetings} meetings booked`} onFocus={()=>setFocused(record.date)} onBlur={()=>setFocused(null)}>
       <span className="mb-stacked-bar" style={{height:`${total/max*100}%`}}>
        {meetings>0&&<span className="mb-bar-segment" style={{height:`${meetings/total*100}%`,background:ANALYTICS_COLORS.secondary}}/>}
        {previews>0&&<span className="mb-bar-segment" style={{height:`${previews/total*100}%`,background:ANALYTICS_COLORS.primary}}/>}
       </span>
      </button>
      {focused===record.date&&<ChartTooltip date={record.date} right={index>records.length*.72} items={[{label:'Previews',value:record.previews,color:ANALYTICS_COLORS.primary},{label:'Meetings',value:record.meetings,color:ANALYTICS_COLORS.secondary}]}/>}
     </div>;
    })}
   </div>
  </div>
  <div className="mb-chart-ticks" aria-hidden="true">{visible.map(record=><span key={record.date}>{labelDay(record.date)}</span>)}</div>
  {!any&&<p className="mb-chart-empty">No preview acceptances or meetings logged in this period.</p>}
  {any&&!showPreviews&&!showMeetings&&<p className="mb-chart-choose-series">Select a legend series to display the chart.</p>}
 </div>;
}

export function OutcomeTiles({items}:{items:Metric[]}) {
 return <div className="mb-outcome-grid">{items.map(item=><div key={item.label} className="mb-outcome-tile" tabIndex={item.title?0:undefined} data-tooltip={item.title}><span>{item.label}</span><strong>{item.value}</strong>{item.note&&<small>{item.note}</small>}</div>)}</div>;
}

export function AcquisitionActivityPanel({activities,opportunities,commercialFacts,onOpenDialer,now=new Date()}:{activities:Activity[];opportunities:Opportunity[];commercialFacts?:CommercialFacts;onOpenDialer?:()=>void;now?:Date}) {
 const [period,setPeriod]=useState<CyclePeriod>('cycle');
 const days=useMemo(()=>cycleDates(now,period),[now.getFullYear(),now.getMonth(),now.getDate(),period]);
 const records=useMemo(()=>aggregateDailyCalls(activities,days),[activities,days]);
 const allCalls=activities.filter(a=>a.type==='call'&&days.includes(eventDayKey(a.time)));
 const dials=allCalls.length;
 const connections=allCalls.filter(a=>a.connected).length;
 const decisionMakers=allCalls.filter(a=>a.decisionMaker).length;
 const relevantContactIds=new Set(allCalls.filter(a=>a.decisionMaker).map(a=>a.contactId));
 const qualified=new Set(allCalls.filter(a=>a.qualification==='qualified'||(!a.qualification&&(a.dispositionId==='preview'||a.dispositionId==='meeting'||a.outcome==='Preview accepted'||a.outcome==='Meeting booked'))).map(a=>a.contactId));
 const previews=new Set(activities.filter(a=>a.type==='preview'&&days.includes(eventDayKey(a.time))).map(a=>a.contactId));
 for(const a of allCalls.filter(a=>a.dispositionId==='preview'||a.outcome==='Preview accepted'))previews.add(a.contactId);
 // No deal signed timestamp exists in the prototype: Won is shown as an all-time count instead of falsely assigning to this cycle.
 const wonPilots=opportunities.filter(o=>o.revenueType==='Pilot'&&o.stage==='Won').length;
 const wonRetainers=opportunities.filter(o=>o.revenueType==='Retainer'&&o.stage==='Won').length;
 const periodText=`${labelDay(days[0])} – ${labelDay(days[days.length-1])}`;
 return <Surface className="mb-analytics-panel mb-acquisition-panel">
  <PanelTitle title="Acquisition activity" subtitle={`${periodText} · ${period==='cycle'?'22 working days':'Calendar days'}`} info="Connections and decision-maker conversations are subsets of logged dials. Commercial outcome counts are independent, not sequential conversion rates. Opportunity wins may be all-time totals." actions={<PeriodControl period={period} onChange={setPeriod}/>}/>
  <div className="mb-section-overline">Phone outcomes</div>
  <MetricGroup className="mb-acquisition-metrics" items={[
   {label:'Dials',value:numeric(dials),note:'Attempts logged'},
   {label:'Connections',value:numeric(connections),note:dials?`${Math.round(connections/dials*100)}% of attempts`:'No calls logged'},
   {label:'Decision-maker conversations',value:numeric(decisionMakers),note:connections?`${Math.round(decisionMakers/connections*100)}% of connections`:'No conversations logged'},
  ]}/>
  <CallsChart records={records}/>
  <div className="mb-separator"/>
  <div className="mb-section-overline">Commercial outcomes</div>
  <OutcomeTiles items={[
   {label:'Qualified accounts',value:numeric(commercialFacts?.qualifiedAccounts??qualified.size),note:commercialFacts?.qualifiedAccounts===undefined?'Qualified calls or legacy commitments':'Cross-channel, reporting layer'},
   {label:'Previews accepted',value:numeric(commercialFacts?.previewsAccepted??previews.size),note:commercialFacts?.previewsAccepted===undefined?'Unique contacts in period':'Cross-channel, reporting layer'},
   {label:'Paid pilots',value:commercialFacts?.paidPilots===undefined?'N/A':numeric(commercialFacts.paidPilots),note:commercialFacts?.paidPilots===undefined?`${wonPilots} won; payment not tracked`:'Verified from payment records',title:'Paid pilot count requires payment evidence; closed-won is not sufficient.'},
   {label:'Retainers',value:numeric(commercialFacts?.retainersWon??wonRetainers),note:commercialFacts?.retainersWon===undefined?'Closed-won, all-time':'Reporting layer'},
  ]}/>
  <div className="mb-panel-foot"><span>{relevantContactIds.size} distinct decision-maker contacts reached in period</span>{onOpenDialer&&<button type="button" onClick={onOpenDialer}>Open call desk <IconChevronRight size={15}/></button>}</div>
 </Surface>;
}

/** Reusable SVG-free donut. Its categories must be mutually exclusive, unlike dial / connected / DM totals. */
export function OpportunityDonut({opportunities}:{opportunities:Opportunity[]}) {
 const [focused,setFocused]=useState<'Pilot'|'Retainer'|null>(null);
 const open=opportunities.filter(o=>o.stage!=='Won'&&o.stage!=='Lost');
 const pilots=open.filter(o=>o.revenueType==='Pilot').length;
 const retainers=open.filter(o=>o.revenueType==='Retainer').length;
 const total=pilots+retainers;
 const pilotPart=total?pilots/total*100:0;
 const bg=total?`conic-gradient(${ANALYTICS_COLORS.primary} 0 ${pilotPart}%,${ANALYTICS_COLORS.secondary} ${pilotPart}% 100%)`:`conic-gradient(#ECECEC 0 100%)`;
 const label=focused==='Pilot'?`${pilots} pilots`:focused==='Retainer'?`${retainers} retainers`:`${total} open`;
 return <div className="mb-donut-composition">
  <div className="mb-donut" role="img" aria-label={`${total} open opportunities: ${pilots} pilots and ${retainers} retainers`} style={{background:bg}}><div className="mb-donut-hole"><strong>{focused?focused==='Pilot'?pilots:retainers:total}</strong><span>{focused?focused==='Pilot'?'Pilots':'Retainers':'Open deals'}</span></div></div>
  <div className="mb-donut-details"><span className="mb-donut-intro">Opportunity mix</span><h3>{label}</h3><p>By deal type, not weighted by revenue</p><div className="mb-donut-legend">
   {([{type:'Pilot',value:pilots,color:ANALYTICS_COLORS.primary},{type:'Retainer',value:retainers,color:ANALYTICS_COLORS.secondary}] as const).map(i=><button key={i.type} type="button" onClick={()=>setFocused(current=>current===i.type?null:i.type)} onMouseEnter={()=>setFocused(i.type)} onMouseLeave={()=>setFocused(null)} aria-pressed={focused===i.type} className={focused===i.type?'active':''}><i style={{background:i.color}}/><span>{i.type}</span><strong>{i.value}</strong><small>{total?Math.round(i.value/total*100):0}%</small></button>)}
  </div></div>
 </div>;
}

/** A stage-distribution visualization, explicitly NOT a conversion funnel. */
export function PipelineStageChart({opportunities}:{opportunities:Opportunity[]}) {
 const stages=opportunityStages;
 const data=stages.map(stage=>({stage,count:opportunities.filter(o=>canonicalOpportunityStage(o.stage)===stage).length}));
 const max=Math.max(1,...data.map(r=>r.count));
 const [selected,setSelected]=useState<string|null>(null);
 return <div className="mb-stage-chart">
  <div className="mb-stage-body">{data.map((row,i)=><button type="button" key={row.stage} className={`mb-stage-column ${selected===row.stage?'selected':''} ${row.count>0&&row.count/max<.34?'short':''}`} title={`${row.stage}: ${row.count} opportunities`} aria-pressed={selected===row.stage} onClick={()=>setSelected(selected===row.stage?null:row.stage)}>
   <div className="mb-stage-column-inner"><div className="mb-stage-bar" style={{height:`${Math.max(4,row.count/max*100)}%`,background:row.count>0?(i%2===0?ANALYTICS_COLORS.secondary:ANALYTICS_COLORS.primary):ANALYTICS_COLORS.tertiary}}>{row.count>0&&<span>{row.count}</span>}</div></div>
   <span className="mb-stage-name">{row.stage}</span>
  </button>)}</div>
  <p className="mb-stage-caption">{selected?`${selected}: ${data.find(x=>x.stage===selected)?.count??0} current opportunities. Select again to clear.`:'Current deal stage distribution · counts are not stage-to-stage conversion rates.'}</p>
 </div>;
}

function DateHorizon({opportunities,now}:{opportunities:Opportunity[];now:Date}) {
 const open=opportunities.filter(o=>o.stage!=='Won'&&o.stage!=='Lost');
 const dateNow = dayKey(now);
 const horizons=[7,30,60].map(days=>{
  const limit=dayKey(shiftDay(now,days));
  const deals=open.filter(o=>o.closeDate>=dateNow&&o.closeDate<=limit);
  return {days,pilots:deals.filter(o=>o.revenueType==='Pilot').reduce((sum,o)=>sum+o.amount,0),mrr:deals.filter(o=>o.revenueType==='Retainer').reduce((sum,o)=>sum+o.amount,0),count:deals.length};
 });
 const [horizon,setHorizon]=useState(30);
 const active=horizons.find(h=>h.days===horizon)!;
 return <div className="mb-horizon-panel"><div className="mb-horizon-top"><div><h3>Open deal close targets</h3><p>Target close dates, not buyer-attested cash</p></div><div className="mb-horizon-switch" role="group" aria-label="Opportunity close horizon">{horizons.map(h=><button type="button" key={h.days} className={horizon===h.days?'active':''} onClick={()=>setHorizon(h.days)} aria-pressed={horizon===h.days}>{h.days}d</button>)}</div></div>
  <div className="mb-horizon-results"><div><span>One-time pilot value</span><strong>{usMoney(active.pilots)}</strong></div><div><span>Potential retainer MRR</span><strong>{usMoney(active.mrr)}<small> /mo</small></strong></div><p>{active.count} {active.count===1?'opportunity':'opportunities'} with a target close date in the next {active.days} days</p></div>
 </div>;
}

export function RevenueOverviewPanel({opportunities,facts={},onOpenPipeline,now=new Date()}:{opportunities:Opportunity[];facts?:RevenueFacts;onOpenPipeline?:()=>void;now?:Date}) {
 const wonPilotValue=opportunities.filter(o=>o.stage==='Won'&&o.revenueType==='Pilot').reduce((a,o)=>a+o.amount,0);
 const wonRetainerMrr=opportunities.filter(o=>o.stage==='Won'&&o.revenueType==='Retainer').reduce((a,o)=>a+o.amount,0);
 const hasMoney=(value:number|null|undefined)=>value!==null&&value!==undefined;
 const moneyOrDash=(value:number|null|undefined)=>hasMoney(value)?usMoney(value!):'N/A';
 return <Surface className="mb-analytics-panel mb-revenue-panel">
  <PanelTitle title="Revenue and expected cash" subtitle="One-time receipts and recurring revenue are tracked separately" info="Payments, signature dates and active subscription status are not in this prototype's deal model. Unverified values are shown as unavailable, not assumed to be zero." actions={onOpenPipeline&&<Button size="sm" onClick={onOpenPipeline}>View pipeline <IconArrowUpRight size={15}/></Button>}/>
  <MetricGroup className="mb-revenue-metrics" items={[
   {label:'Pilot payments',value:moneyOrDash(facts.pilotPayments),note:hasMoney(facts.pilotPayments)?'Confirmed received payments':'Payment data not connected'},
   {label:'New signed MRR',value:moneyOrDash(facts.newSignedMrr),note:hasMoney(facts.newSignedMrr)?'Signed in the reporting cycle':'Signature dates not tracked'},
   {label:'Active MRR',value:moneyOrDash(facts.activeMrr),note:hasMoney(facts.activeMrr)?'Active recurring contracts':'Active status not tracked'},
  ]}/>
  <div className="mb-deal-evidence"><span><IconInfoCircle size={15}/> From tracked opportunities</span><strong>{usMoney(wonPilotValue)} won pilot value</strong><span className="mb-divider-dot">·</span><strong>{usMoney(wonRetainerMrr)}/mo won retainer value</strong><span className="mb-evidence-note">Won deal value is not evidence of payment or active MRR.</span></div>
  <div className="mb-revenue-bottom"><div className="mb-revenue-mix"><OpportunityDonut opportunities={opportunities}/></div><div className="mb-revenue-horizon"><DateHorizon opportunities={opportunities} now={now}/></div></div>
  <div className="mb-stage-section"><div className="mb-stage-title"><h3>Opportunity distribution</h3><span>By current CRM stage</span></div><PipelineStageChart opportunities={opportunities}/></div>
 </Surface>;
}
