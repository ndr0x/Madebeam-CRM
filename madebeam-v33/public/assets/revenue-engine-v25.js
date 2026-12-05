/* Madebeam V2.5: operator-led batch compilation, automated routing and transactional opportunity board. */
(() => {
'use strict';
const esc = v => String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const today = () => new Date().toISOString().slice(0,10);
const addDays = n => {let d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const api = async (path,body) => {const res=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const j=await res.json();if(!res.ok)throw new Error(j.error||'Unable to save');return j};
const modal = () => document.querySelector('#mb25-modal');
function close(){modal()?.remove()}
function open(content){close();document.body.insertAdjacentHTML('beforeend',`<div class="mb25-backdrop" id="mb25-modal"><section class="mb25-dialog" role="dialog" aria-modal="true"><div class="mb25-heading"><strong>${content.title}</strong><button class="mb25-x" data-v25="close" aria-label="Close">×</button></div><div class="mb25-content">${content.html}</div><div class="mb25-foot"><span class="mb25-error" id="mb25-error" role="alert"></span><button class="mb25-btn" data-v25="close">Cancel</button><button class="mb25-btn primary" data-v25="${content.action}">${content.submit}</button></div></section></div>`)}
const error = msg => {const el=document.querySelector('#mb25-error');if(el)el.textContent=String(msg||'')};
let selectedBatchIds=null;
function batchBuilder(selection=false){selectedBatchIds=selection&&state.selectedAccounts instanceof Set?[...state.selectedAccounts]:null;open({title:'Build US calling session',submit:'Compile batch',action:'compile',html:`<p class="mb25-copy">Select how many eligible, due contacts to include from each US calling window. Each saved company enters its tier sequence automatically, without individual enrollment.${selectedBatchIds?.length?` Selected companies only: ${selectedBatchIds.length}.`:''}</p><div class="mb25-quota"><label>Eastern <small>ET</small><input type="number" min="0" max="120" value="25" data-v25-zone="ET"></label><label>Central <small>CT</small><input type="number" min="0" max="120" value="25" data-v25-zone="CT"></label><label>Mountain <small>MT</small><input type="number" min="0" max="120" value="0" data-v25-zone="MT"></label><label>Pacific <small>PT</small><input type="number" min="0" max="120" value="25" data-v25-zone="PT"></label></div><label class="mb25-label">Calling date<input type="date" id="mb25-call-date" value="${today()}"></label><div class="mb25-hint">70 to 120 contacts is the planning range; the batch may be smaller when eligible contacts are unavailable. No calls are placed until you initiate them. Confirm local calling hours before dialing.</div>`})}
async function compile(){const zones=Object.fromEntries([...document.querySelectorAll('[data-v25-zone]')].map(i=>[i.dataset.v25Zone,Number(i.value)]));const amount=Object.values(zones).reduce((a,b)=>a+b,0);if(amount<1||amount>120)throw Error('Choose between 1 and 120 contacts in total');await window.MadebeamStore.flush('core');const rev=window.MadebeamStore.revisions();const board=await api('/api/cadences');const out=await api('/api/sessions/compile',{zones,asOf:document.getElementById('mb25-call-date').value,max:120,accountIds:selectedBatchIds,coreRevision:rev.core,cadenceRevision:board.revision});
 close();try{sessionStorage.setItem('madebeam-call-batch',out.batchId)}catch{}
 const missing=Object.entries(out.shortages).filter(([,x])=>x>0).map(([z,x])=>`${z}: ${x}`).join(', ');
 alert(`${out.total} saved contacts included. ${missing?'Unfilled quotas: '+missing+'. ':''}The dialer will open with your batch. Call starts only after you press Call.`);
 location.reload()}
const previousDialer=renderDialer;
renderDialer=function(){return previousDialer()};
const previousAccounts=renderAccounts;
renderAccounts=function(){return previousAccounts()};
document.addEventListener('change',e=>{if(e.target.id==='formOppType'){const amount=document.getElementById('formOppAmount');if(amount&&[1200,5000].includes(Number(amount.value)))amount.value=e.target.value==='Retainer'?5000:1200;}},true);
const PIPELINE=['Qualified','Discovery call','Preview','Pilot','Retainer','Won','Lost'];
const priorPipeline=renderPipeline;
// Restore the original pre-V2.5 Opportunities Kanban markup and Board/Table view.
// The old renderer is retained in index.html. We only attach the identifiers
// needed for the V2.5 transaction-backed stage-change handler.
renderPipeline=function(){
 const html=priorPipeline();
 if(state.opportunityDetail || state.oppView!=='Board')return html;
 return html
  .replace(/class="kanban-col" data-stage="([^"]+)"/g,(_match,stage)=>`class="kanban-col" data-stage="${stage}" data-v25-drop="${stage}"`)
  .replace(/class="deal-card" draggable="true" data-drag-id="([^"]+)"/g,(_match,id)=>`class="deal-card" draggable="true" data-drag-id="${id}" data-v25-drag="${id}"`);
};
let dragging=null;
function stageEditor(id,stage){const opp=state.opportunities.find(o=>o.id===id);if(!opp)return;const chosen=PIPELINE.includes(stage)?stage:(PIPELINE.includes(opp.stage)?opp.stage:'Qualified');
 open({title:'Move opportunity',submit:'Save stage',action:'move-stage',html:`<div class="mb25-account">${esc(opp.title)} <small>${esc(opp.type||'Pilot')} · ${esc(opp.stage)}</small></div><input type="hidden" id="mb25-opp" value="${esc(id)}"><label class="mb25-label">Stage<select id="mb25-stage">${PIPELINE.map(x=>`<option ${x===chosen?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label class="mb25-label">Next action<input id="mb25-next" value="${esc(opp.next||'')}" placeholder="Agree pilot brief, schedule stakeholder review..."></label><label class="mb25-label">Next-action date<input id="mb25-next-date" type="date" value="${esc(opp.nextDate||addDays(1))}"></label><label class="mb25-label">Payment reference (Pilot Won)<input id="mb34-opp-payment"></label><label class="mb25-label">Signed agreement reference (Retainer Won)<input id="mb34-opp-agreement"></label><label class="mb25-label">MRR start date<input type="date" id="mb34-opp-mrr"></label><details><summary class="mb25-label">Expected cash (when buyer confirmed)</summary><label class="mb25-label">Expected cash date (if buyer confirmed)<input type="date" id="mb34-opp-cash-date"></label><label class="mb25-label">Expected cash amount<input type="number" id="mb34-opp-cash-amount" min="0"></label><label class="mb25-label">Buyer evidence for expected cash<input id="mb34-opp-forecast"></label></details><label class="mb25-label">Buyer evidence or reason<textarea id="mb25-reason" placeholder="What changed? For Won, confirm signed agreement or payment. For Lost, record the reason."></textarea></label>`});if(typeof enhanceDropdowns==='function')enhanceDropdowns();if(typeof enhanceDateInputs==='function')enhanceDateInputs();updateStageFields();}
function updateStageFields(){const select=document.getElementById?.('mb25-stage');if(!select)return;const o=state.opportunities.find(o=>o.id===document.getElementById('mb25-opp').value),closed=['Won','Lost'].includes(select.value);for(const [id,show]of [['mb25-next',!closed],['mb25-next-date',!closed],['mb34-opp-payment',select.value==='Won'&&o?.type==='Pilot'],['mb34-opp-agreement',select.value==='Won'&&o?.type==='Retainer'],['mb34-opp-mrr',select.value==='Won'&&o?.type==='Retainer']]){const el=document.getElementById(id);if(el)el.closest('label').style.display=show?'':'none';}}
document.addEventListener('change',e=>{if(e.target.id==='mb25-stage')updateStageFields();},true);
async function moveStage(){const id=document.getElementById('mb25-opp').value;const stage=document.getElementById('mb25-stage').value;const reason=document.getElementById('mb25-reason').value.trim();const next=document.getElementById('mb25-next').value.trim();const nextDate=document.getElementById('mb25-next-date').value;
 await window.MadebeamStore.flush('core');const {revision}=await api('/api/pipeline');await api('/api/pipeline/move',{id,stage,reason,next,nextDate,revision,asOf:today(),paymentEvidence:document.getElementById('mb34-opp-payment').value,agreementEvidence:document.getElementById('mb34-opp-agreement').value,mrrStartDate:document.getElementById('mb34-opp-mrr').value,expectedCashDate:document.getElementById('mb34-opp-cash-date').value,expectedCashAmount:document.getElementById('mb34-opp-cash-amount').value===''?undefined:Number(document.getElementById('mb34-opp-cash-amount').value),forecastEvidence:document.getElementById('mb34-opp-forecast').value});try{sessionStorage.setItem('madebeam-pipeline-return',JSON.stringify({id,detail:!!state.opportunityDetail,view:state.oppView}));}catch{}close();location.reload()}
// Window-capture handlers in the retained record UI run before document listeners.
// Bridge their entry points too; checklist clicks must never mutate stage optimistically.
mb23StagePopup=function(opportunity,stage){stageEditor(opportunity.id,stage);};
mb23SetStage=function(id,stage){mb23ClosePortal();stageEditor(id,stage);};
try{const target=JSON.parse(sessionStorage.getItem('madebeam-pipeline-return')||'null');if(target&&state.opportunities.some(o=>o.id===target.id)){sessionStorage.removeItem('madebeam-pipeline-return');state.page='pipeline';state.opportunityId=target.id;state.opportunityDetail=target.detail;state.oppView=target.view==='Table'?'Table':'Board';render();}}catch{}
document.addEventListener('dragstart',e=>{const card=e.target.closest('[data-v25-drag]');if(card){dragging=card.dataset.v25Drag;card.classList.add('dragging');try{e.dataTransfer.setData('text/plain',dragging);e.dataTransfer.effectAllowed='move'}catch{}}},true);
document.addEventListener('dragend',()=>{document.querySelectorAll('.dragging,.mb25-over').forEach(x=>x.classList.remove('dragging','mb25-over'));dragging=null},true);
document.addEventListener('dragover',e=>{const col=e.target.closest('[data-v25-drop]');if(!col)return;e.preventDefault();col.classList.add('mb25-over')},true);
document.addEventListener('drop',e=>{const col=e.target.closest('[data-v25-drop]');if(!col||!dragging)return;e.preventDefault();e.stopImmediatePropagation();const id=dragging;dragging=null;document.querySelectorAll('.mb25-over').forEach(x=>x.classList.remove('mb25-over'));stageEditor(id,col.dataset.v25Drop)},true);
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 if(b.dataset.action==='opp-stage-set'){
  e.preventDefault();e.stopImmediatePropagation();stageEditor(b.dataset.id,b.dataset.value);return;
 }
 if(['save-opportunity','save-opp-enhanced'].includes(b.dataset.action)){
  const requested=document.getElementById('formOppStage')?.value;
  if(['Won','Lost'].includes(requested)||(state.modal?.id&&state.opportunities.find(o=>o.id===state.modal.id)?.stage!==requested)){
   e.preventDefault();e.stopImmediatePropagation();
   const id=state.modal?.id;if(id){close();state.modal=null;render();stageEditor(id,requested)}
   else alert('Create the opportunity in an active stage, then close it with a recorded commercial decision.');
  }
 }
},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-v25]');if(!b)return;const name=b.dataset.v25;if(!['open-batch','close','compile','choose-stage','move-stage'].includes(name))return;e.preventDefault();e.stopImmediatePropagation();if(name==='open-batch')window.MadebeamBatchBuilder?.open({fromSelection:b.dataset.selection==='true'});if(name==='close')close();if(name==='choose-stage')stageEditor(b.dataset.id,state.opportunities.find(o=>o.id===b.dataset.id)?.stage);if(name==='compile'||name==='move-stage'){b.disabled=true;b.setAttribute('aria-busy','true');void(name==='compile'?compile():moveStage()).catch(err=>{error(err.message);b.disabled=false;b.removeAttribute('aria-busy')})}},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal())close()},true);
})();
