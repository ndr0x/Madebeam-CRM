import {useEffect,useState} from 'react';
import {Button,Field,Modal,Select,Textarea} from './ui';
import {IconCheck,IconPencil,IconNotes} from './product-icons';
import {MEDDIC_FIELDS,confirmedMeddic,validateMeddicEvidence,type MeddicAssessment,type MeddicKey,type MeddicEvidence,type MeddicState} from '../lib/meddic';
import type {Activity} from '../data/demo';
import './meddic.css';
import {useRecordSubmission} from '../lib/record-submission';
const defaults:MeddicEvidence={state:'unknown',note:'',source:'',updatedAt:''};
const stateOptions=[{value:'unknown',label:'Unknown'},{value:'exploring',label:'Exploring'},{value:'confirmed',label:'Confirmed'},{value:'disproved',label:'Disproved'}];
export function MeddicPanel({value,activities,onChange,notify}:{value?:MeddicAssessment;activities:Activity[];onChange:(v:MeddicAssessment)=>void|Promise<void>;notify:(s:string)=>void}){
 const {submit}=useRecordSubmission(notify);
 const [editKey,setEditKey]=useState<MeddicKey|null>(null);
 const [draft,setDraft]=useState<MeddicEvidence>(defaults);
 const count=confirmedMeddic(value);
 useEffect(()=>{setEditKey(null)},[activities.length]);
 const field=MEDDIC_FIELDS.find(f=>f.key===editKey);
 const edit=(key:MeddicKey)=>{setEditKey(key);setDraft(value?.[key]||defaults)};
 const save=()=>{if(!editKey)return;const entry={...draft,note:draft.note.trim(),updatedAt:new Date().toISOString()};if(!validateMeddicEvidence(entry)){notify('Add specific evidence before marking a criterion confirmed');return}submit(()=>onChange({...value,[editKey]:entry}),()=>setEditKey(null))};
 return <section className="mb-meddic"><div className="mb-meddic-heading"><div><h2>MEDDIC qualification</h2><p>Evidence-backed opportunity assessment</p></div><span>{count} of 6 confirmed</span></div>
 <div className="mb-meddic-rail" aria-label={`${count} of six MEDDIC criteria confirmed`}>{MEDDIC_FIELDS.map(f=><span key={f.key} className={`status-${value?.[f.key]?.state||'unknown'}`} title={`${f.title}: ${value?.[f.key]?.state||'unknown'}`}/>)}</div>
 <div className="mb-meddic-rows">{MEDDIC_FIELDS.map(f=>{const current=value?.[f.key];const status=current?.state||'unknown';return <button type="button" className="mb-meddic-row" key={f.key} onClick={()=>edit(f.key)}><span className="mb-meddic-letter">{f.initial}</span><span className="mb-meddic-details"><strong>{f.title}</strong><small>{current?.note?.trim()||f.prompt}</small>{current?.source&&<em>Linked to recorded activity</em>}</span><span className={`mb-meddic-state state-${status}`}>{status}</span><IconPencil size={16}/></button>})}</div>
 <Modal open={!!editKey} onClose={()=>setEditKey(null)} title={field?.title||'MEDDIC evidence'} icon={<IconNotes size={18}/>} footer={<><Button onClick={()=>setEditKey(null)}>Cancel</Button><Button tone="solid" onClick={save}>Save evidence</Button></>}><div className="mb-meddic-edit"><Field label="Assessment"><Select value={draft.state} onChange={v=>setDraft(d=>({...d,state:v as MeddicState}))} options={stateOptions}/></Field><Field label="Evidence"><Textarea rows={5} value={draft.note} onChange={e=>setDraft(d=>({...d,note:e.target.value}))} placeholder={field?.prompt}/></Field><Field label="Supporting CRM activity"><Select value={draft.source||''} onChange={v=>setDraft(d=>({...d,source:v}))} options={[{value:'',label:'Not linked'},...activities.slice(0,35).map(a=>({value:a.id,label:`${a.title} · ${a.time.slice(0,10)}`}))]}/></Field><p>Confirmed requires written evidence. Unknown and exploring states do not count toward qualification.</p></div></Modal>
 </section>;
}
