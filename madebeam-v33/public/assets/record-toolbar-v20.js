/* Madebeam V2.0: operational Companies / People toolbar. No new CRM data model. */
(() => {
  'use strict';
  const fresh = () => ({sort:'name',sortDir:1,columns:[],filters:{tier:'all',stage:'all',touch:'all',due:'all',local:'all',eligibility:'all'},quick:'All accounts'});
  const source = (crmExtra.toolbarV20 && typeof crmExtra.toolbarV20==='object') ? crmExtra.toolbarV20 : {};
  const config = {
    selected:{Companies:'All',People:'All',...(source.selected||{})},
    custom:{Companies:{},People:{},...(source.custom||{})},
    drafts:{Companies:null,People:null,...(source.drafts||{})}
  };
  const defaults = {
    Companies:{
      All:{...fresh(),columns:[...crmDefaults.Companies]},
      'Calling priority':{...fresh(),columns:['name','status','tier','local','touches','last','next','due','people'],sort:'tier',filters:{...fresh().filters,eligibility:'callable'}},
      'Follow-ups':{...fresh(),columns:['name','status','tier','last','next','due','people'],sort:'due',filters:{...fresh().filters,due:'due'}},
      'Account research':{...fresh(),columns:['name','tier','signal','location','website','people','status'],sort:'name'}
    },
    People:{
      All:{...fresh(),columns:[...crmDefaults.People]},
      'Calling priority':{...fresh(),columns:['name','company','title','phone','local','touches','status','next'],sort:'name',filters:{...fresh().filters,eligibility:'callable'}},
      'Follow-ups':{...fresh(),columns:['name','company','status','last','next','due','email'],sort:'due',filters:{...fresh().filters,due:'due'}},
      'Buyer research':{...fresh(),columns:['name','company','title','linkedin','email','status','touches'],sort:'name'}
    }
  };
  // Honor column choices saved by the previous CRM when no V2.0 view exists.
  if(!source.selected && crmExtra.columnPrefs){
    for(const t of ['Companies','People']){
      const previous=crmExtra.columnPrefs[t];
      if(Array.isArray(previous)&&previous.includes('name')){
        config.drafts[t]={...fresh(),columns:previous};
        config.selected[t]='Custom';
      }
    }
  }
  let panel = null;
  let addingView = false;
  let editorName = '';
  const tab = () => state.contactTab === 'People' ? 'People' : 'Companies';
  const esc = value => htmlSafe(String(value ?? ''));
  const attr = value => esc(value).replace(/"/g,'&quot;');
  const clone = x => JSON.parse(JSON.stringify(x));
  const getNames = t => [...Object.keys(defaults[t]),...Object.keys(config.custom[t]||{})];
  const preset = (t,id) => (config.custom[t]||{})[id] || defaults[t][id];
  const knownCols = t => new Set(crmColumns[t].map(([id])=>id));
  const canonical = (t,s) => {
    const cols=knownCols(t), all=Array.isArray(s?.columns)?s.columns:crmDefaults[t];
    const filtered=['name',...all.filter(v=>v!=='name'&&cols.has(v))];
    if(cols.has('dials')&&!s?.dialColumnConfigured&&!filtered.includes('dials')){
      const touches=filtered.indexOf('touches');
      filtered.splice(touches<0?1:touches+1,0,'dials');
    }
    return {
      sort: cols.has(s?.sort)?s.sort:'name', sortDir:s?.sortDir===-1?-1:1,
      columns:[...new Set(filtered)],
      ...(cols.has('dials')?{dialColumnConfigured:true}:{}),
      filters:{...fresh().filters,...(s?.filters||{})}, quick:'All accounts'
    };
  };
  const current = () => ({sort:crmUI.sort,sortDir:crmUI.sortDir,columns:[...crmUI.columns[tab()]],...(knownCols(tab()).has('dials')?{dialColumnConfigured:true}:{}),filters:{...crmUI.filters,eligibility:window.mb20Eligibility||'all'},quick:state.accountFilter});
  let recordScope=null;
  const persist = () => {if(recordScope){window.MadebeamLists?.saveView(current());return;}crmExtra.toolbarV20=config;crmStore()};
  const apply = (t,id,write=true) => {
    const saved=id==='Custom'?config.drafts[t]:preset(t,id);
    const s=canonical(t,saved||defaults[t].All);
    crmUI.columns[t]=[...s.columns];crmUI.sort=s.sort;crmUI.sortDir=s.sortDir;
    crmUI.filters={...s.filters}; window.mb20Eligibility=s.filters.eligibility||'all';
    state.accountFilter='All accounts';crmUI.view=id;config.selected[t]=id;
    if(write)persist();
  };
  const dirty = () => {
    config.selected[tab()]='Custom';crmUI.view='Custom';
    config.drafts[tab()]=clone(current());persist();
  };
  apply(tab(),getNames(tab()).includes(config.selected[tab()])||config.selected[tab()]==='Custom'?config.selected[tab()]:'All',false);

  const contactCallable = c => {
    const a=crmCompanyFor(c), p=String(c.phone||'').replace(/\D/g,'');
    return Boolean(a&&!a.suppressed&&!/do not call|disqualified/i.test(a.status||'')&&p.length>=10&&p.length<=15);
  };
  const accountCallable = a => Boolean(!a.suppressed&&!/do not call|disqualified/i.test(a.status||'')&&state.contacts.some(c=>c.accountId===a.id&&contactCallable(c)));
  const searchable = (x,people) => {
    if(people){const a=crmCompanyFor(x),ex=crmPersonExtra(x);return [x.name,x.title,x.email,x.phone,ex.linkedin,ex.location,a?.name,a?.domain,a?.location];}
    const ex=crmCompanyExtra(x);const linked=crmLinked(x);
    return [x.name,x.domain,x.category,x.signal,x.location,x.tier,x.status,ex.linkedin,...linked.flatMap(c=>[c.name,c.email,c.title,c.phone])];
  };
  const sortableTime = (a,c) => {
    const ex=a?crmCompanyExtra(a):{},px=c?crmPersonExtra(c):{};
    const zone=px.timezone||ex.timezone||crmZones(px.location||a?.location);
    if(!zone)return null;
    try {const parts=Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());return Number(parts.find(p=>p.type==='hour')?.value)*60+Number(parts.find(p=>p.type==='minute')?.value)}catch{return null}
  };
  crmItems=function(){
    const people=tab()==='People';const q=String(state.search||'').trim().toLocaleLowerCase();const f=crmUI.filters;
    const selected=people?state.contacts:state.accounts;
    const rows=selected.filter(x=>{
      const a=people?crmCompanyFor(x):x,c=people?x:null;
      if(q&&!searchable(x,people).some(v=>String(v??'').toLocaleLowerCase().includes(q)))return false;
      if(f.tier!=='all'&&a?.tier!==f.tier)return false;
      if(f.stage!=='all'&&String(crmStatus(a,c)).toLowerCase()!==String(f.stage).toLowerCase())return false;
      const eligibility=f.eligibility||'all';const callable=people?contactCallable(x):accountCallable(x);
      if(eligibility==='callable'&&!callable)return false;
      if(eligibility==='uncallable'&&callable)return false;
      const touched=crmTouches(a,c)>0;
      if(f.touch==='untouched'&&touched)return false;
      if(f.touch==='touched'&&!touched)return false;
      const when=crmNext(a,c).date;
      if(f.due==='due'&&(!when||when>toToday()))return false;
      if(f.due==='scheduled'&&!when)return false;
      if(f.due==='none'&&when)return false;
      const minute=sortableTime(a,c);
      if(f.local==='business'&&(minute===null||minute<540||minute>=1020))return false;
      if(f.local==='afterhours'&&(minute===null||(minute>=540&&minute<1020)))return false;
      return true;
    });
    const value=(x,key)=>{
      const a=people?crmCompanyFor(x):x,c=people?x:null;
      switch(key){
        case 'name':return x.name;
        case 'company':return a?.name;
        case 'status':return crmStatus(a,c);
        case 'tier':return a?.tier;
        case 'signal':return a?.signal;
        case 'location':return a?.location||crmPersonExtra(x).location;
        case 'local':return sortableTime(a,c);
        case 'touches':return crmTouches(a,c);
        case 'dials':return window.MadebeamAttempts?.count(a?.id)??0;
        case 'last':return crmLast(a,c);
        case 'next':return crmNext(a,c).title;
        case 'due':return crmNext(a,c).date;
        case 'people':return a?crmLinked(a).length:0;
        case 'website':return a?.domain;
        case 'title':return c?.title;
        case 'email':return c?.email;
        case 'phone':return c?.phone;
        default:return x[key];
      }
    };
    rows.sort((a,b)=>{
      const va=value(a,crmUI.sort),vb=value(b,crmUI.sort);
      const emptyA=va==null||va==='',emptyB=vb==null||vb==='';
      if(emptyA||emptyB)return emptyA===emptyB?String(a.name||'').localeCompare(String(b.name||'')):emptyA?1:-1;
      const cmp=typeof va==='number'&&typeof vb==='number'?va-vb:String(va).localeCompare(String(vb),undefined,{numeric:true,sensitivity:'base'});
      return cmp*crmUI.sortDir||String(a.name||'').localeCompare(String(b.name||''));
    });
    return rows;
  };

  const svg = name => icon(name);
  const pill=(id,title,ico,active=false,extra='')=>`<button type="button" class="mb20-trigger ${active?'active':''}" data-mb20="panel" data-panel="${id}" aria-haspopup="dialog" aria-expanded="${panel===id}">${svg(ico)} ${title}${extra}</button>`;
  const option=(value,label,selected)=>`<option value="${attr(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`;
  const selector=(name,label,options,val)=>`<label class="mb20-field"><span>${label}</span><select class="mb20-select" data-mb20-filter="${name}">${options.map(([v,l])=>option(v,l,val)).join('')}</select></label>`;
  const popover= content => `<div class="mb20-popover" role="dialog">${content}</div>`;
  const popSort=()=>{
    const t=tab();const cols=crmColumns[t];const sort=crmUI.sort;
    return popover(`<div class="mb20-pop-head"><strong>Sort records</strong><button type="button" data-mb20="reset-sort" title="Reset sorting">Reset</button></div><div class="mb20-pop-body"><div class="mb20-small-heading">Sort by</div><div class="mb20-choices">${cols.map(([id,label])=>`<button type="button" class="mb20-choice ${sort===id?'active':''}" data-mb20="sort-field" data-value="${id}">${esc(label)} ${sort===id?svg('check'):''}</button>`).join('')}</div><div class="mb20-split"><button class="${crmUI.sortDir===1?'active':''}" data-mb20="sort-direction" data-dir="1">${svg('sort-up')} Ascending</button><button class="${crmUI.sortDir===-1?'active':''}" data-mb20="sort-direction" data-dir="-1">${svg('sort-down')} Descending</button></div></div>`);
  };
  const popFilters=()=>{
    const f=crmUI.filters,t=tab(),isPeople=t==='People';
    const unique=[...new Set((isPeople?state.contacts:state.accounts).map(x=>isPeople?crmStatus(crmCompanyFor(x),x):crmStatus(x,null)).filter(Boolean))].sort();
    const controls=[
      selector('stage',isPeople?'Contact stage':'Buyer stage',[['all','All stages'],...unique.map(v=>[v,v])],f.stage),
      selector('tier','Account tier',[['all','All tiers'],['A','Tier A'],['B','Tier B'],['C','Tier C']],f.tier),
      selector('eligibility','Calling eligibility',[['all','Any eligibility'],['callable','Callable'],['uncallable','Not callable']],f.eligibility),
      selector('touch','Conversation history',[['all','Any history'],['untouched','Not touched'],['touched','At least one touch']],f.touch),
      selector('due','Next action',[['all','Any due date'],['due','Due today or overdue'],['scheduled','Scheduled'],['none','Not scheduled']],f.due),
      selector('local','Local calling hours',[['all','Any local time'],['business','9 AM–5 PM'],['afterhours','Outside 9 AM–5 PM']],f.local)
    ];
    return popover(`<div class="mb20-pop-head"><strong>Filter ${isPeople?'people':'companies'}</strong><button type="button" data-mb20="clear-filters">Clear all</button></div><div class="mb20-filters">${controls.join('')}</div><div class="mb20-pop-foot"><span>Filters combine together</span><button type="button" class="mb20-dark" data-mb20="close">Done</button></div>`);
  };
  const popFields=()=>{
    const t=tab(), selected=crmUI.columns[t];const all=crmColumns[t];
    return popover(`<div class="mb20-pop-head"><strong>Visible fields <small>${selected.length} shown</small></strong><button type="button" data-mb20="reset-fields">Reset</button></div><div class="mb20-field-list">${selected.map((id,i)=>{const label=all.find(x=>x[0]===id)?.[1]||id;return `<div class="mb20-column"><label><input type="checkbox" data-mb20-field="${id}" checked ${id==='name'?'disabled':''}><span>${esc(label)}</span></label><div><button type="button" title="Move up" aria-label="Move ${esc(label)} up" data-mb20="move-field" data-id="${id}" data-dir="-1" ${i===1||i===0?'disabled':''}>${svg('nav-arrow-up')}</button><button type="button" title="Move down" aria-label="Move ${esc(label)} down" data-mb20="move-field" data-id="${id}" data-dir="1" ${i===0||i===selected.length-1?'disabled':''}>${svg('nav-arrow-down')}</button></div></div>`}).join('')}<div class="mb20-small-heading">Hidden fields</div>${all.filter(([id])=>!selected.includes(id)).map(([id,label])=>`<div class="mb20-column"><label><input type="checkbox" data-mb20-field="${id}"><span>${esc(label)}</span></label></div>`).join('')||'<p class="mb20-hint">All fields are visible</p>'}</div><div class="mb20-pop-foot"><span>Use arrows to reorder columns</span><button type="button" class="mb20-dark" data-mb20="close">Done</button></div>`);
  };
  const popViews=()=>{
    const t=tab(),active=config.selected[t],user=config.custom[t]||{};
    return popover(`<div class="mb20-pop-head"><strong>Database views</strong><button type="button" data-mb20="reset-view">Reset</button></div><div class="mb20-view-list">${getNames(t).map(id=>`<div class="mb20-view-row"><button type="button" data-mb20="use-view" data-id="${attr(id)}" class="mb20-view-opt ${active===id?'active':''}">${svg(id==='All'?'view-grid':id==='Calling priority'?'phone':id==='Follow-ups'?'calendar':'list')} ${esc(id==='All'?'Default view':id)} ${active===id?svg('check'):''}</button>${user[id]?`<button type="button" class="mb20-view-delete" title="Delete ${attr(id)}" data-mb20="delete-view" data-id="${attr(id)}">${svg('trash')}</button>`:''}</div>`).join('')}${active==='Custom'?`<span class="mb20-hint">Current unsaved changes</span>`:''}</div><div class="mb20-view-create">${addingView?`<label class="mb20-small-heading" for="mb20ViewName">New view name</label><input id="mb20ViewName" class="mb20-input" maxlength="45" placeholder="e.g. High-priority outreach" value="${attr(editorName)}"><div class="mb20-actions"><button data-mb20="cancel-new-view">Cancel</button><button class="mb20-dark" data-mb20="save-view">Save view</button></div>`:`<button type="button" data-mb20="new-view">${svg('plus')} Save current as view</button>`}</div>`);
  };
  const count = () => Object.values(crmUI.filters).filter(v=>v&&v!=='all').length;
  crmToolbar = function(rows){
    const currentView = config.selected[tab()];
    return `<div class="crm-filterbar mb20-toolbar"><div class="crm-filter-main mb20-toolbar-layout"><div class="mb20-left"><div class="mb20-anchor">${pill('sort','Sort','sort',panel==='sort',crmUI.sort!=='name'||crmUI.sortDir!==1?`<span class="mb20-dot"></span>`:'')}${panel==='sort'?popSort():''}</div><div class="mb20-anchor">${pill('filters','Filters','filter-list',panel==='filters'||count()>0, count()?`<span class="mb20-count">${count()}</span>`:'')}${panel==='filters'?popFilters():''}</div>${count()?`<button type="button" class="mb20-clear" data-mb20="clear-filters">Clear</button>`:''}<span class="mb20-result-count">${rows.length} records</span></div><div class="mb20-right"><div class="crm-search mb20-search" role="search">${svg('search')}<input type="search" id="accountSearch" aria-label="Search companies or people" placeholder="Search companies or people" value="${attr(state.search)}" autocomplete="off" spellcheck="false">${state.search?`<button type="button" class="mb21-search-clear" data-mb20="clear-search" aria-label="Clear search" title="Clear search">${svg('xmark')}</button>`:''}</div><div class="mb20-anchor mb20-anchor-right">${pill('fields','Fields','view-columns-3',panel==='fields')}${panel==='fields'?popFields():''}</div><div class="mb20-anchor mb20-anchor-right">${pill('views',esc(currentView==='All'?'Default view':currentView),'nav-arrow-down',panel==='views')}${panel==='views'?popViews():''}</div></div></div></div>`;
  };
  const refresh = () => {
    const pane=document.querySelector('.crm-table-wrap'),left=pane?.scrollLeft||0,top=pane?.scrollTop||0;
    render();const next=document.querySelector('.crm-table-wrap');if(next){next.scrollLeft=left;next.scrollTop=top}
  };
  const open = name => { panel=panel===name?null:name;addingView=false;editorName='';refresh() };
  const close = () => {if(!panel)return;panel=null;addingView=false;document.querySelectorAll('.mb20-popover').forEach(n=>n.remove());document.querySelectorAll('.mb20-trigger').forEach(n=>n.setAttribute('aria-expanded','false'))};
  const setView = id => {const t=tab();apply(t,id);panel=null;refresh()};
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-mb20]');
    if(!button){if(panel&&!e.target.closest('.mb20-popover,.mb20-trigger'))close();return}
    e.preventDefault();e.stopImmediatePropagation();
    const action=button.dataset.mb20;
    if(action==='panel'){open(button.dataset.panel);return}
    if(action==='close'){close();refresh();return}
    if(action==='clear-search'){state.search='';refresh();document.getElementById('accountSearch')?.focus();return}
    if(action==='sort-field'){crmUI.sort=button.dataset.value;dirty();refresh();return}
    if(action==='sort-direction'){crmUI.sortDir=Number(button.dataset.dir);dirty();refresh();return}
    if(action==='reset-sort'){crmUI.sort='name';crmUI.sortDir=1;dirty();refresh();return}
    if(action==='clear-filters'){crmUI.filters={...fresh().filters};dirty();refresh();return}
    if(action==='reset-fields'){crmUI.columns[tab()]=[...crmDefaults[tab()]];dirty();refresh();return}
    if(action==='move-field'){const cols=crmUI.columns[tab()],idx=cols.indexOf(button.dataset.id),dst=idx+Number(button.dataset.dir);if(idx>=1&&dst>=1&&dst<cols.length){[cols[idx],cols[dst]]=[cols[dst],cols[idx]];dirty();refresh()}return}
    if(action==='use-view'){setView(button.dataset.id);return}
    if(action==='reset-view'){setView('All');return}
    if(action==='new-view'){addingView=true;refresh();requestAnimationFrame(()=>document.getElementById('mb20ViewName')?.focus());return}
    if(action==='cancel-new-view'){addingView=false;editorName='';refresh();return}
    if(action==='save-view'){
      const name=editorName.trim();if(!name){notify('Name your view first.');document.getElementById('mb20ViewName')?.focus();return}
      if(getNames(tab()).some(v=>v.toLowerCase()===name.toLowerCase())){notify('A view with that name already exists.');return}
      config.custom[tab()][name]=canonical(tab(),current());config.selected[tab()]=name;crmUI.view=name;persist();panel=null;addingView=false;editorName='';refresh();notify('View saved: '+name);return;
    }
    if(action==='delete-view'){
      const t=tab(),id=button.dataset.id;
      if(!config.custom[t][id])return;
      delete config.custom[t][id];
      if(config.selected[t]===id)apply(t,'All',false);
      persist();refresh();notify('View deleted');return;
    }
  },true);
  document.addEventListener('change',e=>{
    const sel=e.target.closest('[data-mb20-filter]');
    if(sel){e.stopImmediatePropagation();crmUI.filters[sel.dataset.mb20Filter]=sel.value;dirty();refresh();return}
    const box=e.target.closest('[data-mb20-field]');
    if(box){e.stopImmediatePropagation();const t=tab(),cols=crmUI.columns[t],id=box.dataset.mb20Field;if(id==='name')return;
      if(box.checked&&!cols.includes(id))cols.push(id);
      if(!box.checked)crmUI.columns[t]=cols.filter(c=>c!==id);
      dirty();refresh();return;
    }
  },true);
  document.addEventListener('input',e=>{if(e.target.id==='mb20ViewName')editorName=e.target.value},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel){close();return}if(e.key==='Enter'&&e.target.id==='mb20ViewName'){e.preventDefault();document.querySelector('[data-mb20="save-view"]')?.click()}},true);
  // Column headers share the toolbar sorting state and persist like the menu.
  window.addEventListener('click',e=>{
    const button=e.target.closest('.mb14-database .crm-sort[data-crm="sort"]');
    if(!button)return;
    e.preventDefault();e.stopImmediatePropagation();
    const key=button.dataset.field;
    if(crmUI.sort===key)crmUI.sortDir*=-1;
    else{crmUI.sort=key;crmUI.sortDir=1}
    dirty();refresh();
  },true);
  // Native tab switching used to erase every custom field/sort setting. Restore each tab's own state.
  window.addEventListener('click',e=>{
    const btn=e.target.closest('[data-crm="tab"]');if(!btn||!['Companies','People'].includes(btn.dataset.value))return;
    e.preventDefault();e.stopImmediatePropagation();
    state.contactTab=btn.dataset.value;crmUI.selectedType=null;crmUI.selectedId=null;crmUI.edit=false;
    state.search='';panel=null;addingView=false;
    const t=tab(),id=config.selected[t];apply(t,(getNames(t).includes(id)||id==='Custom')?id:'All',false);refresh();
  },true);
  // Keep toolbar modifiers when changing screens, and keep stage updates coupled to existing records.
  window.MadebeamToolbarV20={getState:()=>({selected:clone(config.selected),custom:clone(config.custom),drafts:clone(config.drafts)}),getRows:()=>crmItems(),applyView:setView,currentView:()=>clone(current()),
   enterScope(key,t,view){if(recordScope?.key===key&&tab()===t)return;if(recordScope)this.leaveScope();recordScope={key,config:clone(config),ui:clone(crmUI),tab:state.contactTab,search:state.search,quick:state.accountFilter,eligibility:window.mb20Eligibility};state.contactTab=t;state.search='';config.drafts[t]=canonical(t,view||defaults[t].All);apply(t,'Custom',false);panel=null;},
   leaveScope(){if(!recordScope)return;const previous=recordScope;recordScope=null;Object.assign(config,previous.config);const navigation=state.page==='record'?{selectedType:crmUI.selectedType,selectedId:crmUI.selectedId,edit:crmUI.edit,tab:state.contactTab}:null;Object.assign(crmUI,previous.ui);if(navigation){Object.assign(crmUI,{selectedType:navigation.selectedType,selectedId:navigation.selectedId,edit:navigation.edit});state.contactTab=navigation.tab;}else state.contactTab=previous.tab;state.search=previous.search;state.accountFilter=previous.quick;window.mb20Eligibility=previous.eligibility;panel=null;},
  };
})();
