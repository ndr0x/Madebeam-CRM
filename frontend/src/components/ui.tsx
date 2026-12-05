import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconCalendar, IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight, IconCircleCheck, IconInfoCircle, IconSearch, IconX, IconAlertCircle } from './product-icons';
import { format, isSameDay, startOfMonth, addMonths, addDays, startOfWeek, isSameMonth } from 'date-fns';
import { positionSelectMenu } from '../lib/select-popover';
import { filterSearchOptions, type SearchRecordOption } from '../lib/record-search';

type NativeButton = React.ButtonHTMLAttributes<HTMLButtonElement>;
export type ButtonTone = 'outline'|'solid'|'neutral'|'blue'|'mint'|'pink'|'ghost';
export function Button({tone='outline',size='md',children,className='',icon,trailing,...rest}: NativeButton & {tone?:ButtonTone;size?:'sm'|'md'|'lg';icon?:React.ReactNode;trailing?:React.ReactNode}) {
 return <button type="button" className={`ui-button ui-button-${tone} ui-button-${size} ${className}`} {...rest}>{icon}{children}{trailing}</button>;
}
export function IconButton({icon,label,active=false,className='',...rest}: Omit<NativeButton,'children'> & {icon:React.ReactNode;label:string;active?:boolean}) {
 return <button type="button" data-mb-tooltip={label} aria-label={label} className={`ui-icon-button ${active?'is-active':''} ${className}`} {...rest}>{icon}</button>;
}
export function Pill({children,tone='neutral',className=''}:{children:React.ReactNode;tone?:'neutral'|'blue'|'mint'|'pink'|'gray'|'yellow'|'outline';className?:string}) {return <span className={`ui-pill pill-${tone} ${className}`}>{children}</span>}
export function Surface({children,className='',tight=false,...rest}:React.HTMLAttributes<HTMLDivElement>&{tight?:boolean}) {return <div className={`ui-surface ${tight?'tight':''} ${className}`} {...rest}>{children}</div>}
export function Field({label,children,hint,required=false,className=''}:{label:string;children:React.ReactNode;hint?:string;required?:boolean;className?:string}) {return <label className={`ui-field ${className}`}><span className="field-label">{label}{required&&' *'}</span>{children}{hint&&<span className="field-hint">{hint}</span>}</label>}
export function Input({startIcon,endIcon,className='',...props}: React.InputHTMLAttributes<HTMLInputElement>&{startIcon?:React.ReactNode;endIcon?:React.ReactNode}) {return <span className={`ui-input-shell ${className}`}>{startIcon&&<span className="ui-input-leading">{startIcon}</span>}<input {...props}/>{endIcon&&<span className="ui-input-trailing">{endIcon}</span>}</span>}
export function SearchInput({value,onChange,placeholder='Search...',className=''}:{value:string;onChange:(s:string)=>void;placeholder?:string;className?:string}) {return <Input className={className} startIcon={<IconSearch size={16}/>} value={value} onChange={e=>onChange(e.currentTarget.value)} placeholder={placeholder}/>}
export function Textarea({className='',...rest}:React.TextareaHTMLAttributes<HTMLTextAreaElement>) {return <textarea className={`ui-textarea ${className}`} {...rest}/>}
export function Segmented<T extends string>({options,value,onChange,className=''}:{options:{value:T;label:string}[];value:T;onChange:(v:T)=>void;className?:string}) {return <div className={`ui-segmented ${className}`} role="tablist">{options.map(o=><button role="tab" aria-selected={o.value===value} className={o.value===value?'selected':''} type="button" key={o.value} onClick={()=>onChange(o.value)}>{o.label}</button>)}</div>}
export function Tabs<T extends string>({options,value,onChange,className=''}:{options:{value:T;label:string;icon?:React.ReactNode}[];value:T;onChange:(v:T)=>void;className?:string}) {return <div className={`ui-tabs ${className}`} role="tablist">{options.map(o=><button type="button" role="tab" aria-selected={value===o.value} key={o.value} className={value===o.value?'selected':''} onClick={()=>onChange(o.value)}>{o.icon}{o.label}</button>)}</div>}
export type Option = {label:string;value:string;description?:string;disabled?:boolean};
/** Shared select: render menus in a body portal so panels, tables, and modals cannot clip them. */
export function Select({value,onChange,options,placeholder='Select',className='',disabled=false,compact=false}:{value:string;onChange:(s:string)=>void;options:Option[];placeholder?:string;className?:string;disabled?:boolean;compact?:boolean}) {
 const [open,setOpen]=useState(false);
 const [cursor,setCursor]=useState(0);
 const [position,setPosition]=useState({top:0,left:0,width:190,maxHeight:265});
 const root=useRef<HTMLDivElement>(null);
 const menu=useRef<HTMLDivElement>(null);
 const triggerRef=useRef<HTMLButtonElement>(null);
 const menuId=React.useId();
 const enabled=options.map((o,i)=>o.disabled?-1:i).filter(i=>i>=0);
 const selectedIndex=options.findIndex(o=>o.value===value);
 const toggle=()=>{setCursor(selectedIndex>=0?selectedIndex:(enabled[0]??0));setOpen(o=>!o)};
 const choose=(index:number)=>{
  const candidate=options[index];
  if(!candidate||candidate.disabled)return;
  onChange(candidate.value);
  setOpen(false);
  triggerRef.current?.focus();
 };
 useEffect(()=>{
  if(!open)return;
  const dismiss=(e:PointerEvent)=>{
   const target=e.target as Node;
   if(!root.current?.contains(target)&&!menu.current?.contains(target))setOpen(false);
  };
  document.addEventListener('pointerdown',dismiss);
  return()=>document.removeEventListener('pointerdown',dismiss);
 },[open]);
 useLayoutEffect(()=>{
  if(!open)return;
  const update=()=>{
   const rect=triggerRef.current?.getBoundingClientRect();
   if(!rect)return;
   // Opportunity stage pills use their existing narrower 174px menu.
   const preferredWidth=root.current?.closest('.opportunity-card-stage')?174:Math.max(190,rect.width);
   const naturalHeight=menu.current?.scrollHeight||265;
   setPosition(positionSelectMenu(rect,{width:window.innerWidth,height:window.innerHeight},naturalHeight,preferredWidth));
  };
  update();
  window.addEventListener('resize',update);
  window.addEventListener('scroll',update,true);
  return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)};
 },[open,options.length]);
 const onKeyDown=(e:React.KeyboardEvent<HTMLDivElement>)=>{
  if(disabled)return;
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false);triggerRef.current?.focus();return}
  if(e.key==='Tab'&&open){setOpen(false);return}
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&enabled.length){
   e.preventDefault();const direction=e.key==='ArrowDown'?1:-1;
   setCursor(prev=>{const index=enabled.indexOf(open?prev:(selectedIndex>=0?selectedIndex:enabled[0]));return enabled[(index+direction+enabled.length)%enabled.length]??0});
   setOpen(true);return;
  }
  if((e.key==='Enter'||e.key===' ')&&open){e.preventDefault();choose(cursor)}
 };
 const popup=<div ref={menu} id={menuId} className="ui-select-menu ui-select-portal" role="listbox" aria-label="Select an option" style={position}>
  {options.map((o,i)=><button role="option" aria-selected={o.value===value} type="button" key={o.value} disabled={o.disabled} className={cursor===i?'keyboard-active':''} onMouseEnter={()=>setCursor(i)} onClick={()=>choose(i)}><span><span>{o.label}</span>{o.description&&<small>{o.description}</small>}</span>{o.value===value&&<IconCheck size={15}/>}</button>)}
 </div>;
 return <div className={`ui-select ${className}`} ref={root} onKeyDown={onKeyDown}>
  <button ref={triggerRef} type="button" className={`ui-select-trigger ${compact?'compact':''}`} aria-haspopup="listbox" aria-controls={open?menuId:undefined} aria-expanded={open} disabled={disabled} onClick={toggle}><span className={value?'':'placeholder'}>{options.find(o=>o.value===value)?.label||placeholder}</span><IconChevronDown size={16}/></button>
  {open&&createPortal(popup,document.body)}
 </div>;
}

