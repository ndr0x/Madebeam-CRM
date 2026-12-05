import {newCadenceStore,enroll,act,classifyBuyer} from '../src/revenue-cadences.mjs';
export const day='2026-11-02';
export function fixture(count=18){
 const core={accounts:[],contacts:[],tasks:[],opportunities:[],activations:[],callEvents:[],batches:[],contactOverride:{},notes:{},activity:[]},records={personFields:{}},ops={batchMembership:{},touches:[]};
 for(let i=0;i<count;i++){
  const id='fictional-'+i,contactId='buyer-'+i;
  core.accounts.push({id,name:'Fictional Agency '+i,domain:'fictional-agency-'+i+'.co',country:'US',state:'NY',timezone:['America/New_York','America/Chicago','America/Los_Angeles'][i%3],tier:['A','B','C'][i%3],status:'Prospecting'});
  for(const [suffix,title] of [['','COO'],['-other','Founder']]){const cid=contactId+suffix;core.contacts.push({id:cid,accountId:id,name:'Fictional Buyer '+i+suffix,role:title,phone:'+1202555'+String(1000+i*2+(suffix?1:0)),email:'fictional'+i+suffix+'@fictional-agency-'+i+'.co'});records.personFields[cid]={linkedin:'https://www.linkedin.com/in/fictional-buyer-'+i+suffix};}
 }
 return {core,records,ops,store:newCadenceStore()};
}
export function enrollOne(f,index=0){const a=f.core.accounts[index],p=f.core.contacts.find(p=>p.accountId===a.id);return enroll(f.store,f.core,f.records,{accountId:a.id,contactId:p.id,asOf:day});}
export function qualified(f,index=0){const row=enrollOne(f,index);act(f.store,f.core,f.records,{enrollmentId:row.id,stepToken:row.stepToken,result:'connected',note:'Fictional COO confirms a campaign production conversation',asOf:day});classifyBuyer(f.store,f.core,{enrollmentId:row.id,decision:'qualified',evidence:'Fictional COO confirms production bottleneck on an active campaign',signals:{decisionMaker:true,productionBottleneck:true,recurringDemand:true},asOf:day});return row;}
