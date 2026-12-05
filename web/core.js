import {normalizeEvent} from './calendar-core.js';
export const STATUSES=['New','Contacted','Qualified','Unqualified','Do not call'];
export const STAGES=['Lead','Qualified','Proposal','Negotiation','Won'];
export const PEOPLE_COLUMNS=['company','lastInteraction','title','email','status','location','phone','createdAt','owner'];
export function normalizePeopleDisplay(value){const defaults={columns:['company','lastInteraction','title','email','status'],sort:'name',asc:true};if(!value||typeof value!=='object')return defaults;const columns=Array.isArray(value.columns)?[...new Set(value.columns.filter(key=>PEOPLE_COLUMNS.includes(key)))]:defaults.columns;return{columns,sort:['name',...PEOPLE_COLUMNS].includes(value.sort)?value.sort:'name',asc:value.asc!==false};}
export const uid=(prefix='id')=>prefix+'-'+crypto.randomUUID();
export const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function parseCSV(text){
  const rows=[];let row=[],cell='',quoted=false;
  const src=text.replace(/^\uFEFF/,'');
  for(let i=0;i<src.length;i++){const c=src[i];if(c==='"'){if(quoted&&src[i+1]==='"'){cell+='"';i++;}else if(quoted||cell.length===0)quoted=!quoted;else cell+=c;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&src[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=c;}
  if(quoted)throw new Error('Unclosed quotation mark in CSV.');
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
export function toCSV(rows){return rows.map(row=>row.map(v=>{let s=String(v??'');if(/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}
export function filterPeople(people,{query='',filters={},tab='all',listId=null}={}){const q=query.trim().toLowerCase();return people.filter(p=>(!q||[p.name,p.title,p.company,p.email,p.location,p.phone].join(' ').toLowerCase().includes(q))&&(tab!=='saved'||p.saved)&&(tab!=='new'||p.status==='New')&&(!listId||p.lists.includes(listId))&&Object.entries(filters).every(([k,vs])=>!vs.length||vs.includes(String(p[k]??''))));}
export function eligibleContacts(people){return people.filter(p=>p.phone&&p.status!=='Do not call'&&p.status!=='Unqualified');}
export function csvContacts(rows,existing){
  if(rows.length<2)throw new Error('Include a header row and at least one contact.');
  const headers=rows[0].map(h=>h.trim().toLowerCase().replace(/[^a-z0-9]/g,''));
  const aliases={name:['name','fullname','contactname'],first:['firstname','first'],last:['lastname','last'],email:['email','emailaddress','workemail'],phone:['phone','phonenumber','mobile'],company:['company','companyname','organization'],title:['title','jobtitle','role'],location:['location','city'],industry:['industry'],companyWebsite:['website','companywebsite','accountwebsite','companyurl','websiteurl'],linkedinUrl:['linkedin','linkedinurl','linkedinprofile','linkedinprofileurl'],photoUrl:['photourl','profilepicture','profilepictureurl','avatarurl','photo'],status:['status','stage']};
  const map=Object.fromEntries(Object.entries(aliases).map(([k,a])=>[k,headers.findIndex(h=>a.includes(h))]));
  if(map.name<0&&map.first<0)throw new Error('A Name or First name column is required.');
  const seen=new Set(existing.filter(p=>p.email).map(p=>p.email.toLowerCase()));let duplicates=0,invalid=0;
  const contacts=[];
  for(const row of rows.slice(1)){const val=k=>String(row[map[k]]??'').trim();const name=val('name')||[val('first'),val('last')].filter(Boolean).join(' ');const email=val('email').toLowerCase();if(!name||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){invalid++;continue;}if(email&&seen.has(email)){duplicates++;continue;}if(email)seen.add(email);contacts.push({id:uid('p'),name,email,phone:val('phone').replace(/^'(?=\+)/,''),company:val('company')||'Independent',companyWebsite:val('companyWebsite'),linkedinUrl:val('linkedinUrl'),photoUrl:val('photoUrl'),title:val('title'),location:val('location'),industry:val('industry')||'Other',status:STATUSES.includes(val('status'))?val('status'):'New',verified:false,saved:false,owner:'You',lists:[],notes:[],createdAt:new Date().toISOString()});}
  return{contacts,duplicates,invalid};
}
export function validateBackup(value){
  const string=(x,max=10000)=>typeof x==='string'&&x.length<=max;
  const validDate=x=>string(x,60)&&/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(x)&&!Number.isNaN(Date.parse(x));
  if(!value||value.schema!==1||!value.data)throw new Error('This is not a Beam workspace backup.');
  const d=value.data;for(const key of ['people','tasks','deals','lists','sequences','calls','views'])if(!Array.isArray(d[key])||d[key].length>10000)throw new Error('Invalid '+key+' collection.');
  const unique=rows=>{const ids=new Set();for(const r of rows){if(!r||!string(r.id,200)||ids.has(r.id))throw new Error('Invalid or duplicate record ID.');ids.add(r.id);}};
  for(const key of ['people','tasks','deals','lists','sequences','calls','views'])unique(d[key]);
  for(const p of d.people){if(!['id','name','email','phone','company','title','location','industry','owner'].every(k=>string(p[k]))||!STATUSES.includes(p.status)||!validDate(p.createdAt)||!Array.isArray(p.lists)||!p.lists.every(x=>string(x,200))||!Array.isArray(p.notes)||!p.notes.every(n=>n&&string(n.text)&&validDate(n.at)&&string(n.id,200))||typeof p.saved!=='boolean'||typeof p.verified!=='boolean')throw new Error('Invalid contact data.');}
  for(const t of d.tasks)if(!string(t.title)||!validDate(t.due)||!string(t.personId)||!['Call','Email','To-do'].includes(t.type)||typeof t.done!=='boolean')throw new Error('Invalid task data.');
  for(const x of d.deals)if(!string(x.name)||!string(x.company)||!string(x.personId)||!Number.isFinite(x.value)||x.value<0||!STAGES.includes(x.stage)||!validDate(x.close))throw new Error('Invalid deal data.');
  for(const l of d.lists)if(!string(l.name)||!string(l.description))throw new Error('Invalid list data.');
  for(const s of d.sequences)if(!string(s.name)||!Array.isArray(s.people)||!s.people.every(x=>string(x,200))||!Array.isArray(s.steps)||!s.steps.every(x=>x&&['Call','Email','To-do'].includes(x.type)&&string(x.text)&&Number.isFinite(x.day)))throw new Error('Invalid sequence data.');
  for(const c of d.calls)if(!string(c.personId)||!validDate(c.at)||!string(c.outcome)||!string(c.note)||!['Power','Parallel'].includes(c.mode)||!Number.isFinite(c.duration)||c.duration<0||typeof c.simulated!=='boolean')throw new Error('Invalid call data.');
  for(const v of d.views)if(!string(v.name)||!string(v.query)||!['all','saved','new'].includes(v.tab)||!v.filters||!Object.values(v.filters).every(x=>Array.isArray(x)&&x.every(y=>string(y))))throw new Error('Invalid saved view.');
  const webUrl=(value,photo=false)=>{if(!value)return true;if(photo&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value))return true;try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password&&!url.port&&url.hostname.includes('.')&&!/^[\d.]+$/.test(url.hostname);}catch{return false;}};
  if(d.accounts!==undefined){if(!Array.isArray(d.accounts)||d.accounts.length>10000)throw new Error('Invalid accounts collection.');unique(d.accounts);for(const a of d.accounts)if(!string(a.name,120)||!string(a.website||'',2048)||!string(a.faviconUrl||'',4096)||!webUrl(a.website)||!webUrl(a.faviconUrl))throw new Error('Invalid account data.');}
  for(const a of d.accounts||[]){if(a.customerStatus!==undefined&&!['Closed','Retained'].includes(a.customerStatus))throw new Error('Invalid account relationship.');for(const key of ['customerSince','renewalDate'])if(a[key]!==undefined&&a[key]!==''&&(!/^\d{4}-\d{2}-\d{2}$/.test(a[key])||!validDate(a[key])||new Date(a[key]+'T12:00:00Z').toISOString().slice(0,10)!==a[key]))throw new Error('Invalid customer date.');}
  for(const p of d.people)for(const key of ['linkedinUrl','photoUrl','capturedPhotoUrl','photoSource','photoLookupState','companyWebsite'])if(p[key]!==undefined&&!string(p[key],key==='photoUrl'?700000:4096))throw new Error('Invalid contact media.');
  for(const p of d.people){if(!webUrl(p.photoUrl,true)||!webUrl(p.capturedPhotoUrl)||p.linkedinUrl&&!/^https:\/\/(?:[a-z]+\.)?linkedin\.com\/in\/[a-z\d_%.-]+\/?$/i.test(p.linkedinUrl))throw new Error('Invalid contact image or LinkedIn URL.');}
  if(d.events!==undefined){if(!Array.isArray(d.events)||d.events.length>10000)throw Error('Invalid events collection.');unique(d.events);for(const event of d.events)normalizeEvent(event);}
  return d;
}
