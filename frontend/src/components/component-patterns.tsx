import React, { useId, useMemo, useState } from 'react';
import {
 IconAlertCircle, IconArrowDown, IconArrowUp, IconCheck, IconChevronDown,
 IconChevronLeft, IconChevronRight, IconCircleCheck, IconClock, IconCopy,
 IconDots, IconInfoCircle, IconPencil, IconPhone, IconPlus, IconShieldCheck,
 IconTrash, IconX
} from './product-icons';
import { Avatar, Button, IconButton, Pill, Progress } from './ui';
import { addUniqueTag, paginationRange, readinessSummary, sortRecords } from '../lib/component-patterns';
import type { DataValue, ReadinessItem, SortDirection } from '../lib/component-patterns';

/** Semantic, visual-only status language shared by people, calling and tasks. */
export function StatusDot({label, tone='neutral'}:{label:string;tone?:'neutral'|'success'|'info'|'warning'|'danger'}) {
 return <span className={`mb-status mb-status-${tone}`}><span className="mb-status-dot" aria-hidden="true"/>{label}</span>;
}

export type Crumb = {label:string;id?:string};
export function Breadcrumbs({items,onNavigate}:{items:Crumb[];onNavigate?:(id:string)=>void}) {
 return <nav className="mb-breadcrumbs" aria-label="Breadcrumb">{items.map((item,i)=><React.Fragment key={`${item.id??item.label}-${i}`}>{i>0&&<IconChevronRight size={14} aria-hidden="true"/>}{item.id&&onNavigate&&i<items.length-1?<button type="button" onClick={()=>onNavigate(item.id!)}>{item.label}</button>:<span aria-current={i===items.length-1?'page':undefined}>{item.label}</span>}</React.Fragment>)}</nav>;
}

export type FilterOption = {value:string;label:string;count?:number};
export function FilterChips({options,value,onChange,showClear=true}:{options:FilterOption[];value:string[];onChange:(next:string[])=>void;showClear?:boolean}) {
 return <div className="mb-filter-row" role="group" aria-label="Filters">{options.map(o=><button className={`mb-filter-chip ${value.includes(o.value)?'selected':''}`} aria-pressed={value.includes(o.value)} type="button" key={o.value} onClick={()=>onChange(value.includes(o.value)?value.filter(v=>v!==o.value):[...value,o.value])}>{value.includes(o.value)&&<IconCheck size={13}/>} {o.label}{o.count!==undefined&&<span className="mb-chip-count">{o.count}</span>}</button>)}{showClear&&value.length>0&&<button type="button" className="mb-filter-clear" onClick={()=>onChange([])}>Clear all</button>}</div>;
}

export function InlineEdit({value,onSave,label='Value',placeholder='Enter value',disabled=false}:{value:string;onSave:(value:string)=>void;label?:string;placeholder?:string;disabled?:boolean}) {
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(value);
 const cancel=()=>{setDraft(value);setEditing(false)};
 const commit=()=>{const clean=draft.trim();if(!clean)return;onSave(clean);setEditing(false)};
 return <div className={`mb-inline-edit ${editing?'editing':''}`}>{editing?<><input autoFocus aria-label={label} value={draft} placeholder={placeholder} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit()}if(e.key==='Escape')cancel()}}/><IconButton label={`Save ${label}`} disabled={!draft.trim()} icon={<IconCheck size={17}/>} onClick={commit}/><IconButton label={`Cancel editing ${label}`} icon={<IconX size={17}/>} onClick={cancel}/></>:<><span className="mb-edit-value">{value||placeholder}</span><IconButton disabled={disabled} label={`Edit ${label}`} icon={<IconPencil size={16}/>} onClick={()=>{setDraft(value);setEditing(true)}}/></>}</div>;
}

export function TagEditor({value,onChange,max=8,placeholder='Add tag'}:{value:string[];onChange:(v:string[])=>void;max?:number;placeholder?:string}) {
 const [draft,setDraft]=useState('');
 const add=()=>{onChange(addUniqueTag(value,draft,max));setDraft('')};
 return <div className="mb-tag-editor" aria-label="Tags">{value.map(tag=><span className="mb-tag" key={tag}>{tag}<button type="button" aria-label={`Remove ${tag}`} onClick={()=>onChange(value.filter(v=>v!==tag))}><IconX size={13}/></button></span>)}{value.length<max&&<input aria-label={placeholder} placeholder={placeholder} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();add()}if(e.key==='Backspace'&&!draft&&value.length)onChange(value.slice(0,-1))}}/>}{draft.trim()&&<button type="button" aria-label="Add tag" onClick={add}><IconPlus size={17}/></button>}</div>;
}

