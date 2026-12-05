import React,{useMemo,useRef,useState} from 'react';
import {IconArrowRight,IconChevronLeft,IconFolder,IconPlus,IconSearch,IconPhone,IconTrash,IconX,IconLock,IconCheck,IconUserCircle} from '../components/product-icons';
import {Button,Field,Input,Modal,Pill,SearchInput,Segmented,Select,Surface} from '../components/ui';
import {Person,ViewHeader} from '../components/crm';
import type {Contact,Activity,ContactStatus} from '../data/demo';
import type {CallingBatch,ImportMapping,ImportRow,ImportSource,ImportField} from '../lib/calling-batches';
import {attemptedInBatch,membersOfBatch,prepareCallingImport,suggestCallingImportMapping,validateCallingImportMapping,previewPreparedCallingImport,IMPORT_FIELDS,planCallingImport} from '../lib/calling-batches';
import {UploadCloudIcon} from '../components/UploadCloudIcon';
import {useRecordSubmission} from '../lib/record-submission';
import {HostedRecordsError,type BatchImportReport,type PreviewBatchImport} from '../lib/hosted-records';
import './calling-batches.css';

type Props={
 hosted?:boolean;readOnly?:boolean;
 onPreviewImport?:PreviewBatchImport;onCommitImport?:(id:string,reviewed:boolean,acceptSkipped:boolean)=>Promise<void>;
 contacts:Contact[];activities:Activity[];batches:CallingBatch[];openedId:string|null;selectedBatch:string;
 onOpen:(id:string|null)=>void;onCreate:(name:string)=>string|null|Promise<string>;onImport:(id:string|null,name:string,rows:ImportRow[],reviewed:boolean,source:string)=>boolean;
 onAddMembers:(id:string,ids:string[])=>void|Promise<void>;onRemoveMember:(id:string,contactId:string)=>void|Promise<void>;onDelete:(id:string)=>void|Promise<void>;
 onDial:(name:string)=>void;onOpenPerson:(id:string)=>void;onReview:(id:string)=>void|Promise<void>;notify:(text:string)=>void;
};
const byName=(a:Contact,b:Contact)=>a.name.localeCompare(b.name);
const statusTone=(s:ContactStatus)=>s==='Ready'?'mint':s==='Do not call'?'pink':'yellow';
const displayDate=(iso:string)=>{try{return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'}).format(new Date(iso))}catch{return '—'}};

export function CallingBatchesPage({hosted,readOnly,onPreviewImport,onCommitImport,contacts,activities,batches,openedId,selectedBatch,onOpen,onCreate,onImport,onAddMembers,onRemoveMember,onDelete,onDial,onOpenPerson,onReview,notify}:Props){
 const {saving,submit}=useRecordSubmission(notify);
 const batch=batches.find(b=>b.id===openedId);
 const [newOpen,setNewOpen]=useState(false);const [draftName,setDraftName]=useState('');
 const [importOpen,setImportOpen]=useState(false);const [importTarget,setImportTarget]=useState<string|null>(null);const [importName,setImportName]=useState('');
 const [importFile,setImportFile]=useState<File|null>(null);const [serverPreview,setServerPreview]=useState<BatchImportReport|null>(null);
 const importVersion=useRef(0);
 const [fileName,setFileName]=useState('');const [source,setSource]=useState<ImportSource|null>(null);const [mapping,setMapping]=useState<ImportMapping>({});const [importError,setImportError]=useState('');const [reviewed,setReviewed]=useState(false);const [acceptSkipped,setAcceptSkipped]=useState(false);
 const [addOpen,setAddOpen]=useState(false);const [addSearch,setAddSearch]=useState('');const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const [filter,setFilter]=useState<'All'|'Ready'|'Needs review'|'Do not call'>('All');const [search,setSearch]=useState('');
 const [confirmDelete,setConfirmDelete]=useState(false);
 const members=useMemo(()=>batch?membersOfBatch(batch.name,batches,contacts):[],[batch,batches,contacts]);
 const ready=members.filter(c=>c.status==='Ready'&&!!c.phone.trim());
 const attempted=attemptedInBatch(members,activities);
 const visible=members.filter(c=>(filter==='All'||c.status===filter)&&`${c.name} ${c.company} ${c.role} ${c.phone} ${c.email}`.toLowerCase().includes(search.trim().toLowerCase())).sort(byName);
 const mappingErrors=source?validateCallingImportMapping(source,mapping):[];
 const localPreview=useMemo(()=>source&&!mappingErrors.length?previewPreparedCallingImport(source,mapping,!hosted):null,[source,mapping,mappingErrors.join('|'),hosted]);
 const preview=serverPreview||localPreview;
 const validCount=serverPreview?.validCount??preview?.rows.length??0;
 const importPlan=useMemo(()=>{let counter=0;return localPreview?.rows.length&&!hosted?planCallingImport(localPreview.rows,contacts,importName,reviewed,()=>`preview-${++counter}`):null},[localPreview,contacts,importName,reviewed,hosted]);
 const counts=serverPreview?.counts||importPlan;
 const canPreview=!!importFile&&!mappingErrors.length&&!!localPreview&&!!(importTarget||importName.trim());
 const canImport=validCount>0&&!mappingErrors.length&&(!preview?.issues.length||acceptSkipped)&&!!(importTarget||importName.trim());
 const invalidatePreview=()=>{importVersion.current++;setServerPreview(null);setAcceptSkipped(false)};
 const openImport=(id:string|null)=>{
  setImportTarget(id);setImportName(id?batches.find(b=>b.id===id)?.name||'':'');
  invalidatePreview();setImportFile(null);
  setSource(null);setMapping({});setFileName('');setImportError('');setReviewed(false);setAcceptSkipped(false);setImportOpen(true);
 };
 const readFile=async(file?:File)=>{
  if(saving)return;
  invalidatePreview();setImportFile(null);
  const version=importVersion.current;
  setImportError('');setSource(null);setMapping({});setAcceptSkipped(false);setFileName(file?.name||'');if(!file)return;
  if(!/\.(csv|tsv|txt)$/i.test(file.name)){setImportError('Use a CSV or TSV file. Export Excel sheets as CSV first.');return}
  if(file.size>6_000_000){setImportError('File exceeds 6 MB. Split large lists into smaller CSV files.');return}
  try{
   const parsed=prepareCallingImport(await file.text());
   if(version!==importVersion.current)return;
   setImportFile(file);setSource(parsed);setMapping(suggestCallingImportMapping(parsed));
   if(!importTarget&&!importName.trim())setImportName(file.name.replace(/\.(csv|tsv|txt)$/i,'').replace(/[_-]/g,' '));
  }catch(error){if(version===importVersion.current)setImportError(error instanceof Error?error.message:'Could not read this file')}
 };
 const changeMapping=(field:ImportField,value:string)=>{
  setMapping(current=>{
   const next={...current};
   if(value==='')delete next[field];else next[field]=Number(value);
   return next;
  });invalidatePreview();
 };
 const finishImport=()=>{
  if(hosted&&!serverPreview&&onPreviewImport&&canPreview&&importFile){
   const version=importVersion.current;
   setImportError('');
   submit(()=>onPreviewImport({file:importFile,name:importName,batchId:importTarget,mapping}),report=>{
    if(version!==importVersion.current)return;
    setServerPreview(report);setAcceptSkipped(false);
   });
   return;
  }
  if(!canImport){setImportError(mappingErrors[0]||(!validCount?'No valid contacts to import':'Review or acknowledge skipped rows before importing'));return}
  if(hosted){
   if(serverPreview&&onCommitImport)submit(async()=>{
    try { await onCommitImport(serverPreview.id,reviewed,acceptSkipped); }
    catch(error) {
     if(error instanceof HostedRecordsError&&(error.status===409||error.status===410))invalidatePreview();
     throw error;
    }
   },()=>setImportOpen(false));
   return;
  }
  if(onImport(importTarget,importName,preview!.rows,reviewed,fileName))setImportOpen(false);
 };
 const addMatches=contacts.filter(c=>!batch?.contactIds.includes(c.id)&&`${c.name} ${c.company} ${c.email} ${c.role}`.toLowerCase().includes(addSearch.toLowerCase())).sort(byName).slice(0,75);
 const createNew=()=>{if(readOnly||!draftName.trim())return;submit(()=>onCreate(draftName),id=>{if(!id)return;setNewOpen(false);setDraftName('');onOpen(id)})};
 const addSelected=()=>{if(readOnly||!batch||!selectedIds.length)return;submit(()=>onAddMembers(batch.id,selectedIds),()=>{setAddOpen(false);setSelectedIds([]);setAddSearch('')})};
 const removeBatch=()=>{if(readOnly||!batch)return;submit(()=>onDelete(batch.id),()=>{setConfirmDelete(false);onOpen(null)})};
 return <div className="page-scroll mb-batches-page">
  {!batch? <>
   <ViewHeader title="Calling batches" right={<><Button icon={<UploadCloudIcon size={17}/>} disabled={readOnly} onClick={()=>openImport(null)}>Import CSV</Button><Button tone="solid" icon={<IconPlus size={17}/>} disabled={readOnly} onClick={()=>setNewOpen(true)}>New batch</Button></>}/>
   <div className="mb-batch-overview-grid">
    {batches.map(entry=>{
     const people=membersOfBatch(entry.name,batches,contacts);
     const eligible=people.filter(c=>c.status==='Ready'&&!!c.phone.trim());
     const count=attemptedInBatch(people,activities);
     return <Surface className="mb-batch-new-card" key={entry.id}>
      <button type="button" className="mb-batch-enter" onClick={()=>onOpen(entry.id)} aria-label={`Open ${entry.name}`}>
       <span className="mb-batch-icon"><IconFolder size={22}/></span>
       <span className="mb-batch-card-title">{entry.name}</span>
       <span className="mb-batch-card-meta">{people.length} people · {eligible.length} ready to call</span>
       <span className="mb-batch-card-foot">{count} reached <IconArrowRight size={17}/></span>
      </button>
      <div className="mb-batch-meter" aria-hidden="true"><span style={{width:`${people.length?Math.round(count/people.length*100):0}%`}}/></div>
      <div className="mb-batch-new-card-actions"><Button size="sm" onClick={()=>onOpen(entry.id)}>Open list</Button><Button size="sm" tone="solid" onClick={()=>onDial(entry.name)} disabled={readOnly||!eligible.length}>Dial <IconArrowRight size={15}/></Button></div>
     </Surface>
    })}
    {!batches.length&&<Surface className="mb-batch-empty">No batches yet. Import a CSV or create a batch.</Surface>}
   </div>
   <div className="mb-batch-disclaimer"><IconLock size={16}/> {hosted?'Calling is simulated. Importing numbers does not verify live calling eligibility.':"Calling is simulated. Importing numbers doesn't verify consent or dialing eligibility."}</div>
  </>:<>
   <div className="mb-batch-detail-back"><Button size="sm" onClick={()=>onOpen(null)} icon={<IconChevronLeft size={17}/>}>All batches</Button></div>
   <ViewHeader title={batch.name} right={<><Button onClick={()=>openImport(batch.id)} disabled={readOnly} icon={<UploadCloudIcon size={17}/>}>Import CSV</Button><Button disabled={readOnly} onClick={()=>{setSelectedIds([]);setAddSearch('');setAddOpen(true)}} icon={<IconPlus size={17}/>}>Add people</Button><Button tone="solid" onClick={()=>onDial(batch.name)} disabled={readOnly||!ready.length} icon={<IconPhone size={17}/>}>Start dialing</Button></>}/>
   <div className="mb-batch-detail-stats"><Surface><span>People</span><strong>{members.length}</strong></Surface><Surface><span>Ready</span><strong>{ready.length}</strong></Surface><Surface><span>Reached</span><strong>{attempted}</strong></Surface><Surface><span>Needs review</span><strong>{members.filter(c=>c.status==='Needs review'||(c.status==='Ready'&&!c.phone.trim())).length}</strong></Surface></div>
   <Surface className="mb-batch-record-panel">
    <div className="mb-batch-record-toolbar"><Segmented value={filter} onChange={setFilter} options={[{value:'All',label:'All'},{value:'Ready',label:'Ready'},{value:'Needs review',label:'Review'},{value:'Do not call',label:'Do not call'}]}/><SearchInput value={search} onChange={setSearch} placeholder="Search people, roles, companies"/></div>
    <div className="mb-batch-table-scroll"><table className="mb-batch-table"><thead><tr><th>Person</th><th>Company</th><th>Phone</th><th>Eligibility</th><th>Last touch</th><th>Attempts</th><th className="mb-batch-action-cell">Actions</th></tr></thead><tbody>
     {visible.map(c=>{const history=activities.filter(a=>a.contactId===c.id&&a.type==='call').sort((a,b)=>b.time.localeCompare(a.time));return <tr key={c.id}>
      <td><button className="mb-batch-contact-link" type="button" onClick={()=>onOpenPerson(c.id)}><Person contact={c} size={33}/><span><strong>{c.name}</strong><small>{c.role}</small></span></button></td>
      <td>{c.company}</td><td>{c.phone||<span className="mb-batch-muted">Not set</span>}</td><td><Pill tone={statusTone(c.status)}>{c.status}</Pill></td>
      <td>{history[0]?displayDate(history[0].time):'—'}</td><td>{history.length}</td>
      <td><div className="mb-batch-inline-actions">{c.status==='Needs review'&&<Button size="sm" disabled={readOnly||saving||!c.phone.trim()} onClick={()=>submit(()=>onReview(c.id),()=>{})}>Mark ready</Button>}<button type="button" className="mb-batch-remove" aria-label={`Remove ${c.name} from batch`} data-mb-tooltip="Remove from batch" disabled={readOnly||saving} onClick={()=>submit(()=>onRemoveMember(batch.id,c.id),()=>{})}><IconX size={17}/></button></div></td>
     </tr>})}
    </tbody></table>{!visible.length&&<div className="mb-batch-table-empty">No contacts match this view.</div>}</div>
    <div className="mb-batch-table-footer"><span>{visible.length} of {members.length} people</span><Button size="sm" disabled={readOnly} onClick={()=>setConfirmDelete(true)} icon={<IconTrash size={15}/>}>Delete batch</Button></div>
   </Surface>
   <p className="mb-batch-disclaimer"><IconLock size={16}/> {hosted?'Mark ready applies to simulation. Do Not Call still applies.':'Mark ready only after verifying numbers and applicable calling restrictions. Do not call records cannot be enabled here.'}</p>
  </>}

  <Modal open={newOpen} onClose={()=>setNewOpen(false)} size="sm" title="New calling batch" icon={<IconFolder size={19}/>} footer={<><Button onClick={()=>setNewOpen(false)}>Cancel</Button><Button tone="solid" disabled={saving||!draftName.trim()} onClick={createNew}>Create batch</Button></>}><Field label="Batch name"><Input value={draftName} maxLength={90} onChange={e=>setDraftName(e.target.value)} placeholder="US agencies · November" onKeyDown={e=>{if(e.key==='Enter')createNew()}}/></Field></Modal>
  <Modal open={importOpen} onClose={()=>{if(!saving){invalidatePreview();setImportOpen(false)}}} title={importTarget?'Import into batch':'Import calling list'} icon={<UploadCloudIcon size={19}/>} size="lg" footer={<><Button disabled={saving} onClick={()=>{invalidatePreview();setImportOpen(false)}}>Cancel</Button><Button tone="solid" disabled={saving||readOnly||(hosted&&!serverPreview?!canPreview:!canImport)} onClick={finishImport}>{hosted&&!serverPreview?'Preview import':`Import ${validCount} contacts`}</Button></>}>
   <div className="mb-batch-import-form">
    {!importTarget&&<Field label="Batch name"><Input value={importName} onChange={e=>{setImportName(e.target.value);invalidatePreview()}} maxLength={90} placeholder="Agency outbound · November"/></Field>}
    <label className="mb-batch-upload" htmlFor="mb-batch-file" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void readFile(e.dataTransfer.files[0])}}>
     <UploadCloudIcon size={28}/><strong>{fileName||'Choose a CSV or TSV file'}</strong><span>Drag a file here, or click to browse</span>
     <input id="mb-batch-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" onChange={e=>{void readFile(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/>
    </label>
    {importError&&<p className="mb-batch-error" role="alert">{importError}</p>}
    {source&&<>
     <section className="mb-batch-mapping-section" aria-label="Match import fields">
      <div className="mb-batch-map-head"><div><h3>Match fields</h3><p>Choose which CSV column fills each CRM field.</p></div><Button size="sm" onClick={()=>{setMapping(suggestCallingImportMapping(source));invalidatePreview()}}>Auto-match</Button></div>
      <div className="mb-batch-map-groups">
       {(['Identity','Contact','Additional'] as const).map(section=><div className="mb-batch-map-group" key={section}>
        <h4>{section}</h4><div className="mb-batch-map-grid">
         {IMPORT_FIELDS.filter(f=>f.section===section).map(field=>{
          const assigned=mapping[field.key];
          const choices=[{value:'',label:'Not mapped'},...source.columns.map(column=>({value:String(column.index),label:column.label+(source.columns.filter(c=>c.label===column.label).length>1?` · ${column.index+1}`:''),description:column.samples.join(' · ').slice(0,100),disabled:column.index!==assigned&&Object.entries(mapping).some(([key,index])=>key!==field.key&&index===column.index)}))];
          return <div className="mb-batch-map-field" key={field.key}>
           <div className="mb-batch-map-label"><span id={`mb-import-${field.key}`} className="mb-batch-map-title">{field.label}{field.required&&<span aria-label="Required"> *</span>}</span>{assigned!==undefined&&<span className="mb-batch-mapped-sample" title={source.columns[assigned]?.samples.join(' · ')}>{source.columns[assigned]?.samples[0]||'No sample'}</span>}</div>
           <div aria-labelledby={`mb-import-${field.key}`}><Select value={assigned===undefined?'':String(assigned)} onChange={value=>changeMapping(field.key,value)} options={choices} placeholder="Not mapped" compact/></div>
          </div>
         })}
        </div></div>)}
       </div>
      <p className="mb-batch-map-help">Required: Company and either Full name or First name. Unmapped file columns are ignored.</p>
      {!!mappingErrors.length&&<div className="mb-batch-mapping-errors" role="alert">{mappingErrors.map(err=><p key={err}>{err}</p>)}</div>}
     </section>
     {preview&&<>
      <div className="mb-batch-import-summary" aria-live="polite"><div><strong>{validCount}</strong><span>{hosted&&serverPreview?'Unique contacts':'Valid rows'}</span></div><div><strong>{preview.issues.length}</strong><span>Rows to skip</span></div><div><strong>{preview.total}</strong><span>Total rows</span></div></div>
      {!!preview.rows.length&&<div className="mb-batch-import-sample"><div className="mb-batch-import-head"><span>Import preview</span><span>First 5 valid rows</span></div>{preview.rows.slice(0,5).map(r=><div key={r.line}><strong>{r.name}</strong><span>{r.company} · {r.phone||'No phone'}{r.email?` · ${r.email}`:''}</span></div>)}</div>}
      {!!preview.issues.length&&<div className="mb-batch-import-issues" role="status"><strong>{preview.issues.length} {preview.issues.length===1?'row needs':'rows need'} attention</strong>{preview.issues.slice(0,8).map(issue=><p key={issue.line}>Row {issue.line}: {issue.reason}</p>)}{preview.issues.length>8&&<span>…and {preview.issues.length-8} more rows</span>}{(!hosted||serverPreview)&&<label className="mb-batch-confirm"><input type="checkbox" checked={acceptSkipped} onChange={e=>setAcceptSkipped(e.target.checked)}/><span>Skip these invalid rows and import only the {validCount} valid contacts.</span></label>}</div>}
      {counts&&<p className="mb-batch-import-breakdown">{counts.newCount} new · {counts.existingCount} matched to existing People records{counts.duplicateCount?` · ${counts.duplicateCount} duplicate rows`:''}</p>}
      <label className="mb-batch-confirm"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/><span>{hosted?"I've reviewed the numbers. Mark new contacts with phone numbers as ready for simulation.":"I've reviewed the numbers and calling eligibility. Mark imported contacts with phone numbers as Ready."}</span></label>
      <p className="mb-batch-import-note">New people default to Needs review. Existing people are linked without overwriting their details or Do not call status.</p>
     </>}
    </>}
    <p className="mb-batch-import-note">Excel: export your sheet as CSV. You can match any column heading to the right CRM field. <a href={import.meta.env.BASE_URL+'assets/calling-batch-template.csv'} download>Download CSV template</a></p>
   </div>
  </Modal>
  <Modal open={addOpen} onClose={()=>setAddOpen(false)} title="Add people from Records" size="sm" icon={<IconUserCircle size={19}/>} footer={<><Button onClick={()=>setAddOpen(false)}>Cancel</Button><Button tone="solid" disabled={saving||!selectedIds.length} onClick={addSelected}>Add {selectedIds.length} people</Button></>}>
   <div className="mb-batch-add-picker"><SearchInput value={addSearch} onChange={setAddSearch} placeholder="Search people or companies"/><div className="mb-batch-add-results">{addMatches.map(c=><label key={c.id}><input type="checkbox" checked={selectedIds.includes(c.id)} onChange={e=>setSelectedIds(s=>e.target.checked?[...s,c.id]:s.filter(x=>x!==c.id))}/><Person contact={c} size={29}/><span>{c.name}<small>{c.company} · {c.status}</small></span></label>)}{!addMatches.length&&<p>No matching people outside this batch.</p>}</div></div>
  </Modal>
  <Modal open={confirmDelete} onClose={()=>setConfirmDelete(false)} title="Delete calling batch" icon={<IconTrash size={19}/>} size="sm" footer={<><Button onClick={()=>setConfirmDelete(false)}>Cancel</Button><Button tone="solid" disabled={saving} onClick={removeBatch}>Delete batch</Button></>}><p className="mb-batch-delete-warning">Delete <strong>{batch?.name}</strong>? The batch will disappear, but CRM people, call history, tasks and opportunities will remain intact.</p></Modal>
 </div>
}
