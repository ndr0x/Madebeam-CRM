/* Madebeam V2.6. Operator-compiled calling lists and compact opportunity records. */
(() => {
 'use strict';
 const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const modal = () => document.getElementById('mb26ListModal');
 let tab='Companies',query='',chosen=new Set(),busy=false,origin='';
 const record = id => tab==='People'?state.contacts.find(x=>x.id===id):state.accounts.find(x=>x.id===id);
 const getAccountFor = item => tab==='People'?state.accounts.find(a=>a.id===item.accountId):item;
 const phone = item => tab==='People'?item.phone:(state.contacts.find(c=>c.id===state.contactOverride?.[item.id])||state.contacts.find(c=>c.accountId===item.id))?.phone;
 const eligible = item => {const a=getAccountFor(item);return a&&!a.suppressed&&!['Do not call','Disqualified'].includes(a.status)&&!(tab==='People'&&item.suppressed)&&!!String(phone(item)||'').trim()&&!state.opportunities.some(o=>o.accountId===a.id&&!['Won','Lost'].includes(o.stage));};
 const available = () => (tab==='People'?state.contacts:state.accounts).filter(eligible);
 const visible = () => available().filter(r=>!query||(`${r.name} ${getAccountFor(r)?.name||''} ${getAccountFor(r)?.location||''}`).toLowerCase().includes(query));
 const close = () => {if(!busy)modal()?.remove()};
 const report = msg => {const e=modal()?.querySelector('#mb26BatchError');if(e){e.hidden=false;e.textContent=msg}};
 const renderList = () => {
   const m=modal();if(!m)return;
   const records=visible();const list=m.querySelector('#mb26ListItems');
   const counter=m.querySelector('#mb26ListCount');if(counter)counter.textContent=`${chosen.size} selected`;
   if(list)list.innerHTML=records.length?records.map(r=>{const a=getAccountFor(r);const selected=chosen.has(r.id);return `<label class="mb26-list-row ${selected?'is-selected':''}"><input type="checkbox" data-mb26-person="${esc(r.id)}" ${selected?'checked':''}><span class="mb26-record-name">${esc(r.name)}<small>${esc(tab==='People'?a?.name||'Unlinked company':`Tier ${a.tier||'B'} · ${a.location||'Location not set'}`)}</small></span><span class="mb26-record-phone">${esc(phone(r)||'No phone')}</span></label>`}).join(''):'<div class="mb26-list-empty">No eligible records match this search. Check for phone numbers, suppression or open opportunities.</div>';
   const all=m.querySelector('#mb26SelectVisible');if(all){all.checked=records.length>0&&records.every(r=>chosen.has(r.id));all.indeterminate=records.some(r=>chosen.has(r.id))&&!all.checked;}
   const button=m.querySelector('[data-mb26="create"]');if(button)button.disabled=!chosen.size||chosen.size>120||busy;
   const limit=m.querySelector('#mb26ListLimit');if(limit)limit.textContent=chosen.size>120?'Maximum 120 records per calling list.':'Contacts with no telephone number or active opportunities are excluded.';
 };
 const open = ({fromSelection=false}={}) => {
   if(state.call?.active||state.call?.ended){notify('Finish and log the current call before changing calling lists.');return;}
   if(modal())return;
   origin=state.page;
   tab=fromSelection?state.contactTab:'Companies';
   query='';chosen=new Set(fromSelection?[...(tab==='People'?state.selectedPeople:state.selectedAccounts)]:[]);
   // A clicked Create batch control in the Records table is meaningful even without a selection.
   document.body.insertAdjacentHTML('beforeend',`<div id="mb26ListModal" class="mb26-list-backdrop" role="presentation"><section class="mb26-list-dialog" role="dialog" aria-modal="true" aria-labelledby="mb26ListTitle">
    <header class="mb26-list-head"><div><h2 id="mb26ListTitle">Create calling list</h2><p>Select the exact records you want to call. The CRM will handle what follows each logged outcome.</p></div><button type="button" class="mb26-list-icon" data-mb26="close" aria-label="Close">×</button></header>
    <div class="mb26-list-content"><label class="mb26-list-label" for="mb26ListName">List name</label><input id="mb26ListName" class="mb26-list-input" maxlength="80" value="Outbound · ${esc(new Date().toISOString().slice(0,10))}" autocomplete="off">
    <div class="mb26-list-controls"><div class="mb26-list-tabs"><button type="button" data-mb26="tab" data-value="Companies" class="${tab==='Companies'?'active':''}">Companies</button><button type="button" data-mb26="tab" data-value="People" class="${tab==='People'?'active':''}">People</button></div><span id="mb26ListCount"></span></div>
    <div class="mb26-list-search"><span aria-hidden="true">⌕</span><input id="mb26ListSearch" placeholder="Search records" aria-label="Find contacts" autocomplete="off"></div>
    <label class="mb26-all"><input type="checkbox" id="mb26SelectVisible"> Select all visible</label><div class="mb26-list-items" id="mb26ListItems"></div>
    <p class="mb26-list-footnote" id="mb26ListLimit"></p><p class="mb26-list-error" id="mb26BatchError" role="alert" hidden></p></div>
    <footer class="mb26-list-actions"><button type="button" data-mb26="close">Cancel</button><button type="button" class="primary" data-mb26="create">Create list and open Call-desk</button></footer></section></div>`);
   renderList();
   // Handle the modal locally. Older CRM document-level listeners must not hijack these controls.
   const handleModalButton=e=>{
     const b=e.target.closest('[data-mb26]');if(!b)return;
     e.preventDefault();e.stopImmediatePropagation();
     if(b.dataset.mb26==='close')return close();
     if(b.dataset.mb26==='tab'){
       tab=b.dataset.value;query='';chosen.clear();modal().querySelector('#mb26ListSearch').value='';
       modal().querySelectorAll('[data-mb26="tab"]').forEach(x=>x.classList.toggle('active',x.dataset.value===tab));renderList();
     }
     if(b.dataset.mb26==='create')void create();
   };
   modal()?.addEventListener('pointerup',handleModalButton,true);
   modal()?.addEventListener('click',handleModalButton,true);
   modal()?.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.closest('[data-mb26]'))handleModalButton(e)},true);
   modal()?.querySelector('#mb26ListSearch')?.focus();
 };
 const create=async()=>{
   if(busy)return;
   const name=modal()?.querySelector('#mb26ListName')?.value.trim();if(!name)return report('Give your calling list a name.');
   if(!chosen.size||chosen.size>120)return report('Select between 1 and 120 records.');
   busy=true;const button=modal()?.querySelector('[data-mb26="create"]');if(button){button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='Saving list…'};
   try {
     await Promise.all(['core','ops','records'].map(x=>window.MadebeamStore.flush(x)));
     if(window.MadebeamStore.hasSaveFailure())throw Error('Fix the database connection before creating a list.');
     const board=await fetch('/api/cadences').then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error||'Cadence unavailable');return b});
     const rev=window.MadebeamStore.revisions();
     const response=await fetch('/api/sessions/manual',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,companyIds:tab==='Companies'?[...chosen]:[],personIds:tab==='People'?[...chosen]:[],asOf:new Date().toISOString().slice(0,10),coreRevision:rev.core,opsRevision:rev.ops,cadenceRevision:board.revision})});
     const data=await response.json();if(!response.ok)throw Error(data.error||'Could not create list');
     try{sessionStorage.setItem('madebeam-call-batch',data.batchId)}catch{}
     // Reload from the database. The existing Call-desk bootstrap activates the batch by ID.
     location.reload();
   }catch(e){busy=false;report(e.message);if(button){button.disabled=false;button.removeAttribute('aria-busy');button.textContent='Create list and open Call-desk'}}
 };
 window.MadebeamBatchBuilder={open,close};
 window.addEventListener('click',e=>{
   const createOld=e.target.closest('[data-action="create-batch"]');
   if(createOld){e.preventDefault();e.stopImmediatePropagation();open({fromSelection:state.page==='accounts'&&((state.contactTab==='People'?state.selectedPeople:state.selectedAccounts)?.size>0)});return}
 },true);
 window.addEventListener('input',e=>{if(e.target?.id==='mb26ListSearch'){query=e.target.value.toLowerCase().trim();renderList()}},true);
 window.addEventListener('change',e=>{
  const id=e.target?.dataset?.mb26Person;if(id){e.target.checked?chosen.add(id):chosen.delete(id);renderList()}
  else if(e.target?.id==='mb26SelectVisible'){for(const item of visible())e.target.checked?chosen.add(item.id):chosen.delete(item.id);renderList()}
 },true);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal()&&!busy){e.stopImmediatePropagation();close()}},true);

 // Only the human-readable screen title changes; the internal company record namespace stays stable.
 const oldRecords=renderAccounts;
 renderAccounts=function(){let html=oldRecords();html=html.replace(/(<div class="mb14-titlebar"><h1>)\s*(?:Companies|People)(<\/h1>)/,'$1Records$2');
  html=html.replace('<div class="mb14-title-actions">','<div class="mb14-title-actions"><button type="button" class="mb26-list-launch" data-action="create-batch">Create calling list</button>');
  if(state.contactTab==='People'&&state.selectedPeople?.size)html=html.replace(/(<div class="mb14-selectbar"[^>]*><strong>.*?<\/strong>)/,'$1<button type="button" class="mb14-subtle-button" data-action="create-batch">Build calling list</button>');
  return html;
 };
 const oldShell=renderShell;
 renderShell=function(){return oldShell().replace(/data-label="Companies" aria-label="Companies"/g,'data-label="Records" aria-label="Records"')};
 // Keep Call-desk immediately usable. With an empty batch, its '+' offers record selection.
 const oldDialer=renderDialer;
 renderDialer=function(){return oldDialer().replace('Import prospects or prepare a new batch from Companies to start a calling session.','Select contacts from Records, or use the plus button above to build a calling list.').replace('> Accounts</button>','> Records</button>')};

 // Refine the opportunity detail hierarchy without changing the stage transition endpoints.
 const oldOpportunity=renderOpportunityRecord;
 renderOpportunityRecord=function(){let html=oldOpportunity();
  html=html.replace('<div class="page opp-detail">','<div class="page opp-detail mb26-opportunity">');
  html=html.replace(/<button class="back-link" data-action="opp-back">[\s\S]*?<\/button>/,()=>`<div class="mb26-opp-crumb"><button type="button" data-action="opp-back">${icon('nav-arrow-left')} Opportunities</button><span>${icon('nav-arrow-right')}</span><span class="mb26-opp-current">${esc(state.opportunities.find(x=>x.id===state.opportunityId)?.title||'Opportunity')}</span></div>`);
  html=html.replace('Select a stage to change it','Select a stage to advance the opportunity');
  return html;
 };
})();