export type RadioCardOption = {value:string;label:string;description?:string;icon?:React.ReactNode;disabled?:boolean};
export function RadioCards({value,options,onChange,label='Choose one'}:{value:string;options:RadioCardOption[];onChange:(v:string)=>void;label?:string}) {
 const id=useId();
 return <div className="mb-radio-cards" role="radiogroup" aria-label={label}>{options.map(o=><label key={o.value} className={`mb-radio-card ${value===o.value?'selected':''} ${o.disabled?'disabled':''}`}><input type="radio" name={id} value={o.value} disabled={o.disabled} checked={o.value===value} onChange={()=>onChange(o.value)}/><span className="mb-radio-symbol">{o.icon}</span><span className="mb-radio-copy"><strong>{o.label}</strong>{o.description&&<small>{o.description}</small>}</span><span className="mb-radio-mark" aria-hidden="true">{value===o.value&&<IconCheck size={12}/>}</span></label>)}</div>;
}

export type AccordionSection = {id:string;title:string;description?:string;content:React.ReactNode};
export function Accordion({items,defaultOpen,allowMultiple=false}:{items:AccordionSection[];defaultOpen?:string[];allowMultiple?:boolean}) {
 const [open,setOpen]=useState<string[]>(defaultOpen??[]);const prefix=useId();
 return <div className="mb-accordion">{items.map(item=><section key={item.id} className="mb-accordion-item"><h3><button type="button" aria-expanded={open.includes(item.id)} aria-controls={`${prefix}-${item.id}`} onClick={()=>setOpen(prev=>prev.includes(item.id)?prev.filter(v=>v!==item.id):allowMultiple?[...prev,item.id]:[item.id])}><span><strong>{item.title}</strong>{item.description&&<small>{item.description}</small>}</span><IconChevronDown size={17} className={open.includes(item.id)?'open':''}/></button></h3><div className="mb-accordion-content" id={`${prefix}-${item.id}`} hidden={!open.includes(item.id)}>{item.content}</div></section>)}</div>;
}

export function Tooltip({label,children,placement='top'}:{label:string;children:React.ReactElement;placement?:'top'|'bottom'}) {
 const id=useId();return <span className={`mb-tooltip mb-tooltip-${placement}`}><span className="mb-tooltip-target" tabIndex={0} aria-describedby={id}>{children}</span><span id={id} className="mb-tooltip-bubble" role="tooltip">{label}</span></span>;
}

export function AvatarStack({people,max=4,size=34}:{people:{name:string;src?:string}[];max?:number;size?:number}) {
 const rest=Math.max(0,people.length-max);
 return <div className="mb-avatar-stack" role="group" aria-label={people.map(p=>p.name).join(', ')}>{people.slice(0,max).map((person,i)=><Avatar className="mb-stack-avatar" key={`${person.name}-${i}`} name={person.name} src={person.src} size={size}/>) }{rest>0&&<span className="mb-avatar-overflow" style={{width:size,height:size}}>+{rest}</span>}</div>;
}

export type TimelineEntry = {id:string;title:string;meta:string;description?:string;tone?:'neutral'|'info'|'success'|'warning';icon?:React.ReactNode};
export function ActivityTimeline({items}:{items:TimelineEntry[]}) {
 return <ol className="mb-timeline">{items.map(item=><li key={item.id} className={`mb-timeline-item tone-${item.tone??'neutral'}`}><span className="mb-timeline-node" aria-hidden="true">{item.icon??<IconClock size={15}/>}</span><div><div className="mb-timeline-meta"><strong>{item.title}</strong><time>{item.meta}</time></div>{item.description&&<p>{item.description}</p>}</div></li>)}</ol>;
}

