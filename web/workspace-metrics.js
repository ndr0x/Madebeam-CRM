import {STAGES} from './core.js';

export const CUSTOMER_STATUSES=['Closed','Retained'];
const identity=value=>String(value||'').trim().toLocaleLowerCase();
const dateOf=value=>/^\d{4}-\d{2}-\d{2}/.test(String(value||''))?String(value).slice(0,10):'';
const sum=rows=>rows.reduce((total,row)=>total+(Number.isFinite(row.value)?row.value:0),0);

// A won opportunity establishes a customer; retention is always an explicit
// account property. Multiple opportunities never create duplicate accounts.
export function customerAccounts(db){
  const rows=new Map();
  for(const account of db.accounts||[])if(account.name)rows.set(identity(account.name),{...account});
  for(const deal of db.deals||[])if(deal.stage==='Won'&&deal.company&&!rows.has(identity(deal.company)))rows.set(identity(deal.company),{name:deal.company});
  return [...rows.values()].map(account=>{const key=identity(account.name),deals=(db.deals||[]).filter(d=>identity(d.company)===key),won=deals.filter(d=>d.stage==='Won');if(!won.length&&!CUSTOMER_STATUSES.includes(account.customerStatus))return null;const contacts=(db.people||[]).filter(p=>identity(p.company)===key);return {...account,status:account.customerStatus==='Retained'?'Retained':'Closed',deals,won,contacts,wonValue:sum(won),openValue:sum(deals.filter(d=>d.stage!=='Won')),closedDate:account.customerSince||won.map(d=>dateOf(d.close)).filter(Boolean).sort()[0]||'',renewalDate:account.renewalDate||''};}).filter(Boolean);
}
export function selectCustomers(db,{query='',status='all',sort='name'}={}){const q=query.trim().toLocaleLowerCase();return customerAccounts(db).filter(a=>(status==='all'||a.status===status)&&[a.name,a.website,...a.contacts.flatMap(p=>[p.name,p.email])].join(' ').toLocaleLowerCase().includes(q)).sort((a,b)=>sort==='value'?b.wonValue-a.wonValue||a.name.localeCompare(b.name):sort==='renewal'?(a.renewalDate||'9999').localeCompare(b.renewalDate||'9999')||a.name.localeCompare(b.name):a.name.localeCompare(b.name));}
export function overviewMetrics(db,{today,days=90,source='live',timezone=db.settings?.timezone||'Africa/Casablanca'}={}){
  days=[30,90,365].includes(Number(days))?Number(days):90;const end=new Date(today+'T12:00:00Z'),start=new Date(end);start.setUTCDate(start.getUTCDate()-days+1);const since=start.toISOString().slice(0,10);const inPeriod=(value,instant=false)=>{const date=instant?new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)):dateOf(value);return date&&date>=since&&date<=today;};
  const won=(db.deals||[]).filter(d=>d.stage==='Won'&&inPeriod(d.close)),calls=(db.calls||[]).filter(c=>inPeriod(c.at,true)&&(source==='simulation'?c.simulated===true:c.simulated===false));
  const customers=customerAccounts(db),pipeline=STAGES.filter(stage=>stage!=='Won').map(stage=>{const deals=(db.deals||[]).filter(d=>d.stage===stage);return {stage,count:deals.length,value:sum(deals)};});
  const bucketCount=Number(days)===30?15:Number(days)===365?12:13,span=(end.getTime()-start.getTime())/86400000+1;
  const buckets=Array.from({length:bucketCount},(_,i)=>{const from=new Date(start),to=new Date(start);from.setUTCDate(start.getUTCDate()+Math.floor(i*span/bucketCount));to.setUTCDate(start.getUTCDate()+Math.floor((i+1)*span/bucketCount)-1);const first=from.toISOString().slice(0,10),last=to.toISOString().slice(0,10),deals=won.filter(d=>dateOf(d.close)>=first&&dateOf(d.close)<=last);return {from:first,to:last,value:sum(deals),deals};});
  const connected=calls.filter(c=>['Connected','Meeting booked','Not interested','Do not call'].includes(c.outcome));
  const outcomes=[['Connected',connected.length,'teal'],['No answer',calls.filter(c=>['No answer','Busy','Canceled'].includes(c.outcome)).length,'amber'],['Voicemail',calls.filter(c=>c.outcome==='Voicemail').length,'purple'],['Other',calls.filter(c=>!['Connected','Meeting booked','Not interested','Do not call','No answer','Busy','Canceled','Voicemail'].includes(c.outcome)).length,'gray']].map(([label,count,tone])=>({label,count,tone}));
  return {since,today,won,wonValue:sum(won),openValue:pipeline.reduce((n,s)=>n+s.value,0),openCount:pipeline.reduce((n,s)=>n+s.count,0),pipeline,buckets,calls,connected:connected.length,connectRate:calls.length?Math.round(connected.length/calls.length*100):0,meetings:calls.filter(c=>c.outcome==='Meeting booked').length,customers,retained:customers.filter(a=>a.status==='Retained').length,outcomes};
}
