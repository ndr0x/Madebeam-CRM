import crypto from 'node:crypto';
import {newListStore,templateColumns,preparationGuide,previewImport,commitImport,createList,findList,addMembers,updateList,listDetails,sessionFromList,previousOperation,recordOperation} from '../src/lists.mjs';

export async function listRoutes(ctx){
 const {req,res,p,url,getStore,db,saveStoreWithoutAudit:save,audit,jsonBody,json,reject}=ctx;
 if(!p.startsWith('/api/lists'))return false;
 const send=(status,body)=>{json(res,status,body);return true;};
 const attachment=(name,type,text)=>{res.writeHead(200,{'Content-Type':type,'Content-Disposition':'attachment; filename="'+name+'"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(text);return true;};
 const transaction=(changes,event,ref)=>{db.exec('BEGIN IMMEDIATE');try{for(const [key,data]of Object.entries(changes))save(key,data);audit(event,ref);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}};
 if(req.method==='GET'&&p==='/api/lists/template.csv')return attachment('madebeam-list-template.csv','text/csv; charset=utf-8','\uFEFF'+templateColumns.join(',')+'\r\n');
 if(req.method==='GET'&&p==='/api/lists/preparation-guide.md')return attachment('madebeam-list-preparation.md','text/markdown; charset=utf-8',preparationGuide);
 const current=getStore('lists'),core=getStore('core'),records=getStore('records'),ops=getStore('ops');
 if(req.method==='GET'&&p==='/api/lists')return send(200,{revision:current.revision,folders:current.data.folders,items:current.data.items.map(list=>({...list,members:undefined,importReports:undefined,hasImportReport:!!list.importReports?.length,companyCount:new Set(list.members.map(m=>m.accountId)).size,personCount:list.members.filter(m=>m.contactId).length})),previousBatches:core.data.batches.map(b=>({id:b.id,name:b.name,total:b.entries?.length||0,needsReview:!b.entries||b.entries.some(e=>!core.data.contacts.some(p=>p.id===e.contactId&&p.accountId===e.accountId)),savedAsList:current.data.items.some(l=>l.sourceBatchId===b.id)}))});
 if(req.method==='GET'&&/^\/api\/lists\/[^/]+$/.test(p)){try{return send(200,{list:listDetails(findList(current.data,decodeURIComponent(p.split('/').pop())),core.data,records.data,ops.data),revision:current.revision,coreRevision:core.revision,recordsRevision:records.revision});}catch(e){return send(404,{error:e.message});}}
 if(req.method!=='POST')return send(404,{error:'Not found'});
 try{
  const body=await jsonBody(req,p==='/api/lists/import-preview'?12*1024*1024:1500000);body._route=p;
  if(p==='/api/lists/import-preview'){
   const preview=previewImport(core.data,records.data,body.csv,body.choices||{}),drafts=getStore('listImports').data;
   const job={id:crypto.randomUUID(),csv:body.csv,listId:body.listId||null,name:body.name||'',coreRevision:core.revision,recordsRevision:records.revision,listsRevision:current.revision,choices:body.choices||{},createdAt:Date.now()};
   const next={drafts:[...drafts.drafts.filter(j=>j.createdAt>Date.now()-86400000).slice(-9),job]};save('listImports',next);
   return send(200,{previewId:job.id,...preview,revisions:{lists:current.revision,core:core.revision,records:records.revision}});
  }
  const result=previousOperation(current.data,body);if(result)return send(200,{...result,duplicate:true});
  if(body.revision!==current.revision)return send(409,{error:'Lists changed. Refresh before saving.'});
  const lists=structuredClone(current.data);
  if(p==='/api/lists/import-commit'){
   const imports=getStore('listImports').data,job=imports.drafts.find(j=>j.id===body.previewId);if(!job||job.createdAt<Date.now()-86400000)throw Error('Import preview expired; preview the CSV again');
   if(job.coreRevision!==core.revision||job.recordsRevision!==records.revision||job.listsRevision!==current.revision)return send(409,{error:'Records changed after preview. Preview the CSV again before committing.'});
   const nextCore=structuredClone(core.data),nextRecords=structuredClone(records.data);
   const out=commitImport(lists,nextCore,nextRecords,{preview:job,listId:job.listId,name:job.name,choices:job.choices});recordOperation(lists,body,out);
   transaction({lists,core:nextCore,records:nextRecords,listImports:{drafts:imports.drafts.filter(j=>j.id!==job.id)}},'list_imported',out.listId);return send(200,{ok:true,...out});
  }
  if(body.coreRevision!==undefined&&body.coreRevision!==core.revision)return send(409,{error:'Records changed. Refresh before saving this list.'});
  if(p==='/api/lists/create'){
   const list=createList(lists,core.data,body);const out=recordOperation(lists,body,{listId:list.id});transaction({lists},'list_created',list.id);return send(201,{ok:true,...out});
  }
  if(p==='/api/lists/folder'){
   const name=String(body.name||'').trim();if(!name||name.length>100)throw Error('Enter a folder name of 1–100 characters');let folder=lists.folders.find(f=>f.name.toLowerCase()===name.toLowerCase());if(!folder){folder={id:crypto.randomUUID(),name};lists.folders.push(folder);}recordOperation(lists,body,{folderId:folder.id});transaction({lists},'list_folder',folder.id);return send(201,{ok:true,folderId:folder.id});
  }
  if(p==='/api/lists/update'){
   const list=updateList(lists,core.data,body);recordOperation(lists,body,{listId:list.id});transaction({lists},'list_updated',list.id);return send(200,{ok:true,listId:list.id});
  }
  if(p==='/api/lists/from-batch'){
   const b=core.data.batches.find(b=>b.id===body.batchId);if(!b?.entries)throw Error('This legacy list has no exact person identities. It remains available for review.');
   const list=createList(lists,core.data,{name:body.name||b.name});list.sourceBatchId=b.id;list.members=b.entries.filter(e=>e.status!=='removed').map(e=>({id:crypto.randomUUID(),accountId:e.accountId,contactId:e.contactId,addedAt:new Date().toISOString()}));
   recordOperation(lists,body,{listId:list.id});transaction({lists},'list_from_batch',list.id);return send(201,{ok:true,listId:list.id});
  }
  if(p==='/api/lists/session'){
   const cad=getStore('cadences');if(body.coreRevision!==core.revision||body.cadenceRevision!==cad.revision||body.recordsRevision!==records.revision)return send(409,{error:'Calling records changed. Refresh session readiness.'});
   const nextCore=structuredClone(core.data),nextOps=structuredClone(ops.data),nextCad=structuredClone(cad.data);
   const out=sessionFromList(lists,nextCore,nextOps,nextCad,records.data,body);
   if(body.preview)return send(200,out);
   const pending=db.prepare("SELECT id FROM call_attempts WHERE status IN ('prepared','dialing','ringing','connected') OR (status IN ('ended','failed') AND disposition IS NULL AND client_call_id IS NOT NULL) LIMIT 1").get();if(pending)return send(409,{error:'Finish or reconcile the existing call before starting another session.'});
   recordOperation(lists,body,{...out,ok:true});transaction({lists,core:nextCore,ops:nextOps,cadences:nextCad},'list_session',out.batchId);return send(201,{ok:true,...out});
  }
  return send(404,{error:'Not found'});
 }catch(e){return send(e.status||422,{error:e.message});}
}
