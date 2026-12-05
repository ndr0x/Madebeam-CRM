import React, { useEffect, useRef, useState } from 'react';
import {
 IconAlertCircle, IconArrowRight, IconBook2, IconBriefcase,
 IconAccounts, IconBuilding, IconCalendar, IconCheck, IconChevronRight, IconClock, IconCopy,
 IconDots, IconFilter, IconFolder, IconHome,
 IconLayoutGrid, IconLink, IconListDetails, IconMail, IconMicrophone,
 IconNotes, IconPalette, IconPhone, IconPhoneOff, IconPlus, IconSearch, IconShieldCheck, IconTrash, IconUser, IconUserCircle, IconWorld, IconX
} from '../components/product-icons';
import { IconArrowUpRight as ArrowUpRightIcon, IconCircleCheck as CheckCircleIcon, IconClock as ClockIcon, MadebeamIcon } from '../components/product-icons';
import iconManifest from '../assets/icons/manifest.json';
import type { MadebeamIconName } from '../components/product-icons';
import { format, addDays } from 'date-fns';
import {
 ActionMenu, Avatar, Button, Check, DatePicker, Divider, Drawer, EmptyState,
 Field, HelperNotice, IconButton, Input, Keycap, Modal, Pill, Progress,
 SearchInput, Segmented, Select, Surface, Switch, Tabs, Textarea
} from '../components/ui';
import {
 AccountLogo, CompanyLine, ContactCard, InfoPair, MetricCard, Person, ViewHeader
} from '../components/crm';
import { demoContacts, dispositions, stages } from '../data/demo';
import { SessionControls, DispositionPicker } from '../components/dialer';
import { CallIsland } from '../components/call-island';
import { OrbProgressAction, OrbActionButton, OrbCharacter } from '../components/orb-progress';
import type { OrbActionStatus } from '../components/orb-progress';
import type { OrbSpeed } from '../lib/orb-motion';
import { MetricGroup, CallsChart, OutcomeTiles, OpportunityDonut, PipelineStageChart, RevenueOverviewPanel } from '../components/analytics';
import type { DailyCallRecord } from '../components/analytics';
import { seedOpportunities } from '../data/demo';
import {
 StatusSpecimen, BreadcrumbSpecimen, FilterSpecimen, InlineEditSpecimen,
 TagSpecimen, RadioSpecimen, AccordionSpecimen, TooltipSpecimen,
 AvatarSpecimen, TimelineSpecimen, StepperSpecimen, NoticeSpecimen,
 ReadinessSpecimen, ContactSpecimen, TableSpecimen, CopySpecimen
} from './PatternSpecimens';

type CategoryId = 'iconography'|'foundations'|'actions'|'fields'|'navigation'|'data'|'crm'|'overlays'|'records'|'patterns';
type CatalogEntry = {key:string;name:string;description:string;source:string;preview:React.ReactNode;wide?:boolean;column?:boolean;tall?:boolean;grid?:boolean};
type CatalogGroup = {id:CategoryId;name:string;description:string;entries:CatalogEntry[]};
const first = demoContacts[0];
const second = demoContacts[1];
const third = demoContacts[4];
const iso = (date:Date)=>format(date,'yyyy-MM-dd');
const colorTokens:[string,string][]=[
 ['Canvas','#FFFFFF'],['Ink','#202020'],['Muted','#929292'],['Border','#E6E6E6'],
 ['Subtle','#F5F5F5'],['Link blue','#329EF1'],['Blue 600','#2A5FFF'],['Blue 300','#9AB3FF'],['Blue 100','#E0E8FF'],
 ['Mint','#DFF9D8'],['Rose','#FFE0EB']
];


const sampleDaily:DailyCallRecord[] = [
 {date:'2026-11-07',dials:7,connections:1,decisionMakers:1},
 {date:'2026-11-08',dials:0,connections:0,decisionMakers:0},
 {date:'2026-11-09',dials:18,connections:5,decisionMakers:3},
 {date:'2026-11-10',dials:12,connections:3,decisionMakers:1},
 {date:'2026-11-11',dials:21,connections:7,decisionMakers:5},
 {date:'2026-11-12',dials:16,connections:4,decisionMakers:2},
 {date:'2026-11-13',dials:23,connections:6,decisionMakers:4},
]; // Demonstration-only values for the component catalogue. Not CRM data.

/** Interactive specimen: all controls manipulate local demo state, never CRM records. */
function CallIslandSpecimen({kind}:{kind:'brand'|'profile'}) {
 const [active,setActive]=useState(true);
 const [connected,setConnected]=useState(true);
 const [seconds,setSeconds]=useState(3);
 const [queuePaused,setQueuePaused]=useState(false);
 const [muted,setMuted]=useState(false);
 const [compact,setCompact]=useState(kind==='brand');
 useEffect(()=>{if(!active)return;const interval=window.setInterval(()=>setSeconds(value=>value+1),1000);return()=>window.clearInterval(interval)},[active]);
 const reset=()=>{setActive(true);setConnected(true);setSeconds(3);setQueuePaused(false);setMuted(false);setCompact(kind==='brand')};
 return <div className="ds-island-specimen"><div className="ds-island-specimen-head"><span>{kind==='brand'?'Company mark':'Contact placeholder'} · Sample identity</span><div className="ds-inline"><Button size="sm" disabled={!active} onClick={()=>setConnected(value=>!value)}>{connected?'Switch to dialing':'Simulate connection'}</Button>{!active&&<Button size="sm" tone="solid" onClick={reset}>Restart demo</Button>}</div></div>{active?<CallIsland
  contactName="Eric Glyman"
  elapsedSeconds={seconds}
  status={connected?'connected':'dialing'}
  visual={kind==='brand'?{kind:'brand',background:'#E4F915',demoMark:true,name:'Sample account'}:{kind:'profile',background:'#30001D',name:'Eric Glyman'}}
  queuePaused={queuePaused}
  muted={muted}
  onEndCall={()=>setActive(false)}
  onToggleQueuePause={()=>setQueuePaused(value=>!value)}
  onToggleMute={()=>setMuted(value=>!value)}
  compact={compact}
  onToggleCompact={()=>setCompact(value=>!value)}
 />:<div className="ds-island-ended"><span>Call ended · disposition required</span><Button size="sm" onClick={reset}>New demo call</Button></div>}
 <p className="ds-island-specimen-note">{queuePaused?'Queue progression is paused after this call. ':'Queue progression is active. '}{muted?'Simulated microphone is muted. ':''}Select the tile to {compact?'expand':'minimize'}.</p>
 </div>;
}

