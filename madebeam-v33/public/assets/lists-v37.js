/* Lists link canonical records. Calling mounts the existing desk workspace once. */
(()=>{
 'use strict';
 const esc=htmlSafe,ui={library:null,detail:null,listId:null,tab:'Companies',mode:'Table',search:'',section:'All lists',folder:null,sort:'updated',grid:true,selected:new Set(),busy:false,error:'',pending:new Map(),queue:Promise.resolve(),builder:null,card:false,minimized:false,position:null,waitingReview:false,returnList:null};
 const listIcon=()=>"<svg class=\"m35-icon ml-list-icon\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M12 11H14.5H17\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12 7H14.5H17\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M8 15V3.6C8 3.26863 8.26863 3 8.6 3H20.4C20.7314 3 21 3.26863 21 3.6V17C21 19.2091 19.2091 21 17 21V21\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M5 15H8H12.4C12.7314 15 13.0031 15.2668 13.0298 15.5971C13.1526 17.1147 13.7812 21 17 21H8H6C4.34315 21 3 19.6569 3 18V17C3 15.8954 3.89543 15 5 15Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";
 const action=(name,text,attrs='',primary=false)=>`<button type="button" class="m35-btn${primary?' primary':''}" data-lists="${name}" ${attrs}>${text}</button>`;
 const formatIcon=(format,large=false)=>{
  const paths={csv:'M8 3h7l5 5v13H4V3h4m7 0v6h5M8 13h8M8 17h8M11 11v8',crm:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',folder:'M3 7V5h7l2 3h9v12H3V7Zm0 3h18',json:'M13.5 6L10 18.5M6.5 8.5L3 12L6.5 15.5M17.5 8.5L21 12L17.5 15.5',md:'M5 3h10l5 5v13H5V3Zm10 0v6h5M8 13v5m0-5 3 3 3-3v5m3-5v5m-2-2 2 2 2-2',session:'M5 4h14v16H5zM8 8h8M8 12h8M8 16h4'};
  return `<span class="ml-format-icon ml-format-${format}${large?' is-large':''}" data-file-format="${format}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[format]||paths.csv}"/></svg></span>`;
 };
 const importFields=[['company_id','Company ID'],['person_id','Person ID'],['company_name','Company name'],['company_domain','Company website / domain'],['company_linkedin_url','Company LinkedIn'],['country','Country code'],['state','State code'],['timezone','Time zone'],['tier','Tier'],['person_name','Person name'],['job_title','Job title'],['work_email','Work email'],['phone','Phone number'],['person_linkedin_url','Person LinkedIn'],['primary_buyer','Primary buyer'],['research_signal','Research signal'],['research_note','Research note']];
 // File parsing is deliberately separate from CRM validation. Unknown columns are retained for mapping.
 function readImportCSV(text){
  if(typeof text!=='string'||!text.trim())throw Error('This CSV is empty. Choose a file with headers and at least one row.');
  text=text.replace(/^\uFEFF/,'');
  let quoted=false,first='';for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;continue;}quoted=!quoted;}if(!quoted&&(c==='\n'||c==='\r'))break;if(!quoted)first+=c;}
  const delimiter=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  const rows=[];let row=[],field='',inQuote=false,closed=false;
  const finish=()=>{row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field='';closed=false;if(rows.length>5001)throw Error('This file has more than 5,000 rows. Split it into smaller CSVs.');};
  for(let i=0;i<text.length;i++){const c=text[i];if(inQuote){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{inQuote=false;closed=true;}}else field+=c;continue;}if(c==='"'&&!field.trim()&&!closed){field='';inQuote=true;continue;}if(c===delimiter){row.push(field);field='';closed=false;continue;}if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;finish();continue;}if(closed&&c.trim())throw Error('A quoted value has unexpected text after it. Check the CSV quoting and try again.');if(!closed)field+=c;}
  if(inQuote)throw Error('A quoted value is missing its closing quote. Check the CSV and try again.');finish();
  if(rows.length<2)throw Error('Add at least one data row beneath your CSV headers.');
  const headers=rows.shift(),width=Math.max(headers.length,...rows.map(r=>r.length));
  while(headers.length<width)headers.push('');
  return {headers:headers.map((h,i)=>h.trim()||'Column '+(i+1)),rows:rows.map(r=>Array.from({length:width},(_,i)=>r[i]||'')),delimiter};
 }
 function suggestedImportMapping(headers){
  const aliases={company_name:['company','companyname','organization','organisation','organizationname','account','accountname','business','businessname'],company_domain:['website','companywebsite','domain','companydomain','companyurl','websiteurl','url'],person_name:['name','fullname','personname','contactname','contact','leadname'],work_email:['email','emailaddress','workemail','businessemail','contactemail'],job_title:['title','jobtitle','position','role'],phone:['phone','phonenumber','telephone','mobile','directphone','contactphone'],country:['country','countrycode'],state:['state','statecode','region'],timezone:['timezone','tz'],company_linkedin_url:['companylinkedin','companylinkedinurl','organizationlinkedinurl'],person_linkedin_url:['linkedin','linkedinurl','personlinkedinurl','contactlinkedin'],primary_buyer:['primarybuyer','primarycontact'],research_note:['notes','note','researchnote','description'],research_signal:['signal','researchsignal'],company_id:['companyid','accountid'],person_id:['personid','contactid'],tier:['tier']};
  const used=new Set();return headers.map(header=>{const key=header.toLowerCase().replace(/[^a-z0-9]/g,''),match=Object.keys(aliases).find(field=>aliases[field].includes(key));if(!match||used.has(match))return '';used.add(match);return match;});
 }
 function mappedImportCSV(file,mapping){
  const selected=mapping.map((field,index)=>({field,index})).filter(x=>x.field);
  if(!selected.length)throw Error('Match at least one column to a CRM field.');
  if(new Set(selected.map(x=>x.field)).size!==selected.length)throw Error('Each CRM field can be matched once. Skip or change the duplicate match.');
  if(selected.some(x=>!importFields.some(([key])=>key===x.field)))throw Error('Choose a CRM field from the list.');
  if(!selected.some(x=>['company_id','company_domain'].includes(x.field)))throw Error('Match a company website / domain or Company ID so we can link each row to the right company.');
  const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
  return [selected.map(x=>x.field),...file.rows.map(row=>selected.map(x=>row[x.index]))].map(row=>row.map(quote).join(',')).join('\r\n');
 }
 const selectedPair=()=>{const a=selectedQueueAccount();return {a,p:a&&contactFor(a)};};
 const listCall=()=>ui.card&&ui.listId&&state.batches.some(b=>b.id===state.batchId&&b.sourceListId===ui.listId);
 const touchChoices=[['1h','1 hour'],['1','1 day'],['3','3 days'],['15','15 days'],['30','30 days'],['45','45 days'],['custom','Custom']];
 let touchDraft=null,savingOutcome=false;
 function nextTouchField(outcome){
  if(!listCall()||!outcome||['Callback','Do not call'].includes(outcome))return '';
  const attempt=window.MadebeamTelephony.attempt();
  if(!touchDraft||touchDraft.attempt!==attempt)touchDraft={attempt,choice:'',custom:'',instant:''};
  const {choice,custom}=touchDraft;
  return `<label class="mb40-outcome">Set next touch time<select class="m35-input" id="mlNextTouch"><option value="">No reminder</option>${touchChoices.map(([value,label])=>`<option value="${value}" ${choice===value?'selected':''}>${label}</option>`).join('')}</select></label><label id="mlNextTouchCustomField" class="mb40-outcome" ${choice==='custom'?'':'hidden'}>Date and time (your local time)<input class="m35-input" type="datetime-local" id="mlNextTouchCustom" value="${esc(custom)}"></label>`;
 }
 function nextTouchInstant(outcome,attempt){
  if(!touchDraft||touchDraft.attempt!==attempt||!touchDraft.choice||['Callback','Do not call'].includes(outcome))return '';
  if(touchDraft.instant)return touchDraft.instant;
  const {choice,custom}=touchDraft,when=new Date();
  if(choice==='1h')when.setTime(when.getTime()+3600000);
  else if(choice==='custom')when.setTime(new Date(custom).getTime());
  else when.setDate(when.getDate()+Number(choice));
  if(!(when.getTime()>Date.now()))throw Error('Choose a future date and time for the next touch.');
  return touchDraft.instant=when.toISOString();
 }
 document.addEventListener('change',e=>{
  if(e.target.id!=='mlNextTouch'||!touchDraft)return;
  touchDraft.choice=e.target.value;
  touchDraft.instant='';
  document.getElementById('mlNextTouchCustomField').hidden=e.target.value!=='custom';
 });
 document.addEventListener('input',e=>{
  if(e.target.id!=='mlNextTouchCustom'||!touchDraft)return;
  touchDraft.custom=e.target.value;
  touchDraft.instant='';
 });
 const activeListContext=()=>!!ui.detail&&(state.page==='lists'||state.page==='dialer'&&ui.card);
 const scoped=()=>!!ui.builder||activeListContext();
 try{ui.pending=new Map(JSON.parse(sessionStorage.getItem('madebeam-list-operations')||'[]'));}catch{} const persistPending=()=>sessionStorage.setItem('madebeam-list-operations',JSON.stringify([...ui.pending]));
 const helper=()=>import('/assets/interaction-system-v35.js');
 const manager=()=>window.MadebeamUI35?.manager;
 const savePosition=()=>{try{localStorage.setItem('madebeam-list-card',JSON.stringify({position:ui.position,minimized:ui.minimized}));}catch{}};
 try{const p=JSON.parse(localStorage.getItem('madebeam-list-card')||'null');if(p){ui.position=p.position;ui.minimized=!!p.minimized;}}catch{}
 const remember=()=>{if(ui.card&&ui.listId)sessionStorage.setItem('madebeam-list-session',JSON.stringify({listId:ui.listId,batchId:state.batchId,waitingReview:ui.waitingReview,reviewAccountId:ui.reviewAccountId,reviewContactId:ui.reviewContactId}));else sessionStorage.removeItem('madebeam-list-session');};
 async function api(path,body,options={}){const r=await fetch(path,{...options,cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const out=await r.json();if(!r.ok){const e=Error(out.error||'Unable to save');e.status=r.status;throw e;}return out;}
 async function syncStores(){await Promise.all(['core','ops','records'].map(n=>window.MadebeamStore.flush(n)));const snapshots={};for(const n of ['core','ops','records'])snapshots[n]=await api('/api/workspace/'+n);window.MadebeamStore.acceptRemote(snapshots);for(const k of ['accounts','contacts','activations','opportunities','tasks','batches','callEvents','contactOverride','retryIds','notes','activity'])state[k]=snapshots.core.data[k]||state[k];return snapshots;}
 async function load(){ui.library=await api('/api/lists');if(ui.listId){const d=await api('/api/lists/'+encodeURIComponent(ui.listId));ui.detail=d.list;ui.library.revision=d.revision;}ui.error='';}
 function mutation(path,body){const signature=JSON.stringify({path,body});let eventId=ui.pending.get(signature);if(!eventId){eventId=crypto.randomUUID();ui.pending.set(signature,eventId);persistPending();}const job=async()=>{ui.busy=true;ui.error='';try{await window.MadebeamStore.flush('core');const latest=await api('/api/lists');const out=await api(path,{...body,revision:body.revision??latest.revision,eventId});await load();ui.pending.delete(signature);persistPending();return out;}catch(e){ui.error=e.message;throw e;}finally{ui.busy=false;}};const next=ui.queue.catch(()=>{}).then(job);ui.queue=next;return next;}
 async function modal(title,html,trigger){const node=document.createElement('div');node.className='ml-dialog';node.innerHTML=`<header><h2>${esc(title)}</h2><button class="m35-btn ghost icon" aria-label="Close" data-list-close>${icon('xmark')}</button></header><div class="ml-dialog-body">${html}</div><div class="ml-dialog-error" role="alert"></div>`;const handle=manager().open({kind:'dialog',label:title,content:node,trigger,beforeClose:()=>!ui.busy});handle.element.classList.add('ml-dialog-shell');node.querySelector('[data-list-close]').onclick=()=>handle.close('cancel');return {node,body:node.querySelector('.ml-dialog-body'),handle,error:e=>node.querySelector('.ml-dialog-error').textContent=e.message||e};}
 function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function templateLinks(){return `<a class="m35-btn" href="/api/lists/template.csv" download>${formatIcon('csv')}CSV template</a><a class="m35-btn" href="/api/lists/preparation-guide.md" download>${formatIcon('md')}Preparation guide</a>`;}
 function library(){
  if(!ui.library)return '<div class="ml-loading" role="status">'+(ui.error?esc(ui.error)+action('reload','Try again'):'<span class="m35-spinner"></span>Loading your lists…')+'</div>';
  const active=ui.library.items.filter(l=>!l.archived),query=ui.search.trim().toLowerCase(),inFolders=ui.section==='Folders'&&!ui.folder;
  const lists=ui.library.items.filter(l=>(ui.section==='Archived'?l.archived:!l.archived)&&(!ui.folder||l.folderId===ui.folder)&&(ui.section!=='Favorites'||l.favorite)&&l.name.toLowerCase().includes(query));
  lists.sort((a,b)=>ui.sort==='name'?a.name.localeCompare(b.name):b.updatedAt.localeCompare(a.updatedAt));
  const cards=lists.map(l=>{const format=l.hasImportReport?'csv':'crm',label=format==='csv'?'CSV import':'CRM list';return '<article class="ml-library-card" data-format="'+format+'"><header><span class="ml-card-identity">'+formatIcon(format)+'<strong title="'+esc(l.name)+'">'+esc(l.name)+'</strong></span>'+action('favorite',icon(l.favorite?'star-filled':'star'),'data-id="'+esc(l.id)+'" aria-pressed="'+!!l.favorite+'" aria-label="'+(l.favorite?'Unfavorite':'Favorite')+' '+esc(l.name)+'"')+action('menu',icon('more-horiz'),'data-id="'+esc(l.id)+'" aria-label="Actions for '+esc(l.name)+'"')+'</header><button class="ml-card-open" data-lists="open" data-id="'+esc(l.id)+'" aria-label="Open '+esc(l.name)+'"><span class="ml-library-symbol">'+formatIcon(format,true)+'</span><span class="ml-card-info"><span class="ml-card-type">'+label+(l.archived?' · Archived':'')+'</span><span>'+l.companyCount+' companies · '+l.personCount+' people</span><small>Updated '+esc(l.updatedAt.slice(0,10))+'</small></span></button></article>';}).join('');
  const folders=ui.library.folders.filter(f=>f.name.toLowerCase().includes(query)).map(f=>{const count=active.filter(l=>l.folderId===f.id).length;return '<button class="ml-folder-card" data-lists="folder-open" data-id="'+esc(f.id)+'"><span class="ml-folder-heading">'+formatIcon('folder')+'<strong>'+esc(f.name)+'</strong></span><span class="ml-library-symbol">'+formatIcon('folder',true)+'</span><span class="ml-folder-caption">'+count+' '+(count===1?'list':'lists')+'</span></button>';}).join('');
  const filtered=!!query||ui.section==='Favorites'||ui.section==='Archived'||!!ui.folder;
  const empty='<div class="ml-library-empty">'+formatIcon(inFolders?'folder':'csv',true)+'<h2>'+(query?'No matches found':inFolders?'A place for every list':ui.section==='Favorites'?'Keep your go-to lists close':ui.section==='Archived'?'No archived lists':ui.folder?'This folder is ready for a list':'Your next list starts here')+'</h2><p>'+(query?'Try another name or clear your search.':inFolders?'Group lists by campaign, market, or the way you work.':ui.section==='Favorites'?'Star a list to find it here whenever you need it.':ui.section==='Archived'?'Archived lists stay here until you restore them.':ui.folder?'Move an existing list here using its actions menu.':'Bring a CSV with your own columns. Match the fields, review the records, and make it yours.')+'</p>'+(query?action('clear-search','Clear search'):inFolders?action('new-folder',icon('plus')+' New folder','',true):!filtered?'<div class="ml-empty-actions">'+action('import-csv',formatIcon('csv')+' Import a CSV','',true)+action('from-crm',formatIcon('crm')+' From CRM records')+'</div>':'')+'</div>';
  const tabs=[['All lists',active.length],['Favorites',active.filter(l=>l.favorite).length],['Folders',ui.library.folders.length],['Archived',ui.library.items.length-active.length]];
  return '<div class="ml-library"><header class="ml-library-head"><div class="ml-library-title"><h1>Lists</h1><p>Your records, organized for what’s next.</p></div><div class="ml-library-controls">'+action('library-sort',icon('sort'),'aria-label="Sort library" title="'+(ui.sort==='updated'?'Recently updated; switch to name':'Name; switch to recently updated')+'"')+'<div class="ml-layout-switch" role="group" aria-label="Library layout">'+action('grid-view',icon('view-columns-3'),'aria-label="Grid view" aria-pressed="'+ui.grid+'"')+action('row-view',icon('list'),'aria-label="List view" aria-pressed="'+!ui.grid+'"')+'</div><label class="ml-search">'+icon('search')+'<input aria-label="Search lists" placeholder="Search library" data-library-search value="'+esc(ui.search)+'"></label>'+action('new',icon('plus')+' New '+icon('nav-arrow-down'),'aria-label="New list or folder"',true)+'</div></header><nav class="ml-library-tabs" role="tablist" aria-label="List library">'+tabs.map(([label,count])=>'<button class="m35-tab" role="tab" aria-selected="'+(ui.section===label)+'" data-lists="section" data-value="'+label+'">'+label+'<span class="ml-tab-count">'+count+'</span></button>').join('')+'</nav>'+(ui.folder?'<div class="ml-folder-path">'+action('folder-clear',icon('nav-arrow-left')+' Folders')+'<span>/</span>'+formatIcon('folder')+'<strong>'+esc(ui.library.folders.find(f=>f.id===ui.folder)?.name||'Folder')+'</strong></div>':'')+'<div class="ml-library-grid '+(ui.grid?'':'ml-library-rows')+'">'+((inFolders?folders:cards)||empty)+'</div><details class="ml-previous"><summary><span class="ml-previous-symbol">'+icon('phone')+'</span><span><strong>Previous calling lists</strong><small>Bring a saved session into your library</small></span><span class="ml-previous-count">'+ui.library.previousBatches.length+'</span>'+icon('nav-arrow-down')+'</summary><div class="ml-previous-items">'+(ui.library.previousBatches.map(b=>'<div class="ml-previous-row">'+formatIcon('session')+'<div><strong>'+esc(b.name)+'</strong><small>'+b.total+' saved entries'+(b.needsReview?' · Identities need review':'')+'</small></div>'+action('previous',b.savedAsList?'Saved to library':'Save to library','data-id="'+esc(b.id)+'" '+(!b.total||b.savedAsList?'disabled':''))+'</div>').join('')||'<p>No previous sessions yet.</p>')+'</div></details></div>';
 }
 const originalItems=crmItems;crmItems=function(){const rows=originalItems();if(!activeListContext()||ui.builder)return rows;const ids=new Set(ui.detail.members.map(m=>state.contactTab==='People'?m.contactId:m.accountId).filter(Boolean));return rows.filter(r=>ids.has(r.id));};
 const recordsRows=()=>crmItems();
 function grid(rows,builder=false){const savedA=state.selectedAccounts,savedP=state.selectedPeople;state.selectedAccounts=ui.selected;state.selectedPeople=ui.selected;let out;try{out=crmGrid(rows);}finally{state.selectedAccounts=savedA;state.selectedPeople=savedP;}
  const t=document.createElement('template');t.innerHTML=out;t.content.querySelectorAll('tr[data-crm=select]').forEach(row=>{row.removeAttribute('data-crm');row.dataset.lists='record';if(builder)row.removeAttribute('data-lists');const id=row.dataset.id;if(!builder){const td=document.createElement('td');td.className='ml-row-actions';td.innerHTML=action('row-call',icon('phone'),`data-id="${esc(id)}" aria-label="Call record"`)+(ui.tab==='Companies'?action('primary',esc(state.contacts.find(p=>p.id===ui.detail.companies.find(c=>c.accountId===id)?.contactId)?.name||'Set primary buyer')+' '+icon('nav-arrow-down'),`data-id="${esc(id)}" aria-label="Choose list primary buyer"`):'');row.append(td);}});
  const header=t.content.querySelector('thead tr');if(header&&!builder)header.insertAdjacentHTML('beforeend','<th>Calling</th>');t.content.querySelectorAll('.crm-record-check').forEach(c=>{c.classList.remove('crm-record-check');c.dataset.listCheck=c.dataset.id;});const all=t.content.querySelector('#crmCheckAll');if(all){all.id='mlCheckAll';all.dataset.listAll='';}return t.innerHTML;
 }
 const stagesForList=()=>[...new Set([...(ui.tab==='People'?mb13PersonStages:mb13CompanyStages),...recordsRows().map(statusOf)])];
 const statusOf=r=>ui.tab==='People'?crmStatus(crmCompanyFor(r),r):crmStatus(r,null);
 function kanban(rows){const stages=stagesForList();return `<div class="ml-board">${stages.map(stage=>`<section class="ml-column" data-list-stage="${esc(stage)}"><header>${mb13StageTag(stage)}<span>${rows.filter(r=>statusOf(r)===stage).length}</span></header>${rows.filter(r=>statusOf(r)===stage).map(r=>`<article class="ml-board-card" draggable="true" data-list-drag-record="${esc(r.id)}"><button class="ml-record-link" data-lists="record" data-id="${esc(r.id)}">${esc(r.name)}</button><p>${esc(ui.tab==='People'?crmCompanyFor(r)?.name||'No company':r.domain||'')}</p><div>${action('move-status','Move '+icon('nav-arrow-down'),`data-id="${esc(r.id)}"`)}${action('row-call',icon('phone'),`data-id="${esc(r.id)}" aria-label="Call record"`)}</div></article>`).join('')}</section>`).join('')}</div>`;}
 function listPage(){if(!ui.detail)return '<div class="ml-loading"><span class="m35-spinner"></span>Loading list…</div>';window.MadebeamToolbarV20.enterScope(ui.detail.id+':'+ui.tab,ui.tab,ui.detail.views[ui.tab]);const rows=recordsRows(),missing=ui.detail.members.filter(m=>!state.accounts.some(a=>a.id===m.accountId)||m.contactId&&!state.contacts.some(p=>p.id===m.contactId)).length;
  const tools=`<div class="ml-call-tools">${action('connection',icon('clock')+' Connection')}<button type="button" class="m35-btn" data-mb36="session-settings">${icon('settings')} Session settings</button>${action('session',icon('phone')+' '+(ui.selected.size?'Call selected ('+ui.selected.size+')':'Start session'),ui.detail.archived?'disabled':'',true)}${ui.card?action('pause',state.batches.find(b=>b.id===state.batchId)?.status==='paused'?'Resume':'Pause',state.call.active||state.call.ended?'disabled':''):''}${action('calling-options',icon('more-horiz'),'aria-label="Calling options"')}</div>`;
  const toolbar=crmToolbar(rows).replace('<div class="mb20-anchor mb20-anchor-right">',tools+'<div class="mb20-anchor mb20-anchor-right">');
  return `<div class="mb14-database ml-open-list"><header class="ml-list-head"><div><button class="ml-breadcrumb" data-lists="library">Lists</button><span> / ${esc(ui.library?.folders.find(f=>f.id===ui.detail.folderId)?.name||'All lists')}</span><h1>${esc(ui.detail.name)} ${ui.detail.archived?'<small>Archived</small>':''}</h1><p>${ui.detail.companyCount} companies · ${ui.detail.personCount} people · ${ui.detail.ready} ready now${missing?' · '+missing+' unavailable members':''}</p></div><div>${action('add','Add records '+icon('plus'),ui.detail.archived?'disabled':'')}${action('menu',icon('more-horiz'),`data-id="${esc(ui.detail.id)}" aria-label="List actions"`)}</div></header><div class="mb14-toolbar"><div class="mb14-viewtabs">${['Companies','People'].map(t=>action('tab',t,`data-value="${t}" aria-pressed="${ui.tab===t}"`)).join('')}</div>${toolbar}</div><div class="ml-list-viewbar"><div>${['Table','Kanban'].map(t=>action('view',icon(t==='Table'?'table-2-columns':'view-columns-3')+' '+t,`data-value="${t}" aria-pressed="${ui.mode===t}"`)).join('')}</div><span>${rows.length} shown${ui.selected.size?' · '+ui.selected.size+' selected':''}</span>${ui.selected.size?action('remove-members','Remove from list'):''}</div>${ui.error?'<div class="ml-error" role="alert">'+esc(ui.error)+action('reload','Refresh')+'</div>':''}${ui.mode==='Table'?'<div class="crm-table-split mb13-records-table">'+grid(rows)+'</div>':kanban(rows)}${missing?`<details class="ml-unavailable"><summary>Unavailable members (${missing})</summary>${ui.detail.members.filter(m=>!state.accounts.some(a=>a.id===m.accountId)||m.contactId&&!state.contacts.some(p=>p.id===m.contactId)).map(m=>`<div>Record no longer available · ${esc(m.contactId||m.accountId)} ${action('remove-one','Remove membership',`data-id="${esc(m.id)}"`)}</div>`).join('')}</details>`:''}</div>`;
 }
 async function openList(id){ui.listId=id;ui.detail=null;ui.selected.clear();state.page='lists';render();await syncStores();await load();ui.tab='Companies';ui.mode=ui.detail.views.Companies?.mode||'Table';render();}
 async function openLibrary(){if(ui.card&&(state.call.active||state.call.ended))return notify('Finish and save the current call first.');ui.card=false;remember();ui.listId=null;ui.detail=null;window.MadebeamToolbarV20.leaveScope();state.page='lists';await load();render();}
 async function newFromCRM(trigger,add=false){
  const d=await modal(add?'Add CRM records':'Create list from CRM',`<label class="ml-field">List name<input id="mlListName" class="m35-input" maxlength="100" value="${esc(add?ui.detail.name:'')}" ${add?'disabled':''}></label><div class="ml-builder-tabs">${['Companies','People'].map(t=>action('builder-tab',t,`data-value="${t}"`)).join('')}</div><div id="mlBuilderToolbar"></div><div id="mlBuilderGrid"></div><footer class="ml-builder-footer"><span id="mlBuilderCount"></span>${action('builder-all','Use all filtered records')}${action('builder-save',add?'Add records':'Create list','',true)}</footer>`,trigger);
  d.node.querySelector('#mlBuilderGrid').classList.add('mb14-database');ui.builder={...d,add,tab:'Companies',selected:new Set(),all:false};ui.selected=new Set();window.MadebeamToolbarV20.enterScope('list-builder',ui.builder.tab,{});ui.builder.handle.onClose=()=>{ui.builder=null;ui.selected.clear();window.MadebeamToolbarV20.leaveScope();render();};drawBuilder();
 }
 function drawBuilder(){if(!ui.builder)return;window.MadebeamToolbarV20.enterScope('list-builder:'+ui.builder.tab,ui.builder.tab,{});const rows=crmItems();ui.builder.rows=rows;ui.builder.node.querySelector('#mlBuilderToolbar').innerHTML=crmToolbar(rows);ui.builder.node.querySelector('#mlBuilderGrid').innerHTML=grid(rows,true);ui.builder.node.querySelector('#mlBuilderCount').textContent=ui.builder.all?rows.length+' filtered records':ui.selected.size+' selected';}
 async function importDialog(trigger,add=false){
  const d=await modal('Upload files','<nav class="ml-import-steps" aria-label="Import progress"></nav><div class="ml-import-intro">Select a CSV to import accounts and contacts</div><div class="csv-dropzone ml-csv-dropzone" tabindex="0" role="button" aria-label="Choose a CSV file"><input type="file" accept=".csv,text/csv" id="mlCSVFile"><span class="csv-drop-cloud">'+csvCloudUploadIcon()+'</span><strong>Choose a file or drag &amp; drop it here.</strong><span class="csv-drop-description">CSV format, up to 5 MB and 5,000 rows.</span><button type="button" class="m35-btn primary" data-import-browse>Browse File</button></div><section class="ml-url-source"><div class="csv-divider"><span>OR</span></div><label class="csv-url-label" for="mlCSVUrl">Import from URL Link</label><form class="csv-url-control"><input id="mlCSVUrl" type="url" required placeholder="Paste CSV file URL"><button aria-label="Load CSV from URL">→</button></form></section><div class="ml-upload-selection" role="status"></div><label class="ml-field ml-import-name" hidden>List name<input id="mlImportName" maxlength="100" class="m35-input" value="'+esc(add?ui.detail.name:'')+'" '+(add?'disabled':'')+'></label><div id="mlImportPreview"></div><footer class="ml-upload-kit"><a class="m35-btn" href="/api/lists/template.csv" download>Download sample CSV</a><button type="button" class="m35-btn primary" data-import-start disabled>Import records →</button></footer>',trigger);
  d.node.classList.add('ml-import');
  let csv='',choices={},preview=null,page=0,filename='',generation=0,controller=null,file=null,mapping=[],step='upload',reading=0,disposed=false;
  const area=d.body.querySelector('#mlImportPreview'),drop=d.body.querySelector('.ml-csv-dropzone'),selection=d.body.querySelector('.ml-upload-selection');
  function steps(){d.body.querySelector('.ml-import-steps').innerHTML=['upload','mapping','review'].map((key,i)=>'<span '+(step===key?'aria-current="step"':'')+'><b>'+(i+1)+'</b>'+['Upload','Match fields','Review & import'][i]+'</span>').join('');}
  function showFile(name,size){selection.innerHTML='<span class="ml-selected-file">'+formatIcon('csv')+'<span><strong>'+esc(name)+'</strong><small>'+file.rows.length.toLocaleString()+' rows · '+file.headers.length+' columns · '+Math.max(1,Math.ceil(size/1024))+' KB</small></span><span class="ml-file-ready">Ready to match</span></span><button type="button" class="m35-btn ghost" data-import-replace>Change file</button>';}
  function drawMapping(){
   step='mapping';preview=null;steps();d.error('');
   const matched=mapping.filter(Boolean).length,identity=mapping.some(field=>['company_id','company_domain'].includes(field));
   area.innerHTML='<div class="ml-mapping-heading"><div><h3>Match your columns</h3><p>Choose where each column belongs. Skip anything you don’t need.</p></div><span class="ml-mapping-count" role="status">'+matched+' matched · '+(mapping.length-matched)+' skipped</span></div><div class="ml-mapping-table"><table><thead><tr><th>Your CSV column</th><th>Sample values</th><th>CRM field</th></tr></thead><tbody>'+file.headers.map((header,i)=>'<tr><td><span class="ml-source-column">'+formatIcon('csv')+'<strong>'+esc(header)+'</strong></span></td><td><span class="ml-column-samples">'+(file.rows.filter(row=>row[i].trim()).slice(0,2).map(row=>'<span title="'+esc(row[i])+'">'+esc(row[i])+'</span>').join('')||'<span>Empty column</span>')+'</span></td><td><button type="button" class="m35-btn ml-field-match '+(mapping[i]?'is-matched':'')+'" data-import-map="'+i+'" aria-label="Match '+esc(header)+'"><span>'+esc(importFields.find(([key])=>key===mapping[i])?.[1]||'Skip column')+'</span>'+icon('nav-arrow-down')+'</button></td></tr>').join('')+'</tbody></table></div><div class="ml-mapping-note">'+icon('info-circle')+'<span>'+(identity?'Matched fields are ready for review. Existing CRM values are kept.':'Match a company website / domain or Company ID to link rows to the right company.')+'</span></div><footer class="ml-import-footer"><button type="button" class="m35-btn" data-import-replace>Change file</button><span>'+file.rows.length.toLocaleString()+' rows in your file</span><button type="button" class="m35-btn primary" data-import-inspect '+(!identity?'disabled':'')+'>Review records '+icon('nav-arrow-right')+'</button></footer>';
  }
  async function inspect(){
   if(!file)return;try{csv=mappedImportCSV(file,mapping);}catch(error){d.error(error);return;}
   const current=++generation;controller?.abort();controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);d.error('');
   area.innerHTML='<div class="ml-import-progress" role="status"><span class="m35-spinner"></span>Reviewing your matched records…</div>';
   try{const result=await api('/api/lists/import-preview',{csv,name:d.body.querySelector('#mlImportName').value.trim()||filename||'Imported list',listId:add?ui.listId:null,choices},{signal:controller.signal});if(current!==generation||disposed)return;preview=result;step='review';steps();draw();selection.querySelector('.ml-file-ready').textContent='File accepted';}
   catch(error){if(current!==generation||disposed)return;preview=null;area.innerHTML='<div class="ml-import-recovery"><p>Your file and field matches are still here.</p><button type="button" class="m35-btn" data-import-back>Back to field matching</button><button type="button" class="m35-btn primary" data-import-retry>Try review again</button></div>';d.error(error.name==='AbortError'?'The review took too long. Your file is ready to retry.':error);}
   finally{clearTimeout(timeout);}
  }
  async function chooseFile(upload){
   if(!upload)return;const current=++reading;generation++;controller?.abort();d.error('');
   try{if(upload.size>5*1024*1024)throw Error('Choose a CSV up to 5 MB. Split larger files before uploading.');if(!/\.csv$/i.test(upload.name))throw Error('Choose a .csv file. Save spreadsheets as CSV before importing.');const text=await upload.text();if(current!==reading||disposed)return;const parsed=readImportCSV(text);file=parsed;filename=upload.name.replace(/\.csv$/i,'').slice(0,100)||'Imported list';if(!add)d.body.querySelector('#mlImportName').value=filename;d.body.querySelector('.ml-import-name').hidden=false;choices={};page=0;mapping=suggestedImportMapping(file.headers);showFile(upload.name,upload.size);if(step==='upload'){d.body.querySelector('.ml-import-name').hidden=true;d.body.querySelector('[data-import-start]').disabled=false;}else drawMapping();}
   catch(error){if(current===reading&&!disposed){if(file)drawMapping();d.error(error);}}
  }
  function draw(){
   const rows=preview.rows.slice(page*100,page*100+100),resolved=preview.counts.Matched+preview.counts.New,excluded=preview.rows.length-resolved;
   area.innerHTML='<div class="ml-mapping-heading"><div><h3>Review before importing</h3><p>'+resolved+' rows ready'+(excluded?' · '+excluded+' need review or will be skipped':'')+'. Your CRM changes only when you import.</p></div><button type="button" class="m35-btn" data-import-back>Match fields</button></div><div class="ml-preview-counts">'+Object.entries(preview.counts).map(([k,v])=>'<span data-result="'+esc(k)+'">'+esc(k)+' <strong>'+v+'</strong></span>').join('')+'</div><div class="ml-preview-table"><table class="crm-table"><thead><tr><th>Row</th><th>Company / person</th><th>Result</th><th>Review</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r.row+'</td><td>'+esc(r.data.company_name||r.data.company_domain||r.companyId)+'<small>'+esc(r.data.person_name||'Company only')+'</small></td><td><span class="ml-result" data-result="'+esc(r.group)+'">'+esc(r.group)+'</span><small>'+esc(r.reasons.join('; '))+'</small>'+(r.differences.length?'<small>Existing values kept: '+esc(r.differences.map(d=>d.field).join(', '))+'</small>':'')+'</td><td>'+(r.group==='Needs review'?'<button type="button" class="m35-btn" data-import-person="'+r.row+'">Match person / create</button><button type="button" class="m35-btn" data-import-company="'+r.row+'">Match company</button>':'')+(!['Invalid','Duplicate','Skipped'].includes(r.group)?'<button type="button" class="m35-btn" data-import-skip="'+r.row+'">Exclude</button>':'')+'</td></tr>').join('')+'</tbody></table></div><footer class="ml-import-footer"><span>'+(preview.rows.length?page*100+1:0)+'–'+Math.min(page*100+100,preview.rows.length)+' of '+preview.rows.length+'</span><button type="button" class="m35-btn" aria-label="Previous review page" data-import-page="-1" '+(page===0?'disabled':'')+'>Previous</button><button type="button" class="m35-btn" aria-label="Next review page" data-import-page="1" '+((page+1)*100>=preview.rows.length?'disabled':'')+'>Next</button><button type="button" class="m35-btn" data-import-report>'+formatIcon('json')+'Review report</button><button type="button" class="m35-btn primary" data-import-commit '+(!resolved?'disabled':'')+'>Import '+resolved+' resolved rows</button></footer>';
  }
  const input=d.body.querySelector('#mlCSVFile');input.onchange=e=>{void chooseFile(e.target.files[0]);input.value='';};drop.onclick=e=>{if(e.target!==input)input.click();};drop.onkeydown=e=>{if(e.target===drop&&['Enter',' '].includes(e.key)){e.preventDefault();input.click();}};drop.ondragover=e=>{e.preventDefault();drop.classList.add('dragging');};drop.ondragleave=()=>drop.classList.remove('dragging');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('dragging');void chooseFile(e.dataTransfer.files[0]);};
  const urlForm=d.body.querySelector('.ml-url-source form');
  urlForm.onsubmit=async event=>{
   event.preventDefault();
   const button=urlForm.querySelector('button');button.disabled=true;
   try{
    const url=new URL(urlForm.querySelector('input').value);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error('Enter a public HTTP or HTTPS CSV link.');
    const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('The CSV link could not be loaded.');
    const reader=response.body.getReader(),chunks=[];
    let size=0;
    for(;;){
     const {value,done}=await reader.read();if(done)break;
     size+=value.length;
     if(size>5*1024*1024){await reader.cancel();throw Error('Choose a CSV up to 5 MB.');}
     chunks.push(value);
    }
    const name=url.pathname.split('/').pop()||'Linked records';
    if(!disposed)await chooseFile(new File(chunks,/\.csv$/i.test(name)?name:name+'.csv'));
   }catch(error){if(!disposed)d.error(error instanceof TypeError?'Use a public CSV link that allows browser requests.':error);}
   finally{button.disabled=false;}
  };
  d.body.querySelector('#mlImportName').onchange=()=>{if(file){generation++;controller?.abort();choices={};page=0;drawMapping();}};
  d.handle.onClose=()=>{disposed=true;generation++;reading++;controller?.abort();};steps();
  d.body.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{
   if(b.hasAttribute('data-import-start')&&file){drop.hidden=true;urlForm.closest('section').hidden=true;d.body.querySelector('.ml-import-intro').hidden=true;d.body.querySelector('.ml-import-name').hidden=false;drawMapping();return;}
   if(b.hasAttribute('data-import-replace')){input.click();return;}
   if(b.hasAttribute('data-import-back')){generation++;controller?.abort();choices={};page=0;drawMapping();return;}
   if(b.hasAttribute('data-import-map')){const index=Number(b.dataset.importMap),{openPicker}=await helper();openPicker(manager(),b,{label:'Match '+file.headers[index],source:async query=>[{id:'',label:'Skip column',description:'Keep this column out of the import'},...importFields.map(([id,label])=>({id,label,description:mapping.includes(id)&&mapping[index]!==id?'Already matched to another column':'' ,disabled:mapping.includes(id)&&mapping[index]!==id}))].filter(item=>item.label.toLowerCase().includes(query.toLowerCase())),onSelect:item=>{mapping[index]=item.id;choices={};page=0;drawMapping();}});return;}
   if(b.hasAttribute('data-import-inspect')||b.hasAttribute('data-import-retry')){await inspect();return;}
   if(b.hasAttribute('data-import-page')){page=Math.max(0,Math.min(Math.ceil(preview.rows.length/100)-1,page+Number(b.dataset.importPage)));draw();return;}
   if(b.hasAttribute('data-import-report')){download('madebeam-import-review.json',JSON.stringify(preview,null,2));return;}
   if(b.dataset.importSkip){choices[b.dataset.importSkip]={skip:true};await inspect();return;}
   if(b.dataset.importCompany||b.dataset.importPerson){const n=Number(b.dataset.importCompany||b.dataset.importPerson),r=preview.rows.find(r=>r.row===n),company=!!b.dataset.importCompany;const {openPicker}=await helper();openPicker(manager(),b,{label:company?'Match company':'Match person',source:async query=>[{id:'new',label:company?'Create missing company':'Create a new person'},...(company?state.accounts:state.contacts.filter(p=>p.accountId===(choices[n]?.companyId||r.companyId))).filter(x=>x.name.toLowerCase().includes(query.toLowerCase())).map(x=>({id:x.id,label:x.name,description:company?x.domain:x.email||x.title||x.role||''}))],onSelect:item=>{choices[n]={...(choices[n]||{}),[company?'companyId':'personId']:item.id};void inspect().catch(d.error);}});return;}
   if(b.hasAttribute('data-import-commit')&&preview){b.disabled=true;const out=await mutation('/api/lists/import-commit',{previewId:preview.previewId,revision:preview.revisions.lists});await syncStores();d.handle.close('saved');await openList(out.listId);notify('Imported resolved rows. Any excluded rows are kept in the import report.');}
  }catch(error){b.disabled=false;d.error(error);if(error.status===409){preview=null;area.innerHTML='<div class="ml-import-recovery"><p>Records changed since this review. Your file and matches are saved here.</p><button type="button" class="m35-btn primary" data-import-retry>Refresh review</button></div>';d.error('Refresh the review to include the latest CRM records.');}}});
 }
 async function simpleInput(title,label,value,submit,trigger){const d=await modal(title,`<label class="ml-field">${esc(label)}<input class="m35-input" id="mlSimpleValue" maxlength="100" value="${esc(value||'')}"></label><button type="button" class="m35-btn primary" data-simple-save>Save</button>`,trigger);d.body.querySelector('[data-simple-save]').onclick=async()=>{try{await submit(d.body.querySelector('input').value);d.handle.close('saved');render();}catch(e){d.error(e);}};}
 async function listMenu(trigger,listId){const list=ui.library.items.find(l=>l.id===listId),{openMenu}=await helper();openMenu(manager(),trigger,{label:'List actions',items:[{id:'rename',label:'Rename'},{id:'favorite',label:list.favorite?'Unfavorite':'Favorite'},{id:'move',label:'Move to folder'},{id:'duplicate',label:'Duplicate'},{id:'report',label:'Download latest import report',disabled:!list.hasImportReport},{id:'archive',label:list.archived?'Restore list':'Archive'}],onSelect:async item=>{try{
  if(item.id==='rename')return simpleInput('Rename list','List name',list.name,name=>mutation('/api/lists/update',{listId,action:'rename',name}),trigger);
  if(item.id==='move'){const {openPicker}=await helper();openPicker(manager(),trigger,{label:'Move to folder',source:async q=>[{id:'',label:'All lists (no folder)'},...ui.library.folders.map(f=>({id:f.id,label:f.name}))].filter(f=>f.label.toLowerCase().includes(q.toLowerCase())),onSelect:async f=>{await mutation('/api/lists/update',{listId,action:'folder',folderId:f.id});render();}});return;}
  if(item.id==='report'){download('madebeam-import-report.json',JSON.stringify((await api('/api/lists/'+encodeURIComponent(listId))).list.importReports.at(-1),null,2));return;}
  const out=await mutation('/api/lists/update',{listId,action:item.id,value:item.id==='favorite'?!list.favorite:!list.archived});if(item.id==='duplicate')await openList(out.listId);else render();
 }catch(e){notify(e.message);}}});}
 async function newMenu(trigger,add=false){const {openMenu}=await helper();openMenu(manager(),trigger,{label:add?'Add records':'New list',items:[{id:'csv',label:'Import CSV',icon:'upload'},{id:'crm',label:'From CRM records',icon:'building'},...(!add?[{id:'folder',label:'New folder',icon:'folder'}]:[])],onSelect:item=>{if(item.id==='csv')void importDialog(trigger,add);if(item.id==='crm')void newFromCRM(trigger,add);if(item.id==='folder')void simpleInput('New folder','Folder name','',name=>mutation('/api/lists/folder',{name}),trigger);}});}
 function selectedRows(){const rows=recordsRows();if(!ui.selected.size)return rows;const included=new Set(ui.detail.members.map(m=>ui.tab==='People'?m.contactId:m.accountId));const all=ui.tab==='People'?state.contacts:state.accounts;return [...rows,...all.filter(r=>!rows.some(x=>x.id===r.id))].filter(r=>included.has(r.id)&&ui.selected.has(r.id));}
 async function startSession(trigger,explicitRow=null){if(state.call.active||state.call.ended)throw Error('Finish and save the current call first.');await ui.queue.catch(()=>{});const snapshots=await syncStores(),cad=await api('/api/cadences'),library=await api('/api/lists');const rows=explicitRow?[explicitRow]:selectedRows();const people=ui.tab==='People',accountIds=[...new Set(rows.map(r=>people?r.accountId:r.id))],personIds=people?rows.map(r=>r.id):[];
  const body={listId:ui.listId,accountIds,personIds,coreRevision:snapshots.core.revision,recordsRevision:snapshots.records.revision,cadenceRevision:cad.revision,revision:library.revision};
  const preview=await api('/api/lists/session',{...body,eventId:crypto.randomUUID(),preview:true});
  async function begin(){const out=await mutation('/api/lists/session',body);await syncStores();state.batchId=out.batchId;state.queueIndex=0;state.dialerPaused=false;ui.card=true;ui.minimized=false;ui.overview=true;ui.waitingReview=false;state.page='dialer';window.MadebeamDesk?.useBatch();remember();render();return out;}
  if(explicitRow&&preview.ready===1&&!preview.deferred.length&&!preview.unavailable.length){await begin();await startCall();return;}
  const d=await modal('Start calling session',`<div class="ml-session-counts"><strong>${preview.ready} ready</strong><span>${preview.deferred.length} deferred</span><span>${preview.unavailable.length} unavailable</span><span>${preview.overflow.length} beyond this 120-person session</span></div><p>The session saves this selection and order. Each call starts when you click Call.</p>${[...preview.deferred,...preview.unavailable].map(r=>`<div class="ml-session-reason"><strong>${esc(getAccount(r.accountId)?.name||'Unavailable company')}</strong><span>${esc(r.reason)}</span></div>`).join('')}<button type="button" class="m35-btn primary" data-start-list-session ${preview.ready?'':'disabled'}>Start session</button>`,trigger);d.body.querySelector('[data-start-list-session]').onclick=async()=>{try{await begin();d.handle.close('started');}catch(e){d.error(e);}};
 }
 function stageTransition(id,stage){const record=ui.tab==='People'?state.contacts.find(p=>p.id===id):getAccount(id);if(!record)return;mb13UpdateStage(ui.tab==='People'?'person':'company',id,stage);}
 const originalStageUpdate=mb13UpdateStage;
 const saveReturn=()=>sessionStorage.setItem('madebeam-list-return',JSON.stringify({listId:ui.listId,tab:ui.tab,mode:ui.mode,card:ui.card}));
 mb13UpdateStage=function(type,id,stage){if(activeListContext()){
  saveReturn();if(type==='company'&&['Disqualified','Do not call','Do not contact'].includes(stage))return originalStageUpdate(type,id,stage);
  if(type==='company'||!['Not contacted','Contacted','Connected'].includes(stage)){const person=type==='person'?state.contacts.find(p=>p.id===id):state.contacts.find(p=>p.id===ui.detail.companies.find(c=>c.accountId===id)?.contactId);if(!person)return notify('Set this company’s list primary buyer before recording a buyer decision.');void window.MadebeamCadenceUI.openBuyer(person.accountId,person.id);return;}
 }return originalStageUpdate(type,id,stage);};
 async function moveMenu(trigger,id){const stages=stagesForList();const {openMenu}=await helper();openMenu(manager(),trigger,{label:'Move CRM status',items:stages.map(s=>({id:s,label:s})),onSelect:item=>stageTransition(id,item.id)});}
 const originalPage=renderPage;renderPage=function(){if(state.page==='lists')return ui.listId?listPage():library();return originalPage();};
 const sourceDesk=renderDialer;
 renderDialer=function(){if(!ui.card||!ui.listId)return sourceDesk();if(!ui.detail)return '<div class="ml-loading">Loading list session…</div>';const t=document.createElement('template');t.innerHTML=sourceDesk();const middle=t.content.querySelector('.mb08-middle');if(!middle)return sourceDesk();const {a,p}=selectedPair(),nav=middle.querySelector('.mb08-tabs');
  if(a&&p&&nav){
   nav.insertAdjacentHTML('afterbegin',`<button class="mb08-tab m35-tab ${ui.overview?'on':''}" role="tab" aria-selected="${!!ui.overview}" data-lists="overview">${icon('table-2-columns')} Overview</button>`);
   const tabIcons={activity:'clock',context:'building',linkedin:'linkedin',notes:'notes'};
   nav.querySelectorAll('[data-desk=workspace]').forEach(button=>{
    const glyph=tabIcons[button.dataset.value];
    if(glyph)button.insertAdjacentHTML('afterbegin',icon(glyph)+' ');
    if(ui.overview){button.classList.remove('on');button.setAttribute('aria-selected','false');}
   });
  }
  if(a&&p&&nav){
   const identity=middle.querySelector('.mb08-mid-head'),feed=middle.querySelector('#mb08Feed');
   if(identity&&feed){
    const split=document.createElement('div');split.className='ml-prospect-layout';
    const details=document.createElement('aside');details.className='ml-prospect-details';details.setAttribute('aria-label','Prospect details');
    const workspace=document.createElement('div');workspace.className='ml-prospect-workspace';
    middle.insertBefore(split,identity);
    identity.querySelector('.mb19-headshot > img')?.remove();
    details.append(identity);
    details.insertAdjacentHTML('beforeend',`<section class="ml-prospect-facts"><h3>Details</h3><dl>${[['Role',p.title||p.role||'—'],['Account',a.name],['Local time',crmTime(a,p)]].map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><div class="ml-prospect-dials"><span>Attempts</span>${crmAttemptCell(a)}</div></section>`);
    workspace.append(nav,feed);
    split.append(details,workspace);
    if(ui.overview){
     const next=state.tasks.filter(task=>!task.done&&task.accountId===a.id&&task.contactId===p.id).sort((x,y)=>String(x.due).localeCompare(String(y.due)))[0];
     const opportunity=state.opportunities.find(o=>o.accountId===a.id&&o.contactId===p.id&&!['Won','Lost'].includes(o.stage));
     feed.innerHTML=`<section class="mb08-brief"><div class="mb08-head-row"><h3>Highlights</h3>${tierTag(a.tier)}</div>${[['Demand signal',a.signal||'Not confirmed'],['Next commitment',next?next.title+' · '+next.due:'Not yet scheduled'],['Opportunity',opportunity?opportunity.title+' · '+opportunity.stage:'No linked opportunity']].map(([label,value])=>`<div class="mb08-brief-row"><span class="mb08-brief-label">${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('')}</section>`;
    }
   }
  }
  const position=ui.position?`left:${Number(ui.position.x)}px;top:${Number(ui.position.y)}px;right:auto`:'';
  return listPage()+`<section class="ml-call-card ${ui.minimized?'is-minimized':''}" style="${position}" aria-label="Calling context card"><header class="ml-call-card-head"><div data-list-card-drag>${icon('drag-hand-gesture')}<strong>${esc(p?.name||'Session complete')}</strong><small>${esc(ui.detail.name)}</small></div><div>${action('dock',icon('nav-arrow-right'),'aria-label="Dock card right"')}${action('reset-card',icon('refresh'),'aria-label="Reset card position"')}${action('minimize',icon(ui.minimized?'plus':'minus'),`aria-label="${ui.minimized?'Expand':'Minimize'} context card"`)}${action('full-desk',icon('arrow-up-right'),'aria-label="Open full Call-desk"')}</div></header>${[...t.content.querySelectorAll('.mbc24-notice')].filter(n=>!middle.contains(n)).map(n=>n.outerHTML).join('')}${middle.outerHTML}</section>`;
 };
 const sourceShell=renderShell;renderShell=function(){let markup=sourceShell();const t=document.createElement('template');t.innerHTML=markup;const existing=t.content.querySelector('.sidebar [data-page=lists]');if(!existing){const records=t.content.querySelector('.sidebar [data-page=accounts]');records?.insertAdjacentHTML('afterend',`<button class="mb26-nav" data-action="nav" data-page="lists" aria-label="Lists" data-label="Lists">${listIcon()}<span class="ml-nav-label">Lists</span></button>`);}if(state.page==='lists'||state.page==='dialer'&&ui.card){t.content.querySelectorAll('.sidebar .mb26-nav.active').forEach(n=>n.classList.remove('active'));t.content.querySelector('.sidebar [data-page=lists]')?.classList.add('active');}if(ui.card)t.content.querySelector('#mb08Dock')?.remove();if(ui.card&&state.page!=='dialer'&&(state.call.active||state.call.ended))t.content.append(Object.assign(document.createElement('div'),{className:'ml-resume-dock',innerHTML:action('resume-card','Return to active list session','',true)}));return t.innerHTML;};
 const originalRender=render;render=function(){if(ui.builder){drawBuilder();return;}if(!activeListContext()&&state.page!=='lists')window.MadebeamToolbarV20.leaveScope();const scroll=document.querySelector('.ml-list-scroll')?.scrollTop||0;originalRender();const card=document.querySelector('.ml-call-card');if(card)containCard(card);const pane=document.querySelector('.ml-list-scroll');if(pane)pane.scrollTop=scroll;};
 function containCard(card){const rect=card.getBoundingClientRect(),x=Math.max(8,Math.min(rect.left,window.innerWidth-Math.min(rect.width,window.innerWidth-16)-8)),y=Math.max(8,Math.min(rect.top,window.innerHeight-Math.min(rect.height,window.innerHeight-16)-8));if(ui.position){card.style.left=x+'px';card.style.top=y+'px';card.style.right='auto';}}
 window.MadebeamLists={saveView(view){if(ui.builder||!ui.detail)return;const listId=ui.detail.id,tab=ui.tab,snapshot={...view,mode:ui.mode};ui.detail.views[tab]=snapshot;clearTimeout(ui.viewTimer);ui.viewTimer=setTimeout(()=>void mutation('/api/lists/update',{listId,action:'view',tab,view:snapshot}).catch(e=>notify(e.message)),250);},afterBuyerDecision({path}={}){if(activeListContext())saveReturn();if(!ui.card||!ui.waitingReview||!['/api/cadences/classify','/api/call-desk/review-deferral'].includes(path))return;ui.waitingReview=false;ui.overview=true;window.MadebeamDesk?.useBatch();remember();},isActive:()=>activeListContext(),newList:()=>{state.page='lists';void openLibrary().then(()=>newMenu(document.querySelector('[data-lists=new]')));}};
 window.MadebeamLists.nextTouchField=nextTouchField;
 window.MadebeamLists.continueButton=(outcome,busy)=>listCall()&&state.dialerMode==='Power'
  ?`<button type="button" class="m35-btn primary" data-lists="submit-continue" ${!outcome||busy?'disabled':''}>Submit &amp; continue</button>`:'';
 const originalLog=logCall;
 logCall=async function({continueQueue=false}={}){
  if(!listCall())return originalLog();
  const attempt=window.MadebeamTelephony.attempt(),outcome=state.disposition,batchId=state.batchId;
  if(savingOutcome||!attempt||!state.call.ended)return;
  savingOutcome=true;
  try{
   continueQueue=continueQueue&&state.dialerMode==='Power';
   await originalLog({nextTouchAt:nextTouchInstant(outcome,attempt),continueQueue});
   if(state.call.ended||state.call.active)return;
   const saved=state.callEvents.find(e=>e.telnyxAttemptId===attempt&&e.disposition===outcome);
   if(!saved)return;
   touchDraft=null;
   if(!listCall()||state.batchId!==batchId||state.page!=='dialer')return;
   ui.waitingReview=!continueQueue&&['Decision-maker','Not interested'].includes(outcome);
   if(ui.waitingReview){
    ui.reviewAccountId=saved.accountId;
    ui.reviewContactId=saved.contactId;
   }else{
    window.MadebeamDesk?.useBatch();
    ui.overview=true;
   }
   const nextContactId=selectedPair().p?.id;
   remember();
   render();
   await load();
   render();
   if(ui.waitingReview&&outcome==='Not interested')await window.MadebeamCadenceUI.openBuyer(saved.accountId,saved.contactId);
   if(continueQueue&&listCall()&&state.page==='dialer'&&state.batchId===batchId&&state.dialerMode==='Power'&&!state.dialerPaused&&nextContactId&&selectedPair().p?.id===nextContactId)await startCall();
  }catch(error){notify(error.message);}
  finally{savingOutcome=false;}
 };
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-lists]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();const op=b.dataset.lists;if(ui.busy&&!['minimize','dock','reset-card','connection'].includes(op))return notify('Wait for the current save to finish.');try{
  if(op==='submit-continue'){await logCall({continueQueue:true});return;}
  if(op==='new'||op==='add'){await newMenu(b,op==='add');return;}
  if(op==='open'){if(state.call.active||state.call.ended)throw Error('Finish and save the active call first.');ui.card=false;remember();await openList(b.dataset.id);return;}
  if(op==='library'){await openLibrary();return;}
  if(op==='reload'){await syncStores();await load();render();return;}
  if(op==='section'){ui.section=b.dataset.value;ui.folder=null;render();return;}
  if(op==='grid'||op==='grid-view'||op==='row-view'){ui.grid=op==='grid'?!ui.grid:op==='grid-view';render();return;}
  if(op==='clear-search'){ui.search='';render();return;}
  if(op==='import-csv'){await importDialog(b);return;}
  if(op==='from-crm'){await newFromCRM(b);return;}
  if(op==='new-folder'){await simpleInput('New folder','Folder name','',name=>mutation('/api/lists/folder',{name}),b);return;}
  if(op==='folder-open'){ui.folder=b.dataset.id;ui.section='Folders';render();return;}if(op==='folder-clear'){ui.folder=null;render();return;}
  if(op==='library-sort'){ui.sort=ui.sort==='name'?'updated':'name';render();return;}
  if(op==='menu'){await listMenu(b,b.dataset.id);return;}
  if(op==='favorite'){const l=ui.library.items.find(l=>l.id===b.dataset.id);await mutation('/api/lists/update',{listId:l.id,action:'favorite',value:!l.favorite});render();return;}
  if(op==='previous'){const out=await mutation('/api/lists/from-batch',{batchId:b.dataset.id});await openList(out.listId);return;}
  if(op==='tab'){window.MadebeamToolbarV20.leaveScope();ui.tab=b.dataset.value;ui.mode=ui.detail.views[ui.tab]?.mode||'Table';ui.selected.clear();render();return;}
  if(op==='view'){ui.mode=b.dataset.value;window.MadebeamLists.saveView(window.MadebeamToolbarV20.currentView());render();return;}
  if(op==='record'){ui.returnList=ui.listId;rwGo(ui.tab==='People'?'person':'company',b.dataset.id);return;}
  if(op==='primary'){const aid=b.dataset.id,people=state.contacts.filter(p=>p.accountId===aid),{openPicker}=await helper();openPicker(manager(),b,{label:'List primary buyer',selected:ui.detail.primaries[aid]||null,source:async q=>people.filter(p=>p.name.toLowerCase().includes(q.toLowerCase())).map(p=>({id:p.id,label:p.name,description:(p.title||p.role||'')+(ui.detail.members.some(m=>m.contactId===p.id)?' · Included':' · Add to this list')})),onSelect:async p=>{try{await mutation('/api/lists/update',{listId:ui.listId,action:'primary',accountId:aid,contactId:p.id,includeContact:true});render();}catch(e){notify(e.message);}}});return;}
  if(op==='remove-members'||op==='remove-one'){const ids=op==='remove-one'?[b.dataset.id]:ui.detail.members.filter(m=>ui.selected.has(ui.tab==='People'?m.contactId:m.accountId)).map(m=>m.id);await mutation('/api/lists/update',{listId:ui.listId,action:'remove',memberIds:ids});ui.selected.clear();render();return;}
  if(op==='connection'){window.MadebeamConnection?.open(b);return;}
  if(op==='session'||op==='row-call'){const row=op==='row-call'?(ui.tab==='People'?state.contacts.find(p=>p.id===b.dataset.id):getAccount(b.dataset.id)):null;await startSession(b,row);return;}
  if(op==='pause'){const rev=window.MadebeamStore.revisions(),batch=state.batches.find(b=>b.id===state.batchId);await api('/api/sessions/update',{batchId:batch.id,action:batch.status==='paused'?'resume':'pause',coreRevision:rev.core,opsRevision:rev.ops});await syncStores();render();return;}
  if(op==='calling-options'){const {openMenu}=await helper();openMenu(manager(),b,{label:'Calling options',items:[{id:'full',label:'Open full Call-desk'},{id:'resume',label:'Resume saved list session'},{id:'readiness',label:'Review calling readiness'}],onSelect:async item=>{if(item.id==='full'){ui.card=false;remember();state.page='dialer';render();}if(item.id==='readiness')void startSession(b);if(item.id==='resume'){const batch=state.batches.find(batch=>batch.sourceListId===ui.listId&&batch.entries?.some(e=>e.status==='waiting'));if(!batch)return notify('No waiting saved session for this list. Start a new session.');state.batchId=batch.id;state.page='dialer';ui.card=true;window.MadebeamDesk?.useBatch();remember();render();}}});return;}
  if(op==='builder-tab'){ui.builder.tab=b.dataset.value;ui.selected.clear();ui.builder.all=false;drawBuilder();return;}
  if(op==='builder-all'){ui.builder.all=true;drawBuilder();return;}
  if(op==='builder-save'){const builder=ui.builder,rows=builder.all?builder.rows:(builder.tab==='People'?state.contacts:state.accounts).filter(r=>ui.selected.has(r.id));if(!rows.length)throw Error('Select records or use all filtered records.');const name=builder.node.querySelector('#mlListName').value,people=builder.tab==='People';let out;if(builder.add)out=await mutation('/api/lists/update',{listId:ui.listId,action:'add',members:rows.map(r=>({accountId:people?r.accountId:r.id,contactId:people?r.id:null}))});else out=await mutation('/api/lists/create',{name,companyIds:people?[]:rows.map(r=>r.id),personIds:people?rows.map(r=>r.id):[],includeKnownBuyers:true});builder.handle.close('saved');await openList(out.listId);return;}
  if(op==='move-status'){await moveMenu(b,b.dataset.id);return;}
  if(op==='overview'){ui.overview=true;render();return;}
  if(op==='minimize'){ui.minimized=!ui.minimized;savePosition();document.querySelector('.ml-call-card')?.classList.toggle('is-minimized',ui.minimized);return;}
  if(op==='dock'||op==='reset-card'){ui.position=null;ui.minimized=false;savePosition();render();return;}
  if(op==='full-desk'){ui.card=false;remember();state.page='dialer';render();return;}
  if(op==='resume-card'){state.page='dialer';render();return;}
 }catch(error){ui.error=error.message;const modalError=document.querySelector('.ml-dialog-error');if(modalError)modalError.textContent=error.message;else notify(error.message);}},true);
 document.addEventListener('change',e=>{const check=e.target.closest('[data-list-check]');if(check){e.stopImmediatePropagation();if(check.checked)ui.selected.add(check.dataset.listCheck);else ui.selected.delete(check.dataset.listCheck);if(ui.builder)ui.builder.all=false;render();}if(e.target.matches('[data-list-all]')){const rows=ui.builder?ui.builder.rows:recordsRows();for(const r of rows)if(e.target.checked)ui.selected.add(r.id);else ui.selected.delete(r.id);render();}},true);
 document.addEventListener('input',e=>{if(e.target.matches('[data-library-search]')){ui.search=e.target.value;const caret=e.target.selectionStart;render();const field=document.querySelector('[data-library-search]');field?.focus();field?.setSelectionRange(caret,caret);}});
 window.addEventListener('click',e=>{const nav=e.target.closest('[data-action=nav][data-page=lists]'),build=e.target.closest('[data-desk=build-list],[data-action=create-batch],[data-v25=open-batch]');if(e.target.closest('[data-action=nav]')&&!nav&&!build)sessionStorage.removeItem('madebeam-list-return');if(nav||build){e.preventDefault();e.stopImmediatePropagation();if(ui.busy)return notify('Wait for the save to finish.');if(state.call.active||state.call.ended)return notify('Finish and save the active call first.');void openLibrary().then(()=>build?newMenu(document.querySelector('[data-lists=new]')):null).catch(err=>notify(err.message));}if(e.target.closest('[data-desk=workspace]'))ui.overview=false;if(ui.returnList&&e.target.closest('[data-rw=close]')){e.preventDefault();e.stopImmediatePropagation();void openList(ui.returnList);}},true);
 document.addEventListener('keydown',e=>{const card=e.target.closest('.ml-library-card');if(card&&e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();void openList(card.dataset.id);}});
 let drag=null;document.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-list-card-drag]');if(!handle||e.button!==0)return;const card=handle.closest('.ml-call-card'),rect=card.getBoundingClientRect();drag={card,dx:e.clientX-rect.left,dy:e.clientY-rect.top};handle.setPointerCapture(e.pointerId);e.preventDefault();});
 document.addEventListener('pointermove',e=>{if(!drag)return;const {card}=drag;ui.position={x:Math.max(8,Math.min(e.clientX-drag.dx,window.innerWidth-card.offsetWidth-8)),y:Math.max(8,Math.min(e.clientY-drag.dy,window.innerHeight-card.offsetHeight-8))};card.style.left=ui.position.x+'px';card.style.top=ui.position.y+'px';card.style.right='auto';});document.addEventListener('pointerup',()=>{if(drag){savePosition();drag=null;}});window.addEventListener('resize',()=>{const card=document.querySelector('.ml-call-card');if(card)containCard(card);});
 document.addEventListener('dragstart',e=>{const card=e.target.closest('[data-list-drag-record]');if(card)e.dataTransfer.setData('text/madebeam-list-record',card.dataset.listDragRecord);});document.addEventListener('dragover',e=>{if(e.target.closest('[data-list-stage]'))e.preventDefault();});document.addEventListener('drop',e=>{const col=e.target.closest('[data-list-stage]');if(!col)return;e.preventDefault();const id=e.dataTransfer.getData('text/madebeam-list-record');if(id)stageTransition(id,col.dataset.listStage);});
 try{const back=JSON.parse(sessionStorage.getItem('madebeam-list-return')||'null');if(back?.listId){ui.listId=back.listId;ui.tab=back.tab||'Companies';ui.mode=back.mode||'Table';ui.card=!!back.card;state.page=ui.card?'dialer':'lists';sessionStorage.removeItem('madebeam-list-return');}}catch{}
 try{const saved=JSON.parse(sessionStorage.getItem('madebeam-list-session')||'null');if(saved&&state.batches.some(b=>b.id===saved.batchId&&b.sourceListId===saved.listId)){ui.card=true;ui.listId=saved.listId;ui.waitingReview=saved.waitingReview;ui.reviewAccountId=saved.reviewAccountId;ui.reviewContactId=saved.reviewContactId;ui.overview=true;state.batchId=saved.batchId;if(state.page==='dialer'){if(ui.waitingReview)window.MadebeamDesk?.inspectBuyer(saved.reviewAccountId,saved.reviewContactId);else window.MadebeamDesk?.useBatch();}}}catch{}
 void load().then(()=>{render();}).catch(e=>{ui.error=e.message;if(state.page==='lists')render();});
})();

window.MadebeamBoot?.ready('lists');
