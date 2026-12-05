import {useRecordSubmission} from '../lib/record-submission';
import { canonicalOpportunityStage } from '../lib/opportunity-views';
import React, { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  IconAccounts, IconBolt, IconBrandLinkedin, IconBriefcase, IconCalendar, IconCheck,
  IconChevronDown, IconChevronLeft, IconChevronRight, IconCircleCheck, IconClock,
  IconFileText, IconFolder, IconMail, IconNotes, IconPencil, IconPhone, IconPlus,
  IconUserCircle, IconWorld, IconX, MadebeamIcon,
} from '../components/product-icons';
import { AccountLogo, Person } from '../components/crm';
import { Button, DatePicker, EmptyState, Field, IconButton, Input, Modal, Pill, Select, Textarea } from '../components/ui';
import type {SequenceTemplate,SequenceEnrollment} from '../lib/sequences';
import {enrolledStep} from '../lib/sequences';
import {ProspectOutreach} from '../components/ProspectOutreach';
import type { Activity, Contact, Opportunity, Task, Tier } from '../data/demo';
import { adjacentRecordId, siblingRecordIds, type RecordKind } from '../lib/record-routes';
import { RecordListDialog } from '../components/RecordListDialog';
import { AttemptsField, ScoreField } from '../components/account-metrics';
import { accountKey, buildAccountMetrics, EMPTY_ACCOUNT_METRICS } from '../lib/account-metrics';
import { IconHandshake } from '../components/product-icons';
import { CountryFlag } from '../components/CountryFlag';
import { EmptyCompanyDetail } from './EmptyCompanyDetail';
import type { CompanyRecord } from '../lib/records';
import { inferLocation, localTime, operationalSummary, countryName } from '../lib/records';
import { normalizeLinkedInProfileUrl } from '../lib/linkedin';
import type { RecordList } from '../lib/record-lists';
import './record-detail.css';

type RecordTab = 'overview' | 'activity' | 'emails' | 'calls' | 'people' | 'notes' | 'tasks' | 'files' | 'opportunities' | 'sequences';
const tabItems: { id: RecordTab; title: string; icon: React.ReactNode }[] = [
  { id: 'overview', title: 'Overview', icon: <MadebeamIcon name="grid" size={16}/> },
  { id: 'activity', title: 'Activity', icon: <IconClock size={16}/> },
  { id: 'emails', title: 'Emails', icon: <IconMail size={16}/> },
  { id: 'calls', title: 'Calls', icon: <IconPhone size={16}/> },
  { id: 'people', title: 'People', icon: <IconUserCircle size={16}/> },
  { id: 'notes', title: 'Notes', icon: <IconNotes size={16}/> },
  { id: 'sequences', title: 'Outreach', icon: <MadebeamIcon name="workflow" size={16}/> },
  { id: 'tasks', title: 'Tasks', icon: <IconCircleCheck size={16}/> },
  { id: 'files', title: 'Files', icon: <IconFolder size={16}/> },
  { id: 'opportunities', title: 'Opportunities', icon: <IconBriefcase size={16}/> },
];
const dateLabel = (value: string) => {
  try { return format(parseISO(value.length === 10 ? `${value}T12:00:00` : value), 'MMM d, yyyy'); }
  catch { return value; }
};
const dateTimeLabel = (value: string) => {
  try { return format(parseISO(value), 'MMM d, yyyy · h:mm a'); } catch { return value; }
};
const money = (amount: number) => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0}).format(amount);
const validSite = (domain: string) => /^([a-z\d-]+\.)+[a-z]{2,}$/i.test(domain) ? `https://${domain}` : null;
const uniqueKey = () => Math.random().toString(36).slice(2, 10);

export type RecordDetailProps = {
  readOnly?: boolean;
  hosted?: boolean;
  savedCompanies?: CompanyRecord[];
  onUpdateCompany?: (id:string,changes:Partial<CompanyRecord>)=>void|Promise<void>;
  kind: RecordKind;
  recordId: string;
  contacts: Contact[];
  activities: Activity[];
  tasks: Task[];
  opportunities: Opportunity[];
  sequenceTemplates:SequenceTemplate[];
  enrollments:SequenceEnrollment[];
  onEnrollSequence:(templateId:string,contactId:string)=>void;
  onPatchEnrollment:(id:string,changes:Partial<SequenceEnrollment>)=>void;
  onAdvanceSequence:(id:string,action:'done'|'skipped',note:string)=>void;
  initialTab?:'overview'|'sequences';
  onBack: () => void;
  onOpenRecord: (kind: RecordKind, id: string) => void;
  onDial: (id: string) => void;
  onUpdateContacts: (ids: string[], updates: Partial<Contact>) => void|Promise<void>;
  onAddContact: (contact: Contact) => void|Promise<void>;
  onAddActivity: (activity: Activity) => void|Promise<void>;
  onAddTask: (task: Task) => void|Promise<void>;
  onToggleTask: (taskId: string) => void|Promise<void>;
  onNewOpportunity: (id: string) => void;
  onOpenOpportunity: (id: string) => void;
  lists: RecordList[];
  onAddToList: (listId: string, ids: string[]) => void|Promise<void>;
  onCreateList: (name: string, ids: string[]) => void|Promise<void>;
  notify: (message: string) => void;
};