/** Search-first select for large CRM record lists. The menu is portaled above modal clipping. */
export function SearchSelect({value,onChange,options,placeholder='Search records',className='',disabled=false}: {
 value:string;onChange:(value:string)=>void;options:SearchRecordOption[];placeholder?:string;className?:string;disabled?:boolean;
}) {
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState('');
 const [cursor,setCursor]=useState(0);
 const [position,setPosition]=useState({top:0,left:0,width:240,maxHeight:265});
 const root=useRef<HTMLDivElement>(null);
 const popup=useRef<HTMLDivElement>(null);
 const input=useRef<HTMLInputElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const id=React.useId();
 const found=React.useMemo(()=>filterSearchOptions(options,query,40),[options,query]);
 const enabled=found.filter(item=>!item.disabled);
 const current=options.find(item=>item.value===value);
 const show=()=>{if(disabled)return;setQuery('');setCursor(0);setOpen(true)};
 const close=(focus=false)=>{setOpen(false);if(focus)trigger.current?.focus()};
 const choose=(item:SearchRecordOption)=>{if(item.disabled)return;onChange(item.value);close(true)};
 useEffect(()=>{
  if(!open)return;
  input.current?.focus();
  const dismiss=(event:PointerEvent)=>{const t=event.target as Node;if(!root.current?.contains(t)&&!popup.current?.contains(t))close()};
  document.addEventListener('pointerdown',dismiss);
  return()=>document.removeEventListener('pointerdown',dismiss);
 },[open]);
 useLayoutEffect(()=>{
  if(!open)return;
  const update=()=>{
   const rect=trigger.current?.getBoundingClientRect();
   if(!rect)return;
   setPosition(positionSelectMenu(rect,{width:window.innerWidth,height:window.innerHeight},popup.current?.scrollHeight||265,Math.max(270,rect.width)));
  };
  update();
  window.addEventListener('resize',update);
  window.addEventListener('scroll',update,true);
  return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)};
 },[open,options.length]);
 const onKeyDown=(event:React.KeyboardEvent<HTMLInputElement>)=>{
  // Escape must not dismiss the parent modal; leave the user in the form.
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);return}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();setCursor(previous=>(previous+(event.key==='ArrowDown'?1:-1)+Math.max(1,enabled.length))%Math.max(1,enabled.length));return;
  }
  if(event.key==='Home'){event.preventDefault();setCursor(0);return}
  if(event.key==='End'){event.preventDefault();setCursor(Math.max(0,enabled.length-1));return}
  if(event.key==='Enter'){event.preventDefault();event.stopPropagation();if(enabled[cursor])choose(enabled[cursor]);return}
  if(event.key==='Tab'){event.preventDefault();close(true)};
 };
 const menu=<div id={id} ref={popup} className="ui-record-search-menu" style={position}>
  <div className="ui-record-search-head"><IconSearch size={17}/><input ref={input} type="search" role="combobox" aria-label="Find an account or person" aria-autocomplete="list" aria-controls={`${id}-results`} aria-expanded={true} aria-activedescendant={enabled[cursor]?`${id}-option-${cursor}`:undefined} value={query} onChange={event=>{setQuery(event.target.value);setCursor(0)}} onKeyDown={onKeyDown} placeholder="Search by name, company or domain" autoComplete="off" /></div>
  <div id={`${id}-results`} className="ui-record-search-results" role="listbox" aria-label="Matching records">
   {enabled.length?enabled.map((item,index)=><button id={`${id}-option-${index}`} key={item.value} type="button" role="option" aria-selected={item.value===value} className={index===cursor?'keyboard-active':''} onPointerMove={()=>setCursor(index)} onClick={()=>choose(item)}><span className="ui-record-search-copy"><strong>{item.label}</strong>{item.description&&<small>{item.description}</small>}</span>{item.value===value&&<IconCheck size={15}/>}</button>):<div className="ui-record-search-empty">No matching records</div>}
  </div>
 </div>;
 return <div className={`ui-select ui-record-search ${className}`} ref={root}>
  <button type="button" ref={trigger} className="ui-select-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?`${id}-results`:undefined} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();show()}}} onClick={()=>open?close():show()}><span className={current?'':'placeholder'}>{current?.label||placeholder}</span><IconChevronDown size={16}/></button>
  {open&&createPortal(menu,document.body)}
 </div>;
}