export function Stepper({steps,current,onSelect}:{steps:{id:string;label:string;description?:string}[];current:number;onSelect?:(index:number)=>void}) {
 const selected=Math.min(steps.length-1,Math.max(0,current));
 return <ol className="mb-stepper">{steps.map((step,i)=><li key={step.id} className={`${i<selected?'complete':''} ${i===selected?'active':''}`}>{onSelect?<button type="button" aria-current={i===selected?'step':undefined} onClick={()=>onSelect(i)} className="mb-stepper-target"><span className="mb-stepper-circle">{i<selected?<IconCheck size={15}/>:i+1}</span><span className="mb-stepper-copy"><strong>{step.label}</strong>{step.description&&<small>{step.description}</small>}</span></button>:<div aria-current={i===selected?'step':undefined} className="mb-stepper-target"><span className="mb-stepper-circle">{i<selected?<IconCheck size={15}/>:i+1}</span><span className="mb-stepper-copy"><strong>{step.label}</strong>{step.description&&<small>{step.description}</small>}</span></div>}</li>)}</ol>;
}

export function Notice({tone='info',title,children,onDismiss}:{tone?:'info'|'success'|'warning'|'danger';title:string;children?:React.ReactNode;onDismiss?:()=>void}) {
 const Icon=tone==='warning'||tone==='danger'?IconAlertCircle:tone==='success'?IconCircleCheck:IconInfoCircle;
 return <div role={tone==='danger'?'alert':'status'} className={`mb-notice mb-notice-${tone}`}><Icon size={19}/><div><strong>{title}</strong>{children&&<p>{children}</p>}</div>{onDismiss&&<IconButton label="Dismiss notice" icon={<IconX size={17}/>} onClick={onDismiss}/>}</div>;
}

/** Explicitly display-only: cannot grant call eligibility or assert legal compliance. */
export function ReadinessChecklist({items,title='Session readiness',onToggle}:{items:ReadinessItem[];title?:string;onToggle?:(id:string)=>void}) {
 const summary=readinessSummary(items);
 return <section className="mb-readiness" aria-label={title}><div className="mb-readiness-head"><span><IconShieldCheck size={19}/><strong>{title}</strong></span><Pill tone={summary.complete?'mint':'yellow'}>{summary.completed}/{summary.total} reviewed</Pill></div><Progress value={summary.completed} max={Math.max(1,summary.total)}/><div className="mb-readiness-items">{items.map(item=><div className="mb-readiness-line" key={item.id}>{onToggle?<button type="button" aria-label={`${item.complete?'Mark incomplete':'Mark complete'}: ${item.label}`} aria-pressed={item.complete} className={`mb-review-check ${item.complete?'done':''}`} onClick={()=>onToggle(item.id)}>{item.complete&&<IconCheck size={13}/>}</button>:<span className={`mb-review-check ${item.complete?'done':''}`}>{item.complete&&<IconCheck size={13}/>}</span>}<span><strong>{item.label}</strong>{item.detail&&<small>{item.detail}</small>}</span></div>)}</div><p className="mb-readiness-disclaimer">Demo checklist only. Not consent, DNC, permitted-hours, or identity verification.</p></section>;
}

export function ContactMiniCard({name,role,company,phone,status='Prospecting',onOpen,onCall}:{name:string;role:string;company:string;phone:string;status?:string;onOpen?:()=>void;onCall?:()=>void}) {
 return <article className="mb-contact-mini"><div className="mb-contact-mini-head"><Avatar name={name} size={44}/><div><strong>{name}</strong><small>{role} · {company}</small></div><IconButton label="More contact options" icon={<IconDots size={18}/>} onClick={onOpen} disabled={!onOpen}/></div><div className="mb-contact-mini-foot"><StatusDot label={status} tone="info"/><span>{phone}</span></div><div className="mb-contact-mini-actions"><Button size="sm" onClick={onOpen} disabled={!onOpen}>View profile</Button><Button size="sm" tone="pink" icon={<IconPhone size={15}/>} onClick={onCall} disabled={!onCall}>Call</Button></div></article>;
}