/** Real reusable loading/feedback primitives with local demonstration-only actions. */
function OrbProgressSpecimen(){
 const [status,setStatus]=useState<OrbActionStatus>('working');
 const [speed,setSpeed]=useState<OrbSpeed>('balanced');
 const [eyeMotion,setEyeMotion]=useState(.68);
 const [determinate,setDeterminate]=useState(false);
 const [progress,setProgress]=useState(37);
 const [runningDemo,setRunningDemo]=useState(false);
 useEffect(()=>{
  if(!runningDemo)return;
  const id=window.setInterval(()=>{
   setProgress(v=>{
    if(v>=100){window.clearInterval(id);setRunningDemo(false);setStatus('success');return 100;}
    return Math.min(100,v+4);
   });
  },165);
  return()=>window.clearInterval(id);
 },[runningDemo]);
 const begin=()=>{setRunningDemo(false);setProgress(0);setDeterminate(true);setStatus('working');window.setTimeout(()=>setRunningDemo(true),0)};
 return <div className="orb-action-specimen">
  <div className="orb-specimen-controls">
   <label>State <select aria-label="Orb state" value={status} onChange={e=>{setRunningDemo(false);setStatus(e.target.value as OrbActionStatus)}}><option value="idle">Idle</option><option value="working">Working</option><option value="success">Success</option><option value="error">Error</option></select></label>
   <label>Motion <select aria-label="Orb speed" value={speed} onChange={e=>setSpeed(e.target.value as OrbSpeed)}><option value="calm">Calm · 7.2s</option><option value="balanced">Balanced · 5.6s</option><option value="quick">Quick · 4.2s</option></select></label>
   <label>Eyes <input aria-label="Eye motion amplitude" type="range" min="0" max="1" step=".05" value={eyeMotion} onChange={e=>setEyeMotion(Number(e.target.value))}/></label>
   <label><input type="checkbox" checked={determinate} onChange={e=>setDeterminate(e.target.checked)}/> Known progress</label>
  </div>
  <div className="orb-specimen-surface">
   <div className="orb-specimen-card"><OrbProgressAction status={status} speed={speed} eyeMotion={eyeMotion} title={status==='success'?'Records ready':status==='error'?'Could not finish':status==='idle'?'Ready to start':'Preparing your records'} description={status==='success'?'The local demonstration completed.':status==='error'?'No changes were made. Retry the sample action.':'Checking and organizing the selected accounts.'} progress={determinate?progress:null} size={70}/></div>
   <div className="orb-specimen-card"><div className="orb-specimen-stack"><OrbActionButton status={status} speed={speed} eyeMotion={eyeMotion} onClick={begin}>{status==='working'?'Processing':status==='success'?'Finished':status==='error'?'Retry action':'Prepare records'}</OrbActionButton><div style={{display:'flex',gap:12,alignItems:'center'}}><OrbCharacter status={status} speed={speed} eyeMotion={eyeMotion} size={38}/><OrbCharacter status={status} speed={speed} eyeMotion={eyeMotion} size={25}/><span style={{fontSize:12,color:'#9A9A9A'}}>Compact sizes</span></div></div></div>
  </div>
  <div className="orb-specimen-controls"><Button size="sm" tone="solid" onClick={begin}>Run simulated action</Button><Button size="sm" onClick={()=>{setRunningDemo(false);setDeterminate(false);setStatus('working')}}>Indeterminate</Button>{determinate&&<label>Progress <input type="range" aria-label="Known progress percentage" min="0" max="100" value={progress} onChange={e=>{setRunningDemo(false);setProgress(Number(e.target.value))}}/> {progress}%</label>}</div>
  <p className="orb-specimen-note">All values and actions here are a local UI demonstration. No records are processed. An indeterminate action never claims an invented completion percentage. Reduced-motion preferences keep the character static.</p>
 </div>;
}