function Attribute({icon,label,children}:{icon:React.ReactNode;label:string;children:React.ReactNode}) {
  return <div className="record-attribute"><span className="record-attribute-label">{icon}<span>{label}</span></span><div className="record-attribute-value">{children}</div></div>;
}
function Highlight({label,icon,children,onClick}:{label:string;icon:React.ReactNode;children:React.ReactNode;onClick?:()=>void}) {
  const inner = <><div className="record-highlight-top"><span>{label}</span>{icon}</div><div className="record-highlight-value">{children}</div></>;
  return onClick
    ? <button type="button" className="record-highlight clickable" onClick={onClick} aria-label={`Show ${label.toLowerCase()}`}>{inner}</button>
    : <div className="record-highlight">{inner}</div>;
}
function Timeline({items}:{items:Activity[]}) {
  if (!items.length) return <div className="record-empty-activity"><strong>No activity recorded</strong><p>Calls, emails, edits and notes will appear here.</p></div>;
  return <div className="record-timeline">{items.map(item => <div className="record-timeline-item" key={item.id}>
    <span className="record-timeline-icon">{item.type === 'call' ? <IconPhone size={17}/> : item.type === 'task' ? <IconCalendar size={17}/> : item.type === 'opportunity' ? <IconBriefcase size={17}/> : <IconNotes size={17}/>}</span>
    <div><strong>{item.title}</strong><small>{dateTimeLabel(item.time)}</small>{item.detail && <p>{item.detail}</p>}</div>
  </div>)}</div>;
}

