import { stages, type Contact, type Opportunity } from '../data/demo.ts';

export type OpportunityView = 'kanban' | 'table';

/** Read-only alias for the previous Discovery stage; preserves previously saved deals. */
export const canonicalOpportunityStage = (stage: string) => stage === 'Discovery' ? 'Discovery call' : stage;
export type OpportunityRevenueFilter = 'All' | 'Pilot' | 'Retainer';
export type OpportunitySort = 'name' | 'amount' | 'closeDate';

/** Both views consume the same filtered records; filters never mutate pipeline data. */
export function filterOpportunities(opportunities:Opportunity[], contacts:Contact[], filter:OpportunityRevenueFilter, search:string) {
 const term=search.trim().toLocaleLowerCase();
 const byContact = new Map(contacts.map(contact=>[contact.id,contact]));
 return opportunities.filter(opportunity=>{
  if(filter!=='All'&&opportunity.revenueType!==filter)return false;
  if(!term)return true;
  const contact=byContact.get(opportunity.contactId);
  return [opportunity.name,opportunity.nextAction,opportunity.stage,canonicalOpportunityStage(opportunity.stage),contact?.name,contact?.company]
   .some(value=>(value||'').toLocaleLowerCase().includes(term));
 });
}

export function opportunityColumns(opportunities:Opportunity[]) {
 // Preserve unexpected stages already stored in older prototype data rather than hiding deals.
 const extra=[...new Set(opportunities.map(o=>canonicalOpportunityStage(o.stage)).filter(stage=>!stages.includes(stage)))];
 return [...stages,...extra].map(stage=>{
  const items = opportunities.filter(o=>canonicalOpportunityStage(o.stage)===stage);
  return {stage,items,count:items.length,
   pilotValue:items.filter(o=>o.revenueType==='Pilot').reduce((n,o)=>n+o.amount,0),
   retainerValue:items.filter(o=>o.revenueType==='Retainer').reduce((n,o)=>n+o.amount,0)
  };
 });
}

export function moveOpportunityStage(opportunities:Opportunity[], id:string, newStage:string) {
 if(!stages.includes(newStage))return opportunities;
 if(!opportunities.some(o=>o.id===id&&canonicalOpportunityStage(o.stage)!==newStage))return opportunities;
 return opportunities.map(o=>o.id===id?{...o,stage:newStage}:o);
}

export function sortOpportunities(items:Opportunity[], key:OpportunitySort, direction:'asc'|'desc') {
 const sign=direction==='asc'?1:-1;
 return [...items].sort((a,b)=>{
  const comparison=key==='amount'?a.amount-b.amount:key==='name'?a.name.localeCompare(b.name):a.closeDate.localeCompare(b.closeDate);
  return sign*comparison||a.name.localeCompare(b.name);
 });
}