export function DesignSystemPage({notify}:{notify:(message:string)=>void}){
 const scroller=useRef<HTMLDivElement>(null);
 const [category,setCategory]=useState<'all'|CategoryId>('all');
 const [query,setQuery]=useState('');
 const [buttonClicked,setButtonClicked]=useState(false);
 const [fieldValue,setFieldValue]=useState('');
 const [searchValue,setSearchValue]=useState('');
 const [note,setNote]=useState('');
 const [savedNote,setSavedNote]=useState('');
 const [choice,setChoice]=useState('Pilot');
 const [date,setDate]=useState(iso(addDays(new Date(),7)));
 const [billing,setBilling]=useState('Monthly');
 const [tab,setTab]=useState('Activity');
 const [segment,setSegment]=useState('All');
 const [selectedContact,setSelectedContact]=useState(first.id);
 const [switchOn,setSwitchOn]=useState(true);
 const [checkbox,setCheckbox]=useState(true);
 const [taskDone,setTaskDone]=useState(false);
 const [callPhase,setCallPhase]=useState<'idle'|'dialing'|'connected'|'wrap'>('idle');
 const [previewSession,setPreviewSession]=useState(false);const [previewPaused,setPreviewPaused]=useState(false);const [previewDone,setPreviewDone]=useState(0);
 const [outcome,setOutcome]=useState('');
 const [modal,setModal]=useState(false);
 const [drawer,setDrawer]=useState(false);
 const [command,setCommand]=useState(false);
 const [formName,setFormName]=useState('Campaign production pilot');
 const [validation,setValidation]=useState('');
 const [demoEmail,setDemoEmail]=useState('not-an-email');

 const copyCode = async (source:string)=>{
  try { await navigator.clipboard.writeText(source); notify(`Copied: ${source}`); }
  catch { notify(`Component reference: ${source}`); }
 };
 const chooseCategory=(id:'all'|CategoryId)=>{setCategory(id);scroller.current?.scrollTo({top:0,behavior:'smooth'});};
 const successToast=(name:string)=>notify(`${name} selected in component preview`);
 const curatedGroupNames = ['Navigation','Calling','Records','Controls','Analytics'] as const;
 const iconItems = (group:string) => iconManifest.filter(icon=>icon.group===group);
 const iconGallery = (group:string) => <div className="mb-icon-gallery">{iconItems(group).map(icon=><button type="button" className="mb-icon-sample" key={icon.name} title={`Original SVG: ${icon.source} · Click to copy component usage`} onClick={()=>void copyCode(`<MadebeamIcon name="${icon.name}" size={18} />`)}><MadebeamIcon name={icon.name as MadebeamIconName} size={22}/><span>{icon.name}</span></button>)}</div>;
 const categories:CatalogGroup[]=[
  {id:'iconography',name:'Madebeam icons',description:'Your visually selected icons with semantic names; click an icon to copy its component usage.',entries:curatedGroupNames.map(group=>({key:`custom-icon-${group.toLowerCase()}`,name:`${group} icons`,description:`Curated ${group.toLowerCase()} symbols from the custom 221-SVG library. Original filenames recorded in the manifest.`,source:'src/assets/icons/manifest.json · components/product-icons.tsx',wide:true,preview:iconGallery(group)}))},
  {id:'foundations',name:'Foundations',description:'Color, typography, geometry, iconography and surface hierarchy.',entries:[
   {key:'tokens',name:'Color tokens',description:'Neutrals structure the UI; color appears only on actionable or meaningful states.',source:'src/index.css · @theme',wide:true,preview:<div className="ds-swatch-grid">{colorTokens.map(([name,hex])=><div className="ds-swatch" key={name}><div className="ds-swatch-color" style={{background:hex}}/><strong>{name}</strong><small>{hex}</small></div>)}</div>},
   {key:'type',name:'Typography',description:'Port Sans Regular (400), locally served; intentional 14–24px scale.',source:'src/index.css · Port Sans',preview:<div className="ds-types">{[24,22,20,18,16,14].map(size=><div className="ds-type-row" key={size}><span>{size}px</span><strong style={{fontSize:size}}>{size===24?'Command center':size===22?'Prospects':size===20?'Account overview':size===18?'Campaign production':size===16?'Contact details':'Secondary details and field labels'}</strong></div>)}</div>},
   {key:'geometry',name:'Shape and stroke',description:'Nested surfaces, 1px outlines, generous radius and capsule controls.',source:'src/index.css · --panel-radius',preview:<div className="ds-radii"><div className="ds-radius" style={{borderRadius:26}}>26px / Shell</div><div className="ds-radius" style={{borderRadius:24}}>24px / Card</div><div className="ds-radius" style={{borderRadius:14}}>14px / Tile</div><div className="ds-radius" style={{borderRadius:999}}>Pill / 999px</div></div>},
   {key:'icons',name:'Icon treatment',description:'Curated Madebeam SVGs with fallback icons for missing semantic shapes, typically 16–20px.',source:'components/product-icons.tsx · MadebeamIcon',preview:<div className="ds-icon-grid">{[[<IconHome size={21} stroke={1.7}/>, 'Home'],[<IconPhone size={21} stroke={1.7}/>, 'Phone'],[<IconBriefcase size={21} stroke={1.7}/>, 'Deal'],[<IconCalendar size={21} stroke={1.7}/>, 'Date'],[<IconNotes size={21} stroke={1.7}/>, 'Notes'],[<ArrowUpRightIcon width={21}/>, 'External'],[<CheckCircleIcon width={21}/>, 'Success'],[<ClockIcon width={21}/>, 'Time']].map(([ic,label],i)=><div className="ds-icon-item" key={i}>{ic}<span>{label}</span></div>)}</div>},
   {key:'surfaces',name:'Surface and divider',description:'The white bordered container used by both CRM screens and the catalogue.',source:'components/ui.tsx · Surface, Divider',preview:<div className="ds-stack"><Surface style={{padding:18,borderRadius:18}}><span>Standard surface</span><Divider className="mt-4"/><p style={{color:'#929292',marginTop:14}}>Soft separation without elevated or decorative containers.</p></Surface></div>}
  ]},
  {id:'actions',name:'Actions and states',description:'Buttons, intent colors, compact controls and status chips.',entries:[
   {key:'buttons',name:'Button variants',description:'Base, primary, neutral, contextual, success and call actions.',source:'components/ui.tsx · Button',wide:true,preview:<div className="ds-inline"><Button onClick={()=>successToast('Outline')}>Explore this</Button><Button tone="solid" icon={<IconPlus size={17}/>} onClick={()=>successToast('Primary')}>Create opportunity</Button><Button tone="neutral" onClick={()=>successToast('Neutral')}>Schedule task</Button><Button tone="blue" icon={<IconCalendar size={16}/>} onClick={()=>successToast('Blue')}>Book</Button><Button tone="mint" onClick={()=>successToast('Mint')}>Callable</Button><Button tone="pink" icon={<IconPhone size={16}/>} onClick={()=>successToast('Call')}>Call</Button><Button tone="ghost" onClick={()=>successToast('Ghost')}>More details</Button></div>},
   {key:'sizes',name:'Size and disabled behavior',description:'Small, regular and large buttons with non-interactive disabled state.',source:'components/ui.tsx · Button',preview:<div className="ds-inline"><Button size="sm" onClick={()=>successToast('Small')}>Small</Button><Button size="md" onClick={()=>successToast('Regular')}>Regular</Button><Button size="lg" tone="solid" onClick={()=>successToast('Large')}>Large</Button><Button disabled>Disabled</Button></div>},
   {key:'icons-buttons',name:'Icon-only actions',description:'Accessible labels and subtle hover surfaces.',source:'components/ui.tsx · IconButton',preview:<div className="ds-inline"><IconButton label="Add" icon={<IconPlus size={19}/>} onClick={()=>successToast('Add')}/><IconButton label="Search" icon={<IconSearch size={19}/>} onClick={()=>setCommand(true)}/><IconButton label="Delete" icon={<IconTrash size={19}/>} onClick={()=>successToast('Delete')}/><IconButton label="More" icon={<IconDots size={19}/>} onClick={()=>successToast('More')}/><IconButton label="Toggle pinned" active={buttonClicked} icon={<IconCheck size={19}/>} onClick={()=>setButtonClicked(v=>!v)}/><Pill tone={buttonClicked?'blue':'outline'}>{buttonClicked?'Pinned':'Unpinned'}</Pill></div>},
   {key:'statuses',name:'Pills and semantic status',description:'Neutral, tier, eligible, caution, exclusion and outline treatments.',source:'components/ui.tsx · Pill',preview:<div className="ds-inline"><Pill>Prospecting</Pill><Pill tone="gray">Queued</Pill><Pill tone="blue">Tier A</Pill><Pill tone="mint">Callable</Pill><Pill tone="yellow">Needs review</Pill><Pill tone="pink">Do not call</Pill><Pill tone="outline">Draft</Pill></div>},
   {key:'shortcut',name:'Keyboard keycaps',description:'Key glyphs used for navigation and call-desk shortcuts.',source:'components/ui.tsx · Keycap',preview:<div className="ds-inline"><Keycap>⌘ K</Keycap><Keycap>Ctrl K</Keycap><Keycap>D</Keycap><Keycap>N</Keycap><Keycap>Esc</Keycap></div>}
  ]},
  {id:'fields',name:'Form controls',description:'Reusable input shells, selection mechanisms and form states.',entries:[
   {key:'input',name:'Text field',description:'Label, placeholder, interactive focus and filled state.',source:'components/ui.tsx · Field, Input',preview:<Field label="Opportunity name" required><Input placeholder="Campaign production pilot" value={fieldValue} onChange={e=>setFieldValue(e.target.value)} /></Field>},
   {key:'search',name:'Search input',description:'Icon-leading search for accounts, records and the command palette.',source:'components/ui.tsx · SearchInput',preview:<div className="ds-stack"><SearchInput placeholder="Search people or agencies" value={searchValue} onChange={setSearchValue}/>{searchValue&&<Pill tone="outline">Searching for “{searchValue}”</Pill>}</div>},
   {key:'textarea',name:'Multiline textarea',description:'Note editor with the same stroke and radius as the single-line input.',source:'components/ui.tsx · Textarea',preview:<div className="ds-stack"><Field label="Account notes"><Textarea rows={4} value={note} onChange={e=>setNote(e.target.value)} placeholder="What did you learn during the call?"/></Field></div>},
   {key:'select',name:'Custom select and dropdown',description:'Floating menu with single-selection semantics and keyboard-safe dismiss.',source:'components/ui.tsx · Select',preview:<Field label="Revenue type"><Select value={choice} onChange={setChoice} options={[{value:'Pilot',label:'Pilot',description:'One-time commercial value'},{value:'Retainer',label:'Retainer',description:'Recurring monthly value'},{value:'Project',label:'One-time project'}]}/></Field>},
   {key:'calendar',name:'Madebeam date picker',description:'Owner-approved date-dot icon across every date control; month grid and Today, Tomorrow, Next week shortcuts.',source:'components/ui.tsx · DatePicker',preview:<Field label="Target close date"><DatePicker value={date} onChange={setDate}/></Field>},
   {key:'segmented',name:'Segmented control',description:'Compact mutually exclusive selection without visual clutter.',source:'components/ui.tsx · Segmented',preview:<div className="ds-stack"><Segmented value={billing} onChange={setBilling} options={[{value:'Monthly',label:'Monthly'},{value:'Quarterly',label:'Quarterly'}]}/><p className="muted">Viewing {billing.toLowerCase()} billing.</p></div>},
   {key:'tabs',name:'Underline tabs',description:'Panel navigation and active view feedback.',source:'components/ui.tsx · Tabs',preview:<div className="ds-stack"><Tabs value={tab} onChange={setTab} options={[{value:'Activity',label:'Activity',icon:<IconClock size={16}/>},{value:'Account context',label:'Account context',icon:<IconUserCircle size={16}/>},{value:'Notes',label:'Notes',icon:<IconNotes size={16}/>} ]}/><p className="muted">{tab} panel selected</p></div>},
   {key:'checkbox',name:'Checkbox',description:'Used for batch selection and task completion.',source:'components/ui.tsx · Check',preview:<Check label="Include in next calling batch" checked={checkbox} onChange={setCheckbox}/>},
   {key:'toggle',name:'Switch',description:'Binary preference with an explicit checked state.',source:'components/ui.tsx · Switch',preview:<div className="ds-stack"><Switch label="Auto-advance after disposition" checked={switchOn} onChange={setSwitchOn}/><p className="muted">{switchOn?'Auto-advance enabled':'Auto-advance disabled'}</p></div>},
   {key:'validation',name:'Validation and read-only states',description:'Inline errors without introducing a different control grammar.',source:'components/ui.tsx · Field, Input, HelperNotice',preview:<div className="ds-stack"><Field label="Contact email"><Input value={demoEmail} onChange={e=>setDemoEmail(e.target.value)} placeholder="name@agency.com" /></Field>{demoEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(demoEmail)&&<HelperNotice tone="warning">Enter a valid email address.</HelperNotice>}<Field label="Source"><Input readOnly value="Demo contact" /></Field></div>}
  ]},
  {id:'navigation',name:'Navigation patterns',description:'Rail, route labels, filters, toolbars and contextual menus.',entries:[
   {key:'rail',name:'Icon rail',description:'Compact left navigation with a single clearly selected destination.',source:'App.tsx · SideNav',preview:<div className="ds-mini-rail"><div>{[[<IconHome size={19}/>, 'Home'],[<IconAccounts size={19}/>, 'Accounts'],[<IconFolder size={19}/>, 'Batches'],[<IconPhone size={19}/>, 'Dialer'],[<IconPalette size={19}/>, 'Design']].map(([ic,label],i)=><button key={i} title={String(label)} aria-label={String(label)} className={`side-nav-item ${i===4?'active':''}`} onClick={()=>notify(`${label} rail item preview`)}>{ic}</button>)}</div></div>},
   {key:'breadcrumb',name:'Breadcrumb and context',description:'Location hierarchy used in the optional workspace context header.',source:'App.tsx · .app-breadcrumb',preview:<div className="ds-inline"><span className="muted">Madebeam</span><IconChevronRight size={15} color="#aaa"/><span>Call desk</span><IconChevronRight size={15} color="#aaa"/><strong style={{fontWeight:400}}>Prospect activity</strong></div>},
   {key:'page-header',name:'View header',description:'Page title with concise support text and right-aligned contextual actions.',source:'components/crm.tsx · ViewHeader',wide:true,preview:<div style={{width:'100%'}}><ViewHeader title="Prospects" sub="Active calling list for this cycle" right={<><Button onClick={()=>successToast('Build list')}>Build list</Button><Button tone="solid" onClick={()=>successToast('Start dialing')}>Start dialing</Button></>}/></div>},
   {key:'filters',name:'Search and filtered views',description:'Toolbar composition used above tables and account lists.',source:'components/ui.tsx · Segmented, SearchInput',wide:true,preview:<div className="ds-inline" style={{width:'100%',justifyContent:'space-between'}}><Segmented value={segment} onChange={setSegment} options={[{value:'All',label:'All'},{value:'Callable',label:'Callable'},{value:'Tier A',label:'Tier A'}]}/><SearchInput className="ds-toolbar-search" value={searchValue} onChange={setSearchValue} placeholder="Search prospects"/></div>},
   {key:'context-menu',name:'Anchored action menu',description:'Record-level actions with dismiss-on-outside-click behavior.',source:'components/ui.tsx · ActionMenu',preview:<div className="ds-inline"><ActionMenu label="More actions" items={[{id:'open',label:'Open account',icon:<IconUser size={17}/>},{id:'note',label:'Add note',icon:<IconNotes size={17}/>},{id:'remove',label:'Remove from batch',icon:<IconX size={17}/>,destructive:true}]} onAction={id=>notify(`Action selected: ${id}`)}/></div>},
   {key:'command',name:'Command palette entry',description:'Quick navigation trigger with keyboard shortcut.',source:'App.tsx · command palette',preview:<div className="ds-inline"><Button icon={<IconSearch size={17}/>} onClick={()=>setCommand(true)}>Search workspace <Keycap>⌘ K</Keycap></Button><Pill tone="outline">Click to preview</Pill></div>}
  ]},
  {id:'data',name:'Data and CRM components',description:'Shared visual objects for records, metrics, tables, and contact intelligence.',entries:[
   {key:'metric',name:'Metric cards',description:'Numerical performance metric with title, trend icon and supporting context.',source:'components/crm.tsx · MetricCard',wide:true,preview:<div className="ds-inline" style={{width:'100%'}}><MetricCard title="Dials" value="2,640" detail="Current 22-day cycle"/><MetricCard title="Connections" value="396" detail="15% connection rate"/><MetricCard title="Retainers won" value="5" detail="Target 3 per cycle"/></div>},
   {key:'segmented-metrics',name:'Continuous metric group',description:'Exact segmented layout family from the hand-drawn three-metric revenue reference. Illustrative values, not CRM data.',source:'components/analytics.tsx · MetricGroup',wide:true,preview:<MetricGroup items={[{label:'Pilot payments',value:'$4,800'},{label:'New signed MRR',value:'$7,500'},{label:'Active MRR',value:'$22,500'}]}/>},
   {key:'daily-calls-chart',name:'Interactive call-outcome columns',description:'Demo values. Hover or keyboard focus reveals tooltips; legend chips independently toggle connected vs unanswered attempts.',source:'components/analytics.tsx · CallsChart',wide:true,column:true,preview:<CallsChart records={sampleDaily}/>},
   {key:'outcome-tiles',name:'Commercial outcome tiles',description:'Separate non-cohort outcome counts: qualification, previews, won pilots and retainers.',source:'components/analytics.tsx · OutcomeTiles',wide:true,preview:<OutcomeTiles items={[{label:'Qualified accounts',value:12,note:'Buyer commitments'},{label:'Previews accepted',value:7,note:'Unique contacts'},{label:'Paid pilots',value:2,note:'Only when payment verified'},{label:'Retainers',value:1,note:'Closed-won'}]}/>},
   {key:'opportunity-donut',name:'Interactive opportunity mix',description:'Donut is only used for mutually exclusive pilot and retainer deal types; hover or select a legend row.',source:'components/analytics.tsx · OpportunityDonut',wide:true,preview:<div className="mb-revenue-mix"><OpportunityDonut opportunities={seedOpportunities}/></div>},
   {key:'stage-distribution',name:'Opportunity stage columns',description:'Selectable stage distribution, not a conversion funnel. Stage-to-stage rates cannot be inferred from distinct deal counts.',source:'components/analytics.tsx · PipelineStageChart',wide:true,column:true,preview:<PipelineStageChart opportunities={seedOpportunities}/>},
   {key:'revenue-composition',name:'Revenue analytics composition',description:'Real CRM deal values remain separate from buyer-attested cash and active MRR, which require backend evidence.',source:'components/analytics.tsx · RevenueOverviewPanel',wide:true,column:true,preview:<RevenueOverviewPanel opportunities={seedOpportunities} now={new Date('2026-11-13T12:00:00')}/>},
   {key:'avatar',name:'Avatar and company mark',description:'Photo with initials fallback plus brand mark and account identity.',source:'components/ui.tsx · Avatar · components/crm.tsx · AccountLogo',preview:<div className="ds-inline"><Avatar name={first.name} src={first.avatar} size={64}/><Avatar name="Example Prospect" size={52}/><AccountLogo contact={first} size={34}/><CompanyLine contact={third}/></div>},
   {key:'contacts',name:'Selectable contact rows',description:'Prospect list with selected state, identity and account affiliation.',source:'components/crm.tsx · ContactCard',wide:true,preview:<div className="ds-stack" style={{maxWidth:550}}>{[first,second,third].map(c=><ContactCard key={c.id} contact={c} active={selectedContact===c.id} onClick={()=>setSelectedContact(c.id)}/>)}</div>},
   {key:'profile',name:'Contact profile',description:'Person header paired with role and account identity.',source:'components/crm.tsx · Person, CompanyLine',preview:<div className="ds-profile"><Person contact={second} size={76}/><div><h3>{second.name}</h3><p>{second.role}</p><CompanyLine contact={second}/></div></div>},
   {key:'facts',name:'Structured information rows',description:'Low-contrast label and strong value for account context.',source:'components/crm.tsx · InfoPair',preview:<div className="ds-profile-info"><InfoPair icon={<IconBuilding size={17}/>} label="Company"><CompanyLine contact={second}/></InfoPair><InfoPair icon={<IconMail size={17}/>} label="Email">{second.email}</InfoPair><InfoPair icon={<IconWorld size={17}/>} label="Website">{second.website}</InfoPair><InfoPair icon={<IconFilter size={17}/>} label="Tier"><Pill tone="blue">Tier A</Pill></InfoPair></div>},
   {key:'progress',name:'Progress indicator',description:'Subtle inline progress without noisy chart backgrounds.',source:'components/ui.tsx · Progress',preview:<div className="ds-stack"><div className="ds-item-row"><span>Calling batch</span><span className="muted">32 / 80 accounts</span></div><Progress value={40}/></div>},
   {key:'table',name:'Data table',description:'Simple horizontal rules, controlled density and sortable-ready record rows.',source:'src/index.css · .crm-table',wide:true,preview:<div className="ds-table-wrap"><table className="crm-table"><thead><tr><th>Account</th><th>Contact</th><th>Tier</th><th>Status</th><th>Next step</th></tr></thead><tbody>{[first,second,third].map(c=><tr key={c.id}><td><CompanyLine contact={c}/></td><td>{c.name}</td><td><Pill tone={c.tier==='A'?'blue':'gray'}>Tier {c.tier}</Pill></td><td><Pill tone="mint">Ready</Pill></td><td><Button size="sm" onClick={()=>successToast(`Open ${c.name}`)}>Open</Button></td></tr>)}</tbody></table></div>},
   {key:'task',name:'Next action row',description:'Clear ownership, due-date treatment and one-click completion.',source:'App.tsx · Tasks / .task-row',preview:<div className="ds-action-stack"><div className={`task-row ${taskDone?'done':''}`}><button type="button" className={`task-checkbox ${taskDone?'checked':''}`} onClick={()=>setTaskDone(!taskDone)} aria-label={taskDone?'Reopen task':'Complete task'}>{taskDone&&<IconCheck size={15}/>}</button><div className="task-row-content"><strong>Send 12-hour preview outline</strong><p>Maya Bennett · Velocity Partners</p></div><Pill tone="gray">Tomorrow</Pill></div></div>}
  ]},
  {id:'crm',name:'Calling workflow patterns',description:'Workflow-specific compositions that form the power dialer experience.',entries:[
   {key:'call-island',name:'Dynamic call island',description:'Spring-animated black capsule with screenshot-matched compact proportions, continuous identity-tile morph, and staged control reveal. Pause affects next-call queue progression; mute is simulated; the hang-up control opens call wrap-up.',source:'components/call-island.tsx · CallIsland',wide:true,column:true,preview:<div className="ds-island-stack"><CallIslandSpecimen kind="brand"/><CallIslandSpecimen kind="profile"/></div>},
   {key:'session',name:'Session and queue controls',description:'Pause, resume, reset and progress through eligible contacts without cycling answered records.',source:'components/dialer.tsx · SessionControls',preview:<div className="ds-stack" style={{maxWidth:370}}><SessionControls active={previewSession} paused={previewPaused} attempted={previewDone} total={8} remaining={8-previewDone} disabled={false} onStart={()=>{setPreviewSession(true);setPreviewPaused(false);setPreviewDone(0)}} onPause={()=>setPreviewPaused(v=>!v)} onStop={()=>{setPreviewSession(false);setPreviewPaused(false)}}/><Button size="sm" onClick={()=>setPreviewDone(v=>Math.min(8,v+1))} disabled={!previewSession||previewPaused||previewDone===8}>Mark next demo prospect attempted</Button></div>},
   {key:'safe-dispositions',name:'Connection-aware dispositions',description:'An unanswered call cannot be marked as a decision-maker conversation.',source:'components/dialer.tsx · DispositionPicker',wide:true,preview:<div className="ds-stack"><Segmented value={callPhase==='connected'?'Connected':'Unanswered'} onChange={v=>{setCallPhase(v==='Connected'?'connected':'idle');setOutcome('')}} options={[{value:'Unanswered',label:'Unanswered'},{value:'Connected',label:'Connected'}]}/><DispositionPicker answered={callPhase==='connected'} value={outcome} onChange={setOutcome}/></div>},

   {key:'queue',name:'Calling queue selection',description:'Eligible prospect row, active state and selected-list feedback.',source:'components/crm.tsx · ContactCard · App.tsx · Dialer',preview:<div className="ds-stack" style={{maxWidth:470}}><div className="ds-item-row"><strong>Prospects</strong><Pill tone="mint">Callable</Pill></div><ContactCard contact={first} active={selectedContact===first.id} onClick={()=>setSelectedContact(first.id)}/><ContactCard contact={second} active={selectedContact===second.id} onClick={()=>setSelectedContact(second.id)}/><div className="ds-item-row"><span className="muted">Current batch</span><span>Agency expansion</span></div></div>},
   {key:'call',name:'Simulated call control',description:'Idle, dialing, connected and wrap-up phases with deliberate transitions.',source:'App.tsx · Dialer / .active-call-surface',wide:true,preview:<div className="ds-call"><div className="ds-call-top"><span className={`call-dot ${callPhase==='connected'?'connected':''}`}/><span>{callPhase==='idle'?'Ready to dial':callPhase==='dialing'?'Dialing prospect':callPhase==='connected'?'Connected':'Call ended · choose outcome'}</span><strong>{callPhase==='connected'?'00:42':'00:00'}</strong></div><div className="ds-call-actions">{callPhase==='idle'&&<Button tone="pink" icon={<IconPhone size={17}/>} onClick={()=>setCallPhase('dialing')}>Start simulated call</Button>}{callPhase==='dialing'&&<><Button tone="mint" icon={<IconPhone size={17}/>} onClick={()=>setCallPhase('connected')}>Simulate connection</Button><Button onClick={()=>setCallPhase('wrap')}>No answer</Button></>}{callPhase==='connected'&&<><Button tone="neutral" icon={<IconMicrophone size={17}/>} onClick={()=>notify('Mute preview only')}>Mute</Button><Button tone="pink" icon={<IconPhoneOff size={17}/>} onClick={()=>setCallPhase('wrap')}>End conversation</Button></>}{callPhase==='wrap'&&<Button onClick={()=>{setCallPhase('idle');setOutcome('')}}>Reset preview</Button>}</div><p className="ds-call-note">No live telephony. These controls change local demonstration state only.</p></div>},
   {key:'disposition',name:'Call disposition selection',description:'Distinct outcomes used to classify an interaction before advancing.',source:'App.tsx · .outcome-chip · data/demo.ts',wide:true,preview:<div className="ds-stack"><div className="ds-outcomes">{dispositions.slice(0,7).map(d=><button key={d.id} type="button" className={`outcome-chip ${outcome===d.id?'chosen':''}`} onClick={()=>setOutcome(d.id)}>{d.label}</button>)}</div><div className="ds-inline"><Pill tone={outcome?'blue':'gray'}>{outcome?dispositions.find(d=>d.id===outcome)?.label:'No disposition selected'}</Pill><Button size="sm" tone="solid" disabled={!outcome} onClick={()=>notify('Sample disposition recorded (gallery only)')}>Save outcome</Button></div></div>},
   {key:'activity',name:'Activity timeline',description:'Chronological call, note, and follow-up entries.',source:'App.tsx · .activity-feed',preview:<div className="ds-activity">{[[<IconPhone size={17}/>, 'Connected with Maya Bennett','Campaign launch context confirmed · Today'],[<IconCalendar size={17}/>, 'Next action scheduled','Send preview outline · Tomorrow'],[<IconNotes size={17}/>, 'Account note added','Campaign needs review · Yesterday']].map(([ic,title,detail],i)=><div className="activity-item" key={i}><span className="activity-symbol">{ic}</span><div><strong>{title}</strong><p>{detail}</p></div></div>)}</div>},
   {key:'note-composer',name:'Quick note composer',description:'Short note input and a compact, explicit save action.',source:'App.tsx · .quick-note',preview:<div className="ds-stack"><div className="ds-composer"><Textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Write a note about this conversation..."/><div className="ds-composer-footer"><div className="ds-inline"><IconNotes size={17} color="#aaa"/><IconLink size={17} color="#aaa"/></div><IconButton label="Save note" icon={<IconArrowRight size={18}/>} onClick={()=>{if(!note.trim())return;setSavedNote(note);setNote('');notify('Sample note saved inside the gallery')}}/></div></div>{savedNote&&<Pill tone="mint">Saved: {savedNote.slice(0,44)}{savedNote.length>44?'…':''}</Pill>}</div>},
   {key:'buyer-brief',name:'Account intelligence card',description:'Role, account signal, commercial hypothesis and stage in a quiet bordered panel.',source:'App.tsx · Dialer account context',preview:<div className="ds-demo-panel"><div className="ds-inline" style={{justifyContent:'space-between',marginBottom:14}}><CompanyLine contact={second}/><Pill tone="blue">Tier A</Pill></div><h3>{second.signal}</h3><p>{second.pain}</p><Divider/><div className="ds-item-row"><span className="muted">Working stage</span><Pill tone="gray">Prospecting</Pill></div></div>},
   {key:'opportunity',name:'Opportunity creation',description:'A multi-field commercial form inside the same nested modal pattern.',source:'App.tsx · OpportunityDialog',preview:<div className="ds-demo-panel"><h3>Campaign production pilot</h3><p>One-time pilot · $1,800 · Qualified</p><Button tone="solid" onClick={()=>setModal(true)} icon={<IconPlus size={16}/>}>Create opportunity</Button></div>}
  ]},
  {id:'records',name:'Records and tables',description:'Scalable records, selection, filtering, editing and context.',entries:[
   {key:'extended-breadcrumb',name:'Record breadcrumbs',description:'Clickable parent levels and clearly labeled current location.',source:'components/component-patterns.tsx · Breadcrumbs',preview:<BreadcrumbSpecimen notify={notify}/>},
   {key:'extended-filters',name:'Filter chips',description:'Multi-filter toggles with active and reset states.',source:'components/component-patterns.tsx · FilterChips',wide:true,preview:<FilterSpecimen/>},
   {key:'extended-status',name:'Live status dot',description:'Semantic dot labels for readiness, review, warning and exclusion.',source:'components/component-patterns.tsx · StatusDot',wide:true,preview:<StatusSpecimen/>},
   {key:'extended-edit',name:'Inline field editor',description:'Save or cancel in context, including Enter and Escape keyboard behavior.',source:'components/component-patterns.tsx · InlineEdit',preview:<InlineEditSpecimen/>},
   {key:'extended-tags',name:'Editable tags',description:'De-duplicated tags with keyboard addition and deletion.',source:'components/component-patterns.tsx · TagEditor',preview:<TagSpecimen/>},
   {key:'extended-avatar',name:'Avatar stack',description:'Overlapping contact identities with an overflow count.',source:'components/component-patterns.tsx · AvatarStack',preview:<AvatarSpecimen/>},
   {key:'extended-table',name:'Sortable data table',description:'Typed row rendering, sortable headings, per-page selection, empty results and pagination.',source:'components/component-patterns.tsx · DataTable, Pagination',wide:true,column:true,preview:<TableSpecimen/>},
   {key:'extended-contact',name:'Compact contact card',description:'Self-contained record overview with context actions; call preview never starts telephony.',source:'components/component-patterns.tsx · ContactMiniCard',preview:<ContactSpecimen notify={notify}/>},
   {key:'extended-copy',name:'Copyable field',description:'An accessible clipboard action for domains, identifiers and URLs.',source:'components/component-patterns.tsx · CopyField',preview:<CopySpecimen notify={notify}/>}
  ]},
  {id:'patterns',name:'Interaction patterns',description:'Composable workflows, guidance, progress and disclosure patterns.',entries:[
   {key:'extended-radio',name:'Radio option cards',description:'Larger mutually exclusive controls for important settings.',source:'components/component-patterns.tsx · RadioCards',wide:true,preview:<RadioSpecimen/>},
   {key:'extended-accordion',name:'Disclosure accordion',description:'Clear disclosure affordances, optional descriptions and ARIA-expanded state.',source:'components/component-patterns.tsx · Accordion',preview:<AccordionSpecimen/>},
   {key:'extended-tooltip',name:'Context tooltips',description:'Focus and hover-discoverable guidance without crowding controls.',source:'components/component-patterns.tsx · Tooltip',preview:<TooltipSpecimen/>},
   {key:'extended-timeline',name:'Activity timeline',description:'An ordered, semantic call and account-event presentation.',source:'components/component-patterns.tsx · ActivityTimeline',preview:<TimelineSpecimen/>},
   {key:'extended-stepper',name:'Workflow stepper',description:'Interactive current, past and upcoming stages.',source:'components/component-patterns.tsx · Stepper',wide:true,preview:<StepperSpecimen/>},
   {key:'extended-notice',name:'Semantic notices',description:'Status alerts with descriptive text and optional dismissal.',source:'components/component-patterns.tsx · Notice',preview:<NoticeSpecimen/>},
   {key:'extended-readiness',name:'Session readiness checklist',description:'Display-only internal checklist with visible demo-only guardrail.',source:'components/component-patterns.tsx · ReadinessChecklist',preview:<ReadinessSpecimen/>}
  ]},
  {id:'overlays',name:'Feedback and overlays',description:'Modals, drawers, notifications, empty states and exceptional conditions.',entries:[
   {key:'orb-progress',name:'Agent Orb · Progress actions',description:'Your black-orb character becomes a stateful loading and completion primitive with controlled motion, eye direction, progress evidence, and reduced-motion handling.',source:'components/orb-progress.tsx · OrbCharacter · OrbProgressAction · OrbActionButton',wide:true,column:true,preview:<OrbProgressSpecimen/>},
   {key:'modal',name:'Nested modal',description:'Centered dialog, nested hairline border, title and footer actions.',source:'components/ui.tsx · Modal',preview:<Button onClick={()=>setModal(true)} icon={<IconBriefcase size={17}/>}>Open opportunity modal</Button>},
   {key:'drawer',name:'Context drawer',description:'Right-hand contextual surface with a dismissible backdrop.',source:'components/ui.tsx · Drawer',preview:<Button onClick={()=>setDrawer(true)} icon={<IconUserCircle size={17}/>}>Open contact drawer</Button>},
   {key:'feedback',name:'Inline notices',description:'Neutral assistance and warning states used next to decisions.',source:'components/ui.tsx · HelperNotice',wide:true,preview:<div className="ds-stack"><HelperNotice>Logging a disposition updates the simulated workspace state.</HelperNotice><HelperNotice tone="warning">This prospect requires review before calling.</HelperNotice></div>},
   {key:'toasts',name:'Toast confirmation',description:'Temporary feedback after successful user actions.',source:'components/ui.tsx · Toast',preview:<div className="ds-inline"><Button tone="solid" onClick={()=>notify('Sample record saved')}>Show success toast</Button><Button onClick={()=>notify('No live telephony is connected')}>Show informational toast</Button></div>},
   {key:'empty',name:'Empty state',description:'Clear explanation plus optional next action.',source:'components/ui.tsx · EmptyState',preview:<EmptyState icon={<IconListDetails size={23}/>} title="No outstanding actions" description="Scheduled follow-ups will appear here." action={<Button size="sm" onClick={()=>notify('Create action preview')}>Create next action</Button>}/>},
   {key:'loading',name:'Loading skeleton',description:'Neutral placeholders for async-bound data without fake content.',source:'src/index.css · .ds-skeleton',preview:<div className="ds-skeletons"><div className="ds-skeleton" style={{width:'38%'}}/><div className="ds-skeleton" style={{width:'86%'}}/><div className="ds-skeleton" style={{width:'66%'}}/></div>},
   {key:'confirmation',name:'Destructive confirmation',description:'Provide an explicit confirmation before changes with irreversible impact.',source:'components/ui.tsx · Modal',preview:<Button icon={<IconTrash size={17}/>} onClick={()=>setValidation('confirm')}>Show confirmation</Button>}
  ]}
 ];
 const term=query.trim().toLowerCase();
 const visible=categories.map(group=>({...group,entries:group.entries.filter(entry=>(category==='all'||category===group.id)&&(!term||`${entry.name} ${entry.description} ${entry.source} ${group.name}`.toLowerCase().includes(term)))})).filter(group=>group.entries.length);
 const allCount=categories.reduce((n,g)=>n+g.entries.length,0);
 const groupCount=(id:CategoryId)=>categories.find(g=>g.id===id)?.entries.length||0;
 const previewModal=<Modal open={modal} onClose={()=>setModal(false)} title="Create opportunity" icon={<IconBriefcase size={19}/>} footer={<><Button onClick={()=>setModal(false)}>Cancel</Button><Button tone="solid" onClick={()=>{setModal(false);notify('Example opportunity form submitted')}} disabled={!formName.trim()}>Create opportunity</Button></>}><div className="opportunity-form"><Field label="Opportunity name" required><Input value={formName} onChange={e=>setFormName(e.target.value)}/></Field><div className="form-grid-2"><Field label="Account"><Input readOnly value={second.company}/></Field><Field label="Revenue type"><Select value={choice} onChange={setChoice} options={[{value:'Pilot',label:'Pilot'},{value:'Retainer',label:'Retainer'}]}/></Field></div><div className="form-grid-2"><Field label="Deal size"><Input readOnly value={choice==='Pilot'?'$1,800':'$5,000 /mo'}/></Field><Field label="Stage"><Select value="Qualified" onChange={()=>{}} options={stages.map(s=>({label:s,value:s}))}/></Field></div><Field label="Target close date"><DatePicker value={date} onChange={setDate}/></Field><Field label="Next action"><Input defaultValue="Review proposal with decision-maker"/></Field></div></Modal>;
 return <div className="page-scroll ds-page" ref={scroller}>
  <ViewHeader title="Design system" sub="One inspectable library for the primitives, components and workflows behind the CRM." right={<><Pill tone="outline">Prototype</Pill><Button tone="solid" icon={<IconBook2 size={17}/>} onClick={()=>chooseCategory('all')}>All components</Button></>}/>
  <div className="ds-summary"><span className="ds-summary-item"><strong>{allCount}</strong> specimens</span><span className="ds-summary-item"><strong>{categories.length}</strong> categories</span><span className="ds-summary-item"><IconShieldCheck size={17}/> Interactive examples</span><span className="ds-summary-item"><IconPalette size={17}/> Port Sans · Regular (400)</span></div>
  <div className="ds-layout">
   <aside className="ds-sidebar" aria-label="Design system sections"><div className="ds-sidebar-title">Browse components</div><div className="ds-sidebar-search"><SearchInput value={query} onChange={v=>{setQuery(v);scroller.current?.scrollTo({top:0})}} placeholder="Find a component"/></div><div className="ds-sidebar-categories"><button type="button" className={`ds-category ${category==='all'?'active':''}`} onClick={()=>chooseCategory('all')}><span>All components</span><span className="ds-category-count">{allCount}</span></button>{categories.map(g=><button type="button" key={g.id} className={`ds-category ${category===g.id?'active':''}`} onClick={()=>chooseCategory(g.id)}><span>{g.name}</span><span className="ds-category-count">{groupCount(g.id)}</span></button>)}</div><div className="ds-sidebar-divider"/><p className="ds-sidebar-hint">Every preview uses the live React components or the existing CRM presentation styles. Select a card’s copy control for its source reference.</p></aside>
   <div className="ds-main">{visible.length?visible.map(group=><section key={group.id} id={`ds-${group.id}`} className="ds-group"><div className="ds-group-heading"><div><h2>{group.name}</h2><p>{group.description}</p></div><span>{group.entries.length} {group.entries.length===1?'specimen':'specimens'}</span></div><div className="ds-grid">{group.entries.map(entry=><article className={`ds-card ${entry.wide?'wide':''}`} key={entry.key}><div className="ds-card-head"><div><h3>{entry.name}</h3><p>{entry.description}</p></div><button type="button" className="ds-copy" title={`Copy ${entry.source}`} aria-label={`Copy source for ${entry.name}`} onClick={()=>void copyCode(entry.source)}><IconCopy size={15}/> Copy</button></div><div className={`ds-preview ${entry.column?'column':''} ${entry.tall?'tall':''} ${entry.grid?'demo-grid':''}`}>{entry.preview}</div><div className="ds-source"><code>{entry.source}</code></div></article>)}</div></section>):<div className="ds-no-results"><IconSearch size={26}/><h3>No matching components</h3><p>Try another term or clear the category filter.</p><Button onClick={()=>{setCategory('all');setQuery('')}}>Clear filters</Button></div>}</div>
  </div>
  {previewModal}
  <Drawer open={drawer} onClose={()=>setDrawer(false)} title="Contact details" icon={<IconUserCircle size={19}/>} footer={<><Button onClick={()=>setDrawer(false)}>Cancel</Button><Button tone="solid" onClick={()=>{setDrawer(false);notify('Contact preview opened (demo)')}}>Open contact</Button></>}><div className="ds-stack" style={{gap:23}}><div className="ds-profile"><Person contact={second} size={68}/><div><h3>{second.name}</h3><p>{second.role}</p><CompanyLine contact={second}/></div></div><Divider/><div className="ds-profile-info"><InfoPair icon={<IconBuilding size={17}/>} label="Company">{second.company}</InfoPair><InfoPair icon={<IconMail size={17}/>} label="Email">{second.email}</InfoPair><InfoPair icon={<IconPhone size={17}/>} label="Phone">{second.phone}</InfoPair><InfoPair icon={<IconFilter size={17}/>} label="Tier"><Pill tone="blue">Tier A</Pill></InfoPair></div><HelperNotice>Contact details are fictitious demonstration content.</HelperNotice></div></Drawer>
  <Modal open={command} onClose={()=>setCommand(false)} title="Search workspace" icon={<IconSearch size={19}/>} size="sm"><div className="command-palette"><SearchInput value={searchValue} onChange={setSearchValue} placeholder="Find a page or contact..."/><div className="palette-group"><span>Pages</span>{['Command center','Call desk','Accounts','Opportunities'].filter(s=>s.toLowerCase().includes(searchValue.toLowerCase())).map(s=><button type="button" key={s} onClick={()=>{setCommand(false);notify(`${s} command selected`)}}><IconLayoutGrid size={17}/>{s}<IconArrowRight size={17}/></button>)}</div></div></Modal>
  <Modal open={validation==='confirm'} onClose={()=>setValidation('')} title="Remove from calling batch?" icon={<IconAlertCircle size={19}/>} size="sm" footer={<><Button onClick={()=>setValidation('')}>Cancel</Button><Button tone="solid" onClick={()=>{setValidation('');notify('Confirmation preview completed; no records were changed')}}>Confirm removal</Button></>}><p className="muted" style={{paddingBottom:20,lineHeight:1.6}}>This is a confirmation-state demonstration. No actual contact is modified.</p></Modal>
 </div>;
}