export type DataColumn<T> = {key:string;label:string;render:(row:T)=>React.ReactNode;sortValue?:(row:T)=>DataValue;align?:'left'|'right';width?:string};
export function DataTable<T>({rows,columns,getId,selected,onSelectionChange,empty='No records found',sortBy:initialSort,perPage=5,caption}:{rows:readonly T[];columns:DataColumn<T>[];getId:(row:T)=>string;selected?:string[];onSelectionChange?:(next:string[])=>void;empty?:string;sortBy?:string;perPage?:number;caption?:string}) {
 const [sortBy,setSortBy]=useState(initialSort??''),[direction,setDirection]=useState<SortDirection>('asc'),[page,setPage]=useState(1);
 const sortable=columns.find(c=>c.key===sortBy)?.sortValue;
 const sorted=useMemo(()=>sortable?sortRecords(rows,sortable,direction):[...rows],[rows,sortable,direction]);
 const range=paginationRange(sorted.length,page,perPage);
 const visible=sorted.slice(range.startIndex,range.startIndex+Math.max(1,perPage));
 const visibleIds=visible.map(getId), allSelected=visibleIds.length>0&&visibleIds.every(id=>selected?.includes(id));
 const toggleAll=()=>onSelectionChange?.(allSelected?(selected??[]).filter(id=>!visibleIds.includes(id)):[...new Set([...(selected??[]),...visibleIds])]);
 const handleSort=(key:string)=>{if(key===sortBy)setDirection(v=>v==='asc'?'desc':'asc');else{setSortBy(key);setDirection('asc')}setPage(1)};
 return <div className="mb-table-shell"><div className="mb-table-scroll"><table className="mb-data-table">{caption&&<caption className="mb-table-caption">{caption}</caption>}<thead><tr>{onSelectionChange&&<th className="mb-select-col" scope="col"><input type="checkbox" aria-label="Select all rows on this page" checked={allSelected} onChange={toggleAll} disabled={!visibleIds.length}/></th>}{columns.map(col=><th scope="col" key={col.key} aria-sort={col.sortValue?(sortBy===col.key?(direction==='asc'?'ascending':'descending'):'none'):undefined} style={{width:col.width,textAlign:col.align??'left'}}>{col.sortValue?<button type="button" onClick={()=>handleSort(col.key)} >{col.label}{sortBy===col.key?(direction==='asc'?<IconArrowUp size={14}/>:<IconArrowDown size={14}/>):<span className="mb-sort-idle">↕</span>}</button>:col.label}</th>)}</tr></thead><tbody>{visible.map(row=><tr key={getId(row)}>{onSelectionChange&&<td className="mb-select-col"><input type="checkbox" aria-label={`Select row ${getId(row)}`} checked={selected?.includes(getId(row))??false} onChange={()=>onSelectionChange(selected?.includes(getId(row))?selected.filter(id=>id!==getId(row)):[...(selected??[]),getId(row)])}/></td>}{columns.map(col=><td key={col.key} style={{textAlign:col.align??'left'}}>{col.render(row)}</td>)}</tr>)}{!visible.length&&<tr><td colSpan={columns.length+(onSelectionChange?1:0)} className="mb-table-empty">{empty}</td></tr>}</tbody></table></div><Pagination total={sorted.length} page={range.page} perPage={perPage} onChange={setPage}/></div>;
}

export function Pagination({page,total,perPage=10,onChange}:{page:number;total:number;perPage?:number;onChange:(page:number)=>void}) {
 const range=paginationRange(total,page,perPage);
 return <nav className="mb-pagination" aria-label="Pagination"><span>{range.from}–{range.to} of {range.total}</span><div><button type="button" aria-label="Previous page" disabled={range.page===1} onClick={()=>onChange(range.page-1)}><IconChevronLeft size={18}/></button><span>Page {range.page} of {range.pages}</span><button type="button" aria-label="Next page" disabled={range.page===range.pages} onClick={()=>onChange(range.page+1)}><IconChevronRight size={18}/></button></div></nav>;
}

export function CopyField({value,label='Copy value',onCopied}:{value:string;label?:string;onCopied?:()=>void}) {
 const [copied,setCopied]=useState(false);
 const copy=async()=>{try{await navigator.clipboard.writeText(value);setCopied(true);onCopied?.()}catch{setCopied(false)}};
 return <div className="mb-copy-field"><code>{value}</code><button type="button" aria-label={label} onClick={()=>void copy()}>{copied?<IconCheck size={16}/>:<IconCopy size={16}/>}<span>{copied?'Copied':'Copy'}</span></button></div>;
}
