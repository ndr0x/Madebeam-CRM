import type { Contact } from '../data/demo.ts';
import type { CompanyRecord } from './records.ts';

export type SearchRecordOption = {label:string;value:string;description?:string;searchText?:string;disabled?:boolean};
export type RecordReference = {contactId:string;companyId?:string;accountName?:string};

function normalized(text:string):string {
 return text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
}

/** Token-based search; queries can match e.g. 'directive olivia' irrespective of field order. */
export function filterSearchOptions(options:SearchRecordOption[],query:string,limit=40):SearchRecordOption[] {
 const tokens=normalized(query).split(/\s+/).filter(Boolean);
 if(!tokens.length)return options.slice(0,limit);
 return options.map((option,index)=>{
  const label=normalized(option.label);
  const text=normalized(`${option.label} ${option.description||''} ${option.searchText||''}`);
  const matches=tokens.every(token=>text.includes(token));
  const score=label===tokens.join(' ')?0:label.startsWith(tokens[0])?1:tokens.some(token=>label.includes(token))?2:3;
  return {option,index,matches,score};
 }).filter(row=>row.matches).sort((a,b)=>a.score-b.score||a.index-b.index).slice(0,limit).map(row=>row.option);
}

/** Account references are independent of people; never silently pick an arbitrary stakeholder. */
export function recordPickerOptions(contacts:Contact[],companies?:CompanyRecord[]):SearchRecordOption[] {
 const accounts=new Map<string,Contact>();
 for(const person of contacts){
  const key=normalized(person.company);
  if(key&&!accounts.has(key))accounts.set(key,person);
 }
 return [
  {label:'General',value:'',description:'No linked record'},
  ...(companies?companies.map(company=>({value:'company-id:'+company.id,label:company.name,description:company.domain,searchText:company.domain})):Array.from(accounts.values()).map(person=>({
   value:`account:${encodeURIComponent(person.company)}`,
   label:person.company,
   description:`Account · ${person.domain||person.website||''}`.trim(),
   searchText:person.domain,
  }))),
  ...contacts.map(person=>({
   value:`person:${person.id}`,
   label:person.name,
   description:`Person · ${person.role} · ${person.company}`,
   searchText:`${person.company} ${person.domain} ${person.email}`,
  })),
 ];
}
export function referenceFromPicker(value:string):RecordReference {
 if(value.startsWith('company-id:'))return {contactId:'',companyId:value.slice('company-id:'.length)};
 if(value.startsWith('person:'))return {contactId:value.slice('person:'.length)};
 if(value.startsWith('account:')){
  try{return {contactId:'',accountName:decodeURIComponent(value.slice('account:'.length))}}catch{return {contactId:''}};
 }
 return {contactId:''};
}
