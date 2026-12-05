import React, { useState } from 'react';
import { IconCheck, IconTrendingUp } from './product-icons';
import { Avatar, Surface } from './ui';
import type { Contact } from '../data/demo';

export function Brand(){return <div className="brand-logo" title="Madebeam"><img src={import.meta.env.BASE_URL+'assets/mark-reference.png'} alt="Madebeam" /></div>}

export function AccountLogo({contact,size=22}:{contact:Contact;size?:number}) {
 const [failed,setFailed]=useState(false);
 const bg=contact.brandColor;
 return <span title={contact.company} className="account-logo" style={{width:size,height:size,background:bg,color:['#202020','#272727','#111111'].includes(bg)?'#fff':'#111'}}>
  {!failed&&<img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(contact.domain)}&sz=64`} alt="" loading="lazy" onError={()=>setFailed(true)}/>}
  {failed&&contact.company.slice(0,1)}
 </span>;
}

export function CompanyLine({contact}:{contact:Contact}){return <span className="company-line"><AccountLogo contact={contact}/><span>{contact.company}</span></span>}

export function Person({contact,size=48}:{contact:Contact;size?:number}){return <Avatar src={contact.avatar} name={contact.name} size={size}/>}

export function MetricCard({title,value,detail,icon}:{title:string;value:string|number;detail:string;icon?:React.ReactNode}){return <Surface className="metric-card"><div className="metric-label">{title} {icon||<IconTrendingUp size={16} stroke={1.7}/>}</div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></Surface>}

export function ContactCard({contact,active,onClick,view='list'}:{contact:Contact;active:boolean;onClick:()=>void;view?:'list'|'large'}){return <button type="button" className={`contact-card ${active?'selected':''} ${view==='large'?'large':''}`} onClick={onClick}><Person contact={contact} size={48}/><span className="contact-summary"><strong>{contact.name}</strong><span><CompanyLine contact={contact}/></span></span>{active&&<span className="contact-selected"><IconCheck size={16}/> Selected</span>}</button>}

export function InfoPair({icon,label,children}:{icon:React.ReactNode;label:string;children:React.ReactNode}){return <div className="info-pair"><span className="info-icon">{icon}</span><span className="info-label">{label}</span><span className="info-value">{children}</span></div>}

export function ViewHeader({title,right,sub}:{title:string;sub?:string;right?:React.ReactNode}){return <header className="view-header"><div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div>{right&&<div className="view-header-actions">{right}</div>}</header>}