export function Modal({open,onClose,title,icon,children,footer,size='md'}:{open:boolean;onClose:()=>void;title:string;icon?:React.ReactNode;children:React.ReactNode;footer?:React.ReactNode;size?:'sm'|'md'|'lg'}) {
 useEffect(()=>{if(!open)return; const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!(e.target as HTMLElement)?.closest?.('.ui-record-search-menu'))onClose()};document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey)},[open,onClose]);
 if(!open)return null;
 return <div className="ui-modal-backdrop" onPointerDown={e=>{if(e.target===e.currentTarget)onClose()}} role="presentation"><section role="dialog" aria-modal="true" aria-label={title} className={`ui-modal ui-modal-${size}`}><header className="modal-head"><div>{icon}{title}</div><IconButton icon={<IconX size={19}/>} label="Close dialog" onClick={onClose}/></header><div className="modal-body">{children}</div>{footer&&<footer className="modal-footer">{footer}</footer>}</section></div>;
}
function toDate(iso:string) {const d=new Date(`${iso}T12:00:00`);return Number.isNaN(d.getTime())?new Date():d;}
/** Shared Madebeam calendar: the approved date-dot artwork and one picker across every screen. */
export function DatePicker({value,onChange,placeholder='Choose a date',className='',minDate}:{value:string;onChange:(val:string)=>void;placeholder?:string;className?:string;minDate?:string}){
 const [open,setOpen]=useState(false);
 const [month,setMonth]=useState(()=>startOfMonth(value?toDate(value):new Date()));
 const [position,setPosition]=useState({top:8,left:8});
 const root=useRef<HTMLDivElement>(null);
 const popup=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(value)setMonth(startOfMonth(toDate(value)))},[value]);
 useEffect(()=>{
  if(!open)return;
  const dismiss=(e:PointerEvent)=>{const target=e.target as Node;if(!root.current?.contains(target)&&!popup.current?.contains(target))setOpen(false)};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)};
 },[open]);
 // Render above scroll-clipped modals, drawers and record panels. Keep the date grid in the viewport.
 useLayoutEffect(()=>{
  if(!open)return;
  const update=()=>{
   const trigger=root.current?.getBoundingClientRect();if(!trigger)return;
   const width=popup.current?.offsetWidth||303;
   const height=popup.current?.offsetHeight||450;
   const left=Math.max(8,Math.min(window.innerWidth-width-8,trigger.right-width));
   const below=trigger.bottom+8;
   const above=trigger.top-height-8;
   const top=below+height<=window.innerHeight-8?below:above>=8?above:Math.max(8,Math.min(below,window.innerHeight-height-8));
   setPosition({top,left});
  };
  update();
  window.addEventListener('resize',update);
  window.addEventListener('scroll',update,true);
  return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)};
 },[open,month,value]);
 const start=startOfWeek(startOfMonth(month),{weekStartsOn:1});
 const days=Array.from({length:42},(_,i)=>addDays(start,i));
 const isAllowed=(date:Date)=>!minDate||format(date,'yyyy-MM-dd')>=minDate;
 const choose=(date:Date)=>{if(!isAllowed(date))return;onChange(format(date,'yyyy-MM-dd'));setOpen(false)};
 const shortcuts=[{label:'Today',date:new Date()},{label:'Tomorrow',date:addDays(new Date(),1)},{label:'Next week',date:addDays(new Date(),7)}];
 const panel=<div ref={popup} className="calendar-popover calendar-portal" role="dialog" aria-label="Choose a date" style={{top:position.top,left:position.left}}>
  <div className="calendar-input">{value||'YYYY-MM-DD'}</div>
  <div className="calendar-header"><IconButton label="Previous month" icon={<IconChevronLeft size={18}/>} onClick={()=>setMonth(addMonths(month,-1))}/><span>{format(month,'MMMM yyyy')}</span><IconButton label="Next month" icon={<IconChevronRight size={18}/>} onClick={()=>setMonth(addMonths(month,1))}/></div>
  <div className="calendar-weekdays">{['M','T','W','T','F','S','S'].map((d,i)=><span key={i}>{d}</span>)}</div>
  <div className="calendar-grid">{days.map((day,i)=><button type="button" key={i} aria-label={format(day,'EEEE, MMMM do, yyyy')} aria-pressed={!!value&&isSameDay(day,toDate(value))} disabled={!isAllowed(day)} className={`${!isSameMonth(day,month)?'outside':''} ${value&&isSameDay(day,toDate(value))?'chosen':''} ${isSameDay(day,new Date())?'today':''}`} onClick={()=>choose(day)}>{format(day,'d')}</button>)}</div>
  <div className="calendar-shortcuts">{shortcuts.map(({label,date})=><button key={label} type="button" disabled={!isAllowed(date)} onClick={()=>choose(date)}><IconCalendar size={16}/> {label}</button>)}<button type="button" onClick={()=>{onChange('');setOpen(false)}}><IconX size={17}/> No date</button></div>
 </div>;
 return <div className={`ui-date-picker ${className}`} ref={root}><button className="date-trigger" type="button" aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(!open)}><span className={value?'':'placeholder'}>{value?format(toDate(value),'MM/dd/yyyy'):placeholder}</span><IconCalendar size={17}/></button>{open&&createPortal(panel,document.body)}</div>;
}
export function Switch({checked,onChange,label}:{checked:boolean;onChange:(v:boolean)=>void;label?:string}){return <label className="ui-switch-line"><button role="switch" aria-checked={checked} type="button" onClick={()=>onChange(!checked)} className={`ui-switch ${checked?'on':''}`}><span/></button>{label&&<span>{label}</span>}</label>}
export function Check({checked,onChange,label}:{checked:boolean;onChange:(val:boolean)=>void;label:string}){return <label className="ui-checkbox"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span className="ui-checkbox-square">{checked&&<IconCheck size={13}/>}</span>{label}</label>}
export function Avatar({src,name,size=42,className=''}:{src?:string;name:string;size?:number;className?:string}){const [failed,setFailed]=useState(false);return <span className={`ui-avatar ${className}`} style={{width:size,height:size,minWidth:size}}>{src&&!failed?<img src={src} alt="" loading="lazy" onError={()=>setFailed(true)}/>:<span>{name.split(' ').slice(0,2).map(s=>s[0]).join('')}</span>}</span>}
export function EmptyState({icon,title,description,action}:{icon?:React.ReactNode;title:string;description?:string;action?:React.ReactNode}){return <div className="ui-empty-state"><div className="empty-symbol">{icon||<IconInfoCircle size={21}/>}</div><div className="empty-title">{title}</div>{description&&<p>{description}</p>}{action&&<div className="mt-4">{action}</div>}</div>}
export function Progress({value,max=100}:{value:number;max?:number}){return <div className="ui-progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><span style={{width:`${Math.min(100,Math.max(0,(value/max)*100))}%`}}/></div>}
export function Keycap({children}:{children:React.ReactNode}){return <kbd className="ui-keycap">{children}</kbd>}
export function Divider({className=''}:{className?:string}){return <div className={`ui-divider ${className}`}/>}
export function Toast({message,onDismiss}:{message:string;onDismiss:()=>void}){useEffect(()=>{if(!message)return;const t=setTimeout(onDismiss,3400);return()=>clearTimeout(t)},[message,onDismiss]);return message?<div className="ui-toast" role="status"><IconCircleCheck size={19}/>{message}<IconButton label="Dismiss" icon={<IconX size={16}/>} onClick={onDismiss}/></div>:null}
export function HelperNotice({children,tone='info'}:{children:React.ReactNode;tone?:'info'|'warning'}){return <div className={`ui-helper helper-${tone}`}>{tone==='warning'?<IconAlertCircle size={18}/>:<IconInfoCircle size={18}/>}<span>{children}</span></div>}

/** Shared anchored action menu for toolbars and record actions. */
export type MenuAction = { id: string; label: string; icon?: React.ReactNode; disabled?: boolean; destructive?: boolean };
export function ActionMenu({label='More actions',items,onAction}:{label?:string;items:MenuAction[];onAction:(id:string)=>void}) {
 const [open,setOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const dismiss=(e:PointerEvent)=>{if(root.current&&!root.current.contains(e.target as Node))setOpen(false)};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)}},[open]);
 return <div ref={root} className="ui-action-menu"><button className="ui-action-trigger" aria-expanded={open} aria-haspopup="menu" type="button" onClick={()=>setOpen(o=>!o)}>{label}<IconChevronDown size={15}/></button>{open&&<div className="ui-action-menu-content" role="menu">{items.map(item=><button type="button" role="menuitem" key={item.id} disabled={item.disabled} className={item.destructive?'destructive':''} onClick={()=>{setOpen(false);onAction(item.id)}}>{item.icon}<span>{item.label}</span></button>)}</div>}</div>;
}
/** Right-side contextual drawer; uses the same nested rounded overlay grammar as Modal. */
export function Drawer({open,onClose,title,icon,children,footer}:{open:boolean;onClose:()=>void;title:string;icon?:React.ReactNode;children:React.ReactNode;footer?:React.ReactNode}){
 useEffect(()=>{if(!open)return;const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!(e.target as HTMLElement)?.closest?.('.ui-record-search-menu'))onClose()};document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey)},[open,onClose]);
 if(!open)return null;
 return <div className="ui-drawer-backdrop" role="presentation" onPointerDown={e=>{if(e.target===e.currentTarget)onClose()}}><aside className="ui-drawer" role="dialog" aria-modal="true" aria-label={title}><header className="ui-drawer-head"><span>{icon}{title}</span><IconButton label="Close drawer" icon={<IconX size={19}/>} onClick={onClose}/></header><div className="ui-drawer-body">{children}</div>{footer&&<footer className="ui-drawer-footer">{footer}</footer>}</aside></div>;
}