export function RecordDetail(props: RecordDetailProps) {
  const { readOnly=false, hosted=false, kind, recordId, contacts, activities, tasks, opportunities, onBack, onOpenRecord, onDial,
    sequenceTemplates,enrollments,onEnrollSequence,onPatchEnrollment,onAdvanceSequence,initialTab,onUpdateContacts, onAddContact, onAddActivity, onAddTask, onToggleTask, onNewOpportunity, onOpenOpportunity, lists, onAddToList, onCreateList, notify } = props;
  const {saving,submit}=useRecordSubmission(notify);
  const contact = kind === 'contact' ? contacts.find(c => c.id === recordId) : contacts.find(c => hosted ? c.companyId === recordId : accountKey(c.company) === accountKey(recordId));
  const [tab, setTab] = useState<RecordTab>(initialTab||'overview');
  const [localClock,setLocalClock] = useState(()=>new Date());
  useEffect(()=>{const id=window.setInterval(()=>setLocalClock(new Date()),60_000);return()=>window.clearInterval(id)},[]);
  const [editOpen, setEditOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [selectedPeople, setSelectedPeople] = useState<string[]>([]);
  const [listScope, setListScope] = useState<string[] | null>(null);
  const [taskOpen, setTaskOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<Contact>>({});
  const [taskTitle, setTaskTitle] = useState('Follow up');
  const [taskDate, setTaskDate] = useState('');
  const [note, setNote] = useState('');
  const [personName, setPersonName] = useState('');
  const [personRole, setPersonRole] = useState('');
  const [personEmail, setPersonEmail] = useState('');
  const [personPhone, setPersonPhone] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('mb-favorites') || '[]') as string[]; } catch { return []; }
  });
  useEffect(() => { try { localStorage.setItem('mb-favorites', JSON.stringify(favorites)); } catch { /* Browser storage can be restricted. */ } }, [favorites]);
  useEffect(() => { setTab(initialTab||'overview'); setNote(''); setSelectedPeople([]); setListScope(null); }, [kind, recordId, initialTab]);

  const related = useMemo(() => contact ? contacts.filter(c => hosted ? Boolean(contact.companyId) && c.companyId===contact.companyId : accountKey(c.company) === accountKey(contact.company)) : [], [contacts, contact, hosted]);
  const metricsByAccount=useMemo(()=>buildAccountMetrics(contacts,activities,opportunities),[contacts,activities,opportunities]);
  const accountMetrics=contact?metricsByAccount.get(contact.companyId||accountKey(contact.company))||EMPTY_ACCOUNT_METRICS:EMPTY_ACCOUNT_METRICS;
  const scope = kind === 'account' ? related : contact ? [contact] : [];
  const scopedEnrollments=enrollments.filter(e=>scope.some(c=>c.id===e.contactId));
  const ids = scope.map(c => c.id);
  const scopedActivity = activities.filter(a => ids.includes(a.contactId) || (kind === 'account' && (hosted ? a.companyId === recordId : accountKey(a.accountName||'') === accountKey(contact?.company||'')))).sort((a, b) => b.time.localeCompare(a.time));
  const scopedTasks = tasks.filter(t => ids.includes(t.contactId) || (kind === 'account' && (hosted ? t.companyId === recordId : accountKey(t.accountName||'') === accountKey(contact?.company||'')))).sort((a, b) => a.due.localeCompare(b.due));
  const scopedDeals = opportunities.filter(o => ids.includes(o.contactId)||(hosted&&kind==='account'&&o.companyId===recordId));
  const nextTask = scopedTasks.find(t => !t.done);
  const summary = hosted ? operationalSummary(ids,contact?.company||'',scopedActivity,scopedTasks,scopedDeals,enrollments,sequenceTemplates,kind==='account') : operationalSummary(ids,contact?.company||'',activities,tasks,opportunities,enrollments,sequenceTemplates);
  const location = inferLocation(contact?.city||'',contact?.countryCode,contact?.timeZone);
  const connected = scopedActivity.filter(a => a.type === 'call' && a.connected).length;
  const accountTitle = contact?.company || '';
  const title = kind === 'account' ? accountTitle : contact?.name || '';
  const list = hosted&&kind==='account' ? (props.savedCompanies||[]).map(company=>company.id) : siblingRecordIds(contacts, kind);
  const previous = adjacentRecordId(list, recordId, -1);
  const next = adjacentRecordId(list, recordId, 1);
  const favoriteKey = `${kind}:${recordId}`;
  const isFavorite = favorites.includes(favoriteKey);
  const primary = contact;
  const writeTo = kind === 'account' ? related.find(c => c.email)?.email : contact?.email;
  const roleOwner = contact ? (kind === 'account' ? related[0] : contact) : undefined;
  const titleContext = kind === 'account' ? `${list.indexOf(recordId) + 1} of ${list.length} companies` : `${list.indexOf(recordId) + 1} of ${list.length} contacts`;

  const openEdit = () => { if (readOnly || !contact) return; setDraft({countryCode:location.countryCode,timeZone:location.timeZone,name:contact.name,company:contact.company,role:contact.role,domain:contact.domain,website:contact.website,city:contact.city,phone:contact.phone,email:contact.email,tier:contact.tier,industry:contact.industry || '',buyerStage:contact.buyerStage || 'Prospecting',linkedin:contact.linkedin || '',signal:contact.signal}); setEditOpen(true); };
  const updateDraft = (key:keyof Contact, value:string) => setDraft(old => ({...old, [key]: value}));
  const saveEdit = () => {
    if (!contact) return;
    if(draft.timeZone){try{new Intl.DateTimeFormat('en-US',{timeZone:draft.timeZone})}catch{notify('Enter a valid IANA time zone');return}}
    if(draft.countryCode&&!/^[A-Za-z]{2}$/.test(draft.countryCode)){notify('Use a two-letter country code');return}
    if(kind==='contact'&&normalizeLinkedInProfileUrl(draft.linkedin||'')===null){notify('Use a valid LinkedIn profile URL');return}
    const changes:Partial<Contact> = kind === 'account'
      ? {company:draft.company?.trim() || contact.company,domain:draft.domain?.trim() || contact.domain,website:draft.domain?.trim() || contact.website,city:draft.city?.trim() || contact.city,tier:draft.tier,countryCode:draft.countryCode?.toUpperCase(),timeZone:draft.timeZone,industry:draft.industry,buyerStage:draft.buyerStage,signal:draft.signal}
      : {name:draft.name?.trim() || contact.name,role:draft.role?.trim() || contact.role,email:draft.email?.trim() || '',phone:draft.phone?.trim() || '',city:draft.city?.trim() || contact.city,tier:draft.tier,countryCode:draft.countryCode?.toUpperCase(),timeZone:draft.timeZone,buyerStage:draft.buyerStage,linkedin:normalizeLinkedInProfileUrl(draft.linkedin||'')||''};
    submit(()=>onUpdateContacts(ids, changes),()=>{
    if (!hosted && kind === 'account' && changes.company !== contact.company) {
      // Keep the route pointing to the edited company's new identifier.
      onOpenRecord('account', changes.company || contact.company);
    }
    setEditOpen(false);
    notify('Record attributes saved');
    });
  };
  const addNote = () => {
    if (!note.trim() || !primary) return;
    submit(()=>onAddActivity({id:uniqueKey(), contactId:primary.id, type:'note', title:'Note added', detail:note.trim(), time:new Date().toISOString()}),()=>{setNote(''); setNoteOpen(false); setTab('activity'); notify('Note saved');});
  };
  const addTask = () => {
    if (!primary || !taskTitle.trim() || !taskDate) return;
    submit(()=>onAddTask({id:uniqueKey(),contactId:primary.id,title:taskTitle.trim(),due:taskDate,done:false}),()=>{setTaskOpen(false); setTab('tasks'); notify('Next step scheduled');});
  };
  const addPerson = () => {
    if (!primary || !personName.trim()) { notify('Enter a contact name'); return; }
    const name = personName.trim();
    const initials = name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
    const entry:Contact = {...primary,id:uniqueKey(),name,initials,role:personRole || 'Contact',phone:personPhone,email:personEmail,avatar:'',status:'Needs review',lastTouch:'Not contacted',notes:'Added through account record; eligibility has not been reviewed.'};
    submit(()=>onAddContact(entry),()=>{setPersonName(''); setPersonRole(''); setPersonEmail(''); setPersonPhone(''); setAddPersonOpen(false); setTab('people'); notify('Person added for review');});
  };

  const independentCompany=kind==='account'?props.savedCompanies?.find(c=>hosted?c.id===recordId:c.name.toLowerCase()===recordId.toLowerCase()):undefined;
  if (!contact && independentCompany) return <EmptyCompanyDetail readOnly={readOnly} hosted={hosted} company={independentCompany} onBack={onBack} onAddPerson={onAddContact} onUpdateCompany={props.onUpdateCompany||(()=>{})} onOpenCompany={name=>onOpenRecord('account',name)} notify={notify}/>;
  if (!contact) return <div className="record-not-found"><h2>Record not found</h2><p>This record may have been changed or removed.</p><Button onClick={onBack}>Back to Records</Button></div>;
  return <div className="record-detail-page">
    <div className="record-utility-bar">
      <div className="record-utility-left">
        <div className="record-navigation">
          <IconButton icon={<IconX size={19}/>} label="Close record" onClick={onBack}/>
          <IconButton icon={<IconChevronLeft size={18}/>} label="Previous record" disabled={!previous} onClick={() => previous && onOpenRecord(kind, previous)}/>
          <IconButton icon={<IconChevronDown size={18}/>} label="Next record" disabled={!next} onClick={() => next && onOpenRecord(kind, next)}/>
        </div>
        <span className="record-count"><span>{titleContext}</span> in <button type="button" onClick={onBack}>{kind === 'account' ? 'Companies' : 'People'}</button></span>
      </div>
      <div className="record-utility-actions">
        <IconButton icon={<IconNotes size={18}/>} label="New note" disabled={readOnly} onClick={() => setNoteOpen(true)}/>
        <IconButton icon={<IconCircleCheck size={18}/>} label="New task" disabled={readOnly} onClick={() => setTaskOpen(true)}/>
        <IconButton icon={<IconClock size={18}/>} label="View activity" onClick={() => setTab('activity')}/>
        <Button size="sm" tone="neutral" icon={<IconPlus size={16}/>} disabled={readOnly} onClick={() => setTaskOpen(true)}>Next step</Button>
      </div>
    </div>
    <div className="record-layout">
      <aside className="record-sidebar">
        <div className="record-identity">
          {kind === 'account' ? <AccountLogo contact={contact} size={39}/> : <Person contact={contact} size={42}/>}
          <div className="record-identity-text"><h1>{title}</h1><p>{kind === 'account' ? contact.industry || 'Company' : `${contact.role} · ${contact.company}`}</p></div>
          <div className="record-identity-actions">
            <IconButton label="Edit attributes" icon={<IconPencil size={17}/>} disabled={readOnly} onClick={openEdit}/>
            <button type="button" className={`record-icon-button ${isFavorite?'is-favorite':''}`} onClick={() => setFavorites(old => isFavorite ? old.filter(x=>x!==favoriteKey) : [...old,favoriteKey])} aria-label={isFavorite?'Remove favorite':'Add favorite'} aria-pressed={isFavorite}><MadebeamIcon name="star" size={19}/></button>
          </div>
        </div>
        <div className="record-quick-actions">
          {writeTo ? <a className="record-pill-button" href={`mailto:${writeTo}`}><IconMail size={16}/> Compose e-mail</a> : <button type="button" className="record-pill-button" disabled title="No email available"><IconMail size={16}/> Compose e-mail</button>}
          <button type="button" className="record-pill-button" disabled={readOnly} onClick={() => {setListScope(null);setListOpen(true);}}><IconPlus size={16}/> Add to list</button>
          <button type="button" className="record-pill-button record-call-button" disabled={hosted} onClick={() => onDial(contact.id)}><IconPhone size={16}/> Call</button>
        </div>
        <div className="record-section-heading"><h2>Record details</h2><Button size="sm" tone="neutral" disabled={readOnly} onClick={openEdit} icon={<IconPencil size={15}/>}>Edit attributes</Button></div>
        <div className="record-attributes">
          {kind === 'account' ? <>
            <Attribute icon={<IconWorld size={17}/>} label="Domain">{validSite(contact.domain)?<a href={validSite(contact.domain)!} target="_blank" rel="noopener noreferrer">{contact.domain}</a>:contact.domain || '—'}</Attribute>
            <Attribute icon={<IconUserCircle size={17}/>} label="Name">{contact.company}</Attribute>
            <Attribute icon={<IconBriefcase size={17}/>} label="Industry">{contact.industry || '—'}</Attribute>
            <Attribute icon={<MadebeamIcon name="pin" size={17}/>} label="Location"><span style={{display:'inline-flex',alignItems:'center',gap:5}}><CountryFlag code={location.countryCode} size={20}/>{contact.city || countryName(location.countryCode)}</span></Attribute>
            <Attribute icon={<IconBrandLinkedin size={17}/>} label="LinkedIn">{normalizeLinkedInProfileUrl(contact.linkedin||'') ? <a href={normalizeLinkedInProfileUrl(contact.linkedin||'')||undefined} target="_blank" rel="noopener noreferrer">View profile</a> : '—'}</Attribute>
          </> : <>
            <Attribute icon={<IconUserCircle size={17}/>} label="Contact">{contact.name}</Attribute>
            <Attribute icon={<IconAccounts size={17}/>} label="Company"><button className="record-text-link" onClick={() => onOpenRecord('account', contact.companyId||contact.company)}>{contact.company}</button></Attribute>
            <Attribute icon={<IconBriefcase size={17}/>} label="Role">{contact.role}</Attribute>
            <Attribute icon={<IconPhone size={17}/>} label="Phone">{contact.phone || '—'}</Attribute>
            <Attribute icon={<IconMail size={17}/>} label="E-mail">{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : '—'}</Attribute>
            <Attribute icon={<IconWorld size={17}/>} label="Website">{validSite(contact.website) ? <a href={validSite(contact.website)!} target="_blank" rel="noopener noreferrer">{contact.website}</a> : contact.website || '—'}</Attribute>
            <Attribute icon={<MadebeamIcon name="pin" size={17}/>} label="Location"><span style={{display:'inline-flex',alignItems:'center',gap:5}}><CountryFlag code={location.countryCode} size={20}/>{contact.city || countryName(location.countryCode)}</span></Attribute>
          </>}
          <Attribute icon={<IconHandshake size={17}/>} label="Attempts"><AttemptsField metrics={accountMetrics} compact showIcon={false}/></Attribute>
          <Attribute icon={<MadebeamIcon name="gauge" size={17}/>} label="Lead score"><ScoreField metrics={accountMetrics} compact/></Attribute>
          <Attribute icon={<MadebeamIcon name="star" size={17}/>} label="Tier"><span className={`record-tag tier-${contact.tier.toLowerCase()}`}>Tier {contact.tier}</span></Attribute>
          <Attribute icon={<IconBolt size={17}/>} label="Buyer stage"><span className="record-tag stage"><span className="record-status-dot"/>{contact.buyerStage || 'Prospecting'}</span></Attribute>
          <Attribute icon={<IconClock size={17}/>} label="Local time"><span title={location.timeZone||'Time zone unset'}>{localTime(localClock,location.timeZone)||'—'}</span></Attribute>
          <Attribute icon={<IconClock size={17}/>} label="Last touch">{summary.lastTouch?dateTimeLabel(summary.lastTouch):'—'}</Attribute>
          <Attribute icon={<IconChevronRight size={17}/>} label="Demand signal">{contact.signal || '—'}</Attribute>
          <Attribute icon={<IconCalendar size={17}/>} label="Next step">{summary.next?.title || '—'}</Attribute>
          <Attribute icon={<IconCalendar size={17}/>} label="Next date">{summary.next ? dateLabel(summary.next.due) : '—'}</Attribute>
        </div>
        <div className="record-sidebar-bottom"><button type="button" onClick={() => setTab('people')}><IconUserCircle size={17}/> People {related.length}</button><button type="button" disabled={readOnly} onClick={() => setAddPersonOpen(true)}><IconPlus size={16}/> Add person</button></div>
      </aside>
      <section className="record-main" aria-label={`${title} record information`}>
        <div className="record-tab-scroll"><div className="record-tabs" role="tablist" aria-label="Record sections">
          {tabItems.filter(item => kind==='contact'||item.id!=='sequences').map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.icon}{item.title}</button>)}
        </div></div>
        <div className="record-tab-body" role="tabpanel" aria-label={tabItems.find(item=>item.id===tab)?.title}>
          {tab === 'overview' && <>
            <section className="record-highlights"><h2>Highlights</h2><div className="record-highlight-grid">
              <Highlight label="Connection strength" icon={<IconNotes size={17}/>} onClick={() => setTab('calls')}>{connected ? `${connected} connection${connected > 1 ? 's' : ''}` : 'No connection'}</Highlight>
              <Highlight label="Next interaction" icon={<IconCalendar size={17}/>} onClick={() => setTab('tasks')}>{summary.next ? dateLabel(summary.next.due) : 'Not scheduled'}</Highlight>
              <Highlight label="People" icon={<IconUserCircle size={17}/>} onClick={() => setTab('people')}><span className="record-link-color">{related.length} contact{related.length !== 1 ? 's' : ''}</span></Highlight>
              <Highlight label="Account tier" icon={<MadebeamIcon name="star" size={17}/>}><span className={`record-tag tier-${contact.tier.toLowerCase()}`}>Tier {contact.tier}</span></Highlight>
              <Highlight label="Buyer status" icon={<IconBolt size={17}/>}><span>{contact.buyerStage || 'Prospecting'}</span></Highlight>
              <Highlight label="Opportunities" icon={<IconBriefcase size={17}/>} onClick={() => setTab('opportunities')}><span className="record-link-color">{scopedDeals.length} deal{scopedDeals.length !== 1 ? 's' : ''}</span></Highlight>
            </div></section>
            {kind==='contact'&&<section className="mb-prospect-overview-sequence"><div className="record-content-heading"><h2>Outreach</h2><button className="record-quiet-link" type="button" onClick={()=>setTab('sequences')}>View steps</button></div>{scopedEnrollments.length ? <div className="mb-prospect-overview-current"><span>{sequenceTemplates.find(t=>t.id===scopedEnrollments[0].templateId)?.name||'Outreach'}</span><strong>{scopedEnrollments[0].status==='active' ? enrolledStep(scopedEnrollments[0],sequenceTemplates.find(t=>t.id===scopedEnrollments[0].templateId))?.title||'Complete' : scopedEnrollments[0].status}</strong><small>{scopedEnrollments[0].nextDue||scopedEnrollments[0].exitReason||''}</small></div> : <p className="mb-prospect-overview-muted">Starts when the first call is logged.</p>}</section>}
            {kind==='account'&&<section className="record-overview-assignees"><div className="record-content-heading"><h2>People <span style={{color:'#999',fontSize:12}}>{related.length}</span></h2><button type="button" className="record-quiet-link" onClick={()=>setTab('people')}>View all</button></div><div className="record-overview-person-list">{related.slice(0,5).map(person=><button key={person.id} type="button" onClick={()=>onOpenRecord('contact',person.id)}><Person contact={person} size={31}/><span><strong>{person.name}</strong><small>{person.role}</small></span><IconChevronRight size={15}/></button>)}</div></section>}
            <section className="record-overview-activity"><div className="record-content-heading"><h2>Activity</h2><div><button className="record-quiet-link" onClick={() => setTab('activity')}>View all</button><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => setTaskOpen(true)} icon={<IconCalendar size={16}/>}>New meeting</Button><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => setNoteOpen(true)} icon={<IconPlus size={16}/>}>Log activity</Button></div></div><Timeline items={scopedActivity.slice(0,4)}/></section>
          </>}
          {tab === 'activity' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Activity</h2><p>Recorded interactions and updates</p></div><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => setNoteOpen(true)} icon={<IconPlus size={16}/>}>Log activity</Button></div><Timeline items={scopedActivity}/></section>}
          {tab === 'calls' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Calls</h2><p>Previously logged call outcomes</p></div><Button size="sm" tone="pink" icon={<IconPhone size={16}/>} disabled={hosted} onClick={() => onDial(contact.id)}>Call</Button></div><Timeline items={scopedActivity.filter(item => item.type === 'call')}/></section>}
          {tab === 'emails' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Emails</h2><p>Email sending and inbox sync aren't connected in this frontend prototype.</p></div>{writeTo && <a className="record-pill-button" href={`mailto:${writeTo}`}><IconMail size={16}/> Compose e-mail</a>}</div><div className="record-section-empty"><IconMail size={25}/><strong>No emails recorded</strong><p>Use your email client to compose a message. Messages won't be logged automatically.</p></div></section>}
          {tab === 'people' && <section className="record-full-section"><div className="record-content-heading"><div><h2>People</h2><p>Contacts associated with {accountTitle}</p></div><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => setAddPersonOpen(true)} icon={<IconPlus size={16}/>}>Add person</Button></div><div className="record-people-list">{kind === 'account' && <div className="record-people-selection"><label><input type="checkbox" className="mb-select-checkbox" checked={related.length>0&&related.every(p=>selectedPeople.includes(p.id))} onChange={e=>setSelectedPeople(e.target.checked?related.map(p=>p.id):[])}/> Select all people</label>{selectedPeople.length>0&&<><span>{selectedPeople.length} selected</span><Button size="sm" icon={<IconPlus size={14}/>} disabled={readOnly} onClick={()=>{setListScope(selectedPeople);setListOpen(true)}}>Add to list</Button><button type="button" className="record-quiet-link" onClick={()=>setSelectedPeople([])}>Clear</button></>}</div>}{related.map(person => <div className="record-person-row" key={person.id}>{kind==='account'&&<input type="checkbox" className="mb-select-checkbox" aria-label={`Select ${person.name}`} checked={selectedPeople.includes(person.id)} onChange={()=>setSelectedPeople(old=>old.includes(person.id)?old.filter(id=>id!==person.id):[...old,person.id])}/>}<button type="button" onClick={() => onOpenRecord('contact', person.id)}><Person contact={person} size={42}/><span><strong>{person.name}</strong><small>{person.role} · {person.email || 'No email'}</small></span><Pill tone={person.status === 'Ready' ? 'mint' : person.status === 'Do not call' ? 'pink' : 'yellow'}>{person.status}</Pill><IconChevronRight size={17}/></button></div>)}</div></section>}
          {tab === 'notes' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Notes</h2><p>Notes are saved to the activity history</p></div><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => setNoteOpen(true)} icon={<IconPlus size={16}/>}>New note</Button></div><div className="record-note-list">{scopedActivity.filter(item => item.type === 'note').length ? scopedActivity.filter(item => item.type === 'note').map(item => <div className="record-note-card" key={item.id}><span>{dateTimeLabel(item.time)}</span><p>{item.detail}</p></div>) : <div className="record-section-empty"><IconNotes size={25}/><strong>No notes yet</strong><p>Add context to help with the next interaction.</p></div>}</div></section>}
          {tab === 'tasks' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Tasks</h2><p>Next actions tied to this record</p></div><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => setTaskOpen(true)} icon={<IconPlus size={16}/>}>New task</Button></div>{scopedTasks.length ? <div className="record-task-list">{scopedTasks.map(item => <label className="record-task-row" key={item.id}><input className="record-task-checkbox" type="checkbox" aria-label={`${item.done ? 'Reopen' : 'Complete'} task: ${item.title}`} checked={item.done} disabled={readOnly||saving} onChange={() => submit(()=>onToggleTask(item.id),()=>{})}/><span className="record-task-checkmark" aria-hidden="true"><IconCheck size={12}/></span><span className={`record-task-title${item.done ? ' done' : ''}`}>{item.title}<small>{dateLabel(item.due)}</small></span><Pill className="record-task-status" tone={item.done ? 'mint' : 'gray'}>{item.done ? 'Done' : 'Open'}</Pill></label>)}</div> : <div className="record-section-empty"><IconCalendar size={25}/><strong>No tasks scheduled</strong><p>Schedule a next step to keep this record moving.</p></div>}</section>}
          {tab === 'sequences' && kind === 'contact' && !hosted && <ProspectOutreach contact={contact} templates={sequenceTemplates} enrollments={scopedEnrollments} onEnroll={onEnrollSequence} onPatch={onPatchEnrollment} onAdvance={onAdvanceSequence} onDial={()=>onDial(contact.id)}/>}
          {tab === 'sequences' && hosted && <section className="record-full-section"><div className="record-section-empty"><strong>Outreach is unavailable in this Records preview.</strong></div></section>}
          {tab === 'files' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Files</h2><p>File storage is not connected to this frontend prototype.</p></div></div><div className="record-section-empty"><IconFileText size={25}/><strong>No files yet</strong><p>File uploads will be available once storage is connected.</p></div></section>}
          {tab === 'opportunities' && <section className="record-full-section"><div className="record-content-heading"><div><h2>Opportunities</h2><p>Deals connected to this record</p></div><Button size="sm" tone="neutral" disabled={readOnly} onClick={() => onNewOpportunity(contact.id)} icon={<IconPlus size={16}/>}>New opportunity</Button></div>{scopedDeals.length ? <div className="record-deals">{scopedDeals.map(deal => <div key={deal.id}><span className="record-deal-icon"><IconBriefcase size={19}/></span><span><button className="record-deal-open" type="button" onClick={() => onOpenOpportunity(deal.id)}>{deal.name}</button><small>{canonicalOpportunityStage(deal.stage)} · {dateLabel(deal.closeDate)}</small></span><b>{money(deal.amount)}{deal.revenueType === 'Retainer' ? '/mo' : ''}</b></div>)}</div> : <div className="record-section-empty"><IconBriefcase size={25}/><strong>No opportunities</strong><p>Create an opportunity when a commercial fit is confirmed.</p></div>}</section>}
        </div>
      </section>
    </div>
    <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit ${kind === 'account' ? 'company' : 'person'} attributes`} icon={<IconPencil size={18}/>} footer={<><Button onClick={() => setEditOpen(false)}>Cancel</Button><Button tone="solid" disabled={saving} onClick={saveEdit}>Save changes</Button></>}>
      <div className="record-modal-fields">{kind === 'account' ? <>
        <Field label="Company name"><Input value={draft.company || ''} onChange={e => updateDraft('company', e.target.value)}/></Field>
        <Field label="Domain"><Input value={draft.domain || ''} onChange={e => updateDraft('domain', e.target.value)}/></Field>
        <Field label="Industry"><Input value={draft.industry || ''} onChange={e => updateDraft('industry', e.target.value)}/></Field>
        <Field label="Location"><Input value={draft.city || ''} onChange={e => updateDraft('city', e.target.value)}/></Field>
        <Field label="Country code"><Input maxLength={2} value={draft.countryCode || ''} onChange={e=>updateDraft('countryCode',e.target.value.toUpperCase())} placeholder="US / GB / CA"/></Field>
        <Field label="Time zone"><Input value={draft.timeZone || ''} onChange={e=>updateDraft('timeZone',e.target.value)} placeholder="America/New_York"/></Field>
        <Field label="Demand signal"><Input value={draft.signal || ''} onChange={e => updateDraft('signal', e.target.value)}/></Field>
      </> : <>
        <Field label="Contact name"><Input value={draft.name || ''} onChange={e => updateDraft('name', e.target.value)}/></Field>
        <Field label="Role"><Input value={draft.role || ''} onChange={e => updateDraft('role', e.target.value)}/></Field>
        <Field label="E-mail"><Input value={draft.email || ''} onChange={e => updateDraft('email', e.target.value)}/></Field>
        <Field label="Phone"><Input value={draft.phone || ''} onChange={e => updateDraft('phone', e.target.value)}/></Field>
        <Field label="Location"><Input value={draft.city || ''} onChange={e => updateDraft('city', e.target.value)}/></Field>
        <Field label="Country code"><Input maxLength={2} value={draft.countryCode || ''} onChange={e=>updateDraft('countryCode',e.target.value.toUpperCase())} placeholder="US / GB / CA"/></Field>
        <Field label="Time zone"><Input value={draft.timeZone || ''} onChange={e=>updateDraft('timeZone',e.target.value)} placeholder="America/New_York"/></Field>
        <Field label="LinkedIn profile URL"><Input value={draft.linkedin || ''} onChange={e=>updateDraft('linkedin',e.target.value)} placeholder="https://www.linkedin.com/in/..."/></Field>
      </>}
        <Field label="Account tier"><Select disabled={hosted&&kind==='contact'} value={draft.tier || 'B'} onChange={v => updateDraft('tier', v)} options={['A','B','C'].map(t=>({value:t,label:`Tier ${t}`}))}/></Field>
        <Field label="Buyer stage"><Select disabled={hosted} value={draft.buyerStage || 'Prospecting'} onChange={v=>updateDraft('buyerStage',v)} options={['Prospecting','Engaged','Qualified','Unqualified','Preview','Pilot','Negotiation','Won','Lost'].map(v=>({value:v,label:v}))}/></Field>
      </div>
    </Modal>
    <RecordListDialog open={listOpen} onClose={() => setListOpen(false)} recordIds={listScope ?? ids} lists={lists} onAddToList={onAddToList} onCreateList={onCreateList} notify={notify}/>
    <Modal open={taskOpen} onClose={() => setTaskOpen(false)} title="Schedule next step" icon={<IconCalendar size={18}/>} footer={<><Button onClick={() => setTaskOpen(false)}>Cancel</Button><Button tone="solid" disabled={saving || !taskTitle.trim() || !taskDate} onClick={addTask}>Create task</Button></>}>
      <div className="record-modal-fields"><Field label="Action"><Input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="Send recap"/></Field><Field label="Due date"><DatePicker value={taskDate} onChange={setTaskDate}/></Field></div>
    </Modal>
    <Modal open={noteOpen} onClose={() => setNoteOpen(false)} title="Log activity" icon={<IconNotes size={18}/>} footer={<><Button onClick={() => setNoteOpen(false)}>Cancel</Button><Button tone="solid" disabled={saving || !note.trim()} onClick={addNote}>Save note</Button></>}>
      <div className="record-modal-fields"><Field label="Note"><Textarea rows={6} value={note} onChange={e=>setNote(e.target.value)} placeholder="What happened? What should happen next?"/></Field></div>
    </Modal>
    <Modal open={addPersonOpen} onClose={() => setAddPersonOpen(false)} title={`Add person to ${contact.company}`} icon={<IconUserCircle size={18}/>} footer={<><Button onClick={() => setAddPersonOpen(false)}>Cancel</Button><Button tone="solid" disabled={saving || !personName.trim()} onClick={addPerson}>Add person</Button></>}>
      <div className="record-modal-fields"><Field label="Full name"><Input value={personName} onChange={e=>setPersonName(e.target.value)}/></Field><Field label="Role"><Input value={personRole} onChange={e=>setPersonRole(e.target.value)}/></Field><Field label="E-mail"><Input value={personEmail} onChange={e=>setPersonEmail(e.target.value)}/></Field><Field label="Phone"><Input value={personPhone} onChange={e=>setPersonPhone(e.target.value)}/></Field><p className="record-muted">New contacts are marked Needs review before any simulated dialing.</p></div>
    </Modal>
  </div>;
}
