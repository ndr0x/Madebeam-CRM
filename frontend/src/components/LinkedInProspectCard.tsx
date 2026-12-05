import React, {useEffect, useState} from 'react';
import {Button, Input} from './ui';
import {Person} from './crm';
import {IconBrandLinkedin, IconExternalLink} from './product-icons';
import {linkedInPersonSearchUrl, normalizeLinkedInProfileUrl} from '../lib/linkedin';
import type {Contact} from '../data/demo';
import {useRecordSubmission} from '../lib/record-submission';
import './linkedin-prospect.css';

/** A CRM-held research snapshot, not an embedded or live-synced LinkedIn profile. */
export function LinkedInProspectCard({contact,onSave,notify,readOnly}:{
 contact:Contact;onSave:(contactId:string,url:string)=>void|Promise<void>;notify:(message:string)=>void;readOnly?:boolean;
}){
 const {saving,submit}=useRecordSubmission(notify);
 const [draft,setDraft]=useState(contact.linkedin||'');
 useEffect(()=>setDraft(contact.linkedin||''),[contact.id,contact.linkedin]);
 const saved=normalizeLinkedInProfileUrl(contact.linkedin||'');
 const searchUrl=linkedInPersonSearchUrl(contact.name,contact.company);
 const linkedProfile=Boolean(saved);
 const save=()=>{
  const normalized=normalizeLinkedInProfileUrl(draft);
  if(normalized===null){notify('Use a valid LinkedIn member URL (linkedin.com/in/...)');return;}
  submit(()=>onSave(contact.id,normalized),()=>notify(normalized?'LinkedIn profile URL saved':'LinkedIn profile URL cleared'));
 };
 return <section className="mb-linkedin-card" aria-label="LinkedIn research preview">
  <div className="mb-linkedin-card-top"><span><IconBrandLinkedin size={18}/> Prospect research</span><span className="mb-linkedin-source">CRM snapshot · not live LinkedIn data</span></div>
  <div className="mb-linkedin-profile">
   <Person contact={contact} size={64}/>
   <div className="mb-linkedin-identity"><h3>{contact.name}</h3><p>{contact.role || 'Role not specified'}</p><span>{contact.company}</span></div>
  </div>
  <div className="mb-linkedin-facts">
   <div><span>Company</span><strong>{contact.company}</strong></div>
   <div><span>Location</span><strong>{contact.city||'Not recorded'}</strong></div>
   <div><span>Research notes</span><p>{contact.notes?.trim()||'No prospect research notes saved yet.'}</p></div>
  </div>
  <div className="mb-linkedin-link"><label htmlFor="mb-linked-profile-url">Prospect LinkedIn URL</label><div className="mb-linkedin-link-controls"><Input id="mb-linked-profile-url" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="https://www.linkedin.com/in/..."/><Button onClick={save} disabled={readOnly||saving||draft.trim()===(contact.linkedin||'').trim()}>Save</Button></div></div>
  <div className="mb-linkedin-actions">
   <a className="ui-button ui-button-outline ui-button-md" href={linkedProfile?saved!:searchUrl} target="_blank" rel="noopener noreferrer">{linkedProfile?'View prospect on LinkedIn':'Find prospect on LinkedIn'} <IconExternalLink size={16}/></a>
   <a href={`https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(contact.company)}`} target="_blank" rel="noopener noreferrer">Find company <IconExternalLink size={14}/></a>
  </div>
  <p className="mb-linkedin-disclaimer">This card shows information saved in Madebeam CRM. A LinkedIn URL must be checked against the correct person before use.</p>
 </section>;
}
