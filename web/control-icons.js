// Approved dropdown pairings. Identify fields by stable IDs/names, never display text.
export const CONTROL_IDS={
 'people-sort':'sort','people-density':'density','person-stage':'contact-stage',
 'customer-sort':'sort','overview-period':'calendar','customer-status':'customer-status','call-history-outcome':'outcome','parallel-lines':'parallel','call-list':'list'
};
export const CONTROL_NAMES={
 customerStatus:'customer-status',homeRoute:'destination',timezone:'timezone',weekStartsOn:'calendar',parallelLines:'parallel',
 queueOrder:'sort',defaultCalendarView:'calendar',workingStart:'time',workingEnd:'time',
 status:'contact-stage',owner:'owner',personId:'contact',type:'action',stepType:'action',
 stage:'deal-stage',listId:'list',kind:'event',color:'color',startTime:'time',endTime:'time'
};
export const CONTROL_FAMILIES={
 date:{icon:'calendar'},calendar:{icon:'calendar'},time:{icon:'clock'},contact:{icon:'control-teams'},
 outcome:{icon:'filter',values:{Connected:'task-complete','Meeting booked':'calendar','No answer':'control-stage-qualified',Voicemail:'headphones','Not interested':'close','Do not call':'close',Busy:'control-stage-proposal',Failed:'close',Canceled:'close'}},
 'customer-status':{icon:'company',values:{Closed:'task-complete',Retained:'control-status'}},
 'contact-stage':{icon:'control-stage-qualified',values:{New:'control-stage-qualified',Contacted:'control-stage-proposal',Qualified:'task-complete',Unqualified:'close','Do not call':'close'}},owner:{icon:'control-assignee'},
 color:{icon:'control-paint'},sort:{icon:'sort'},density:{icon:'list'},parallel:{icon:'sequence'},list:{icon:'list'},
 timezone:{icon:'globe'},
 event:{icon:'calendar',values:{Meeting:'calendar',Call:'phone','Follow-up':'control-checklist',Focus:'focus'}},
 action:{icon:'control-checklist',values:{Call:'phone',Email:'mail','To-do':'control-checklist'}},
 destination:{icon:'home',values:{overview:'home',accounts:'company',home:'history',people:'people',calendar:'calendar',calls:'phone',companies:'company'}},
 'deal-stage':{icon:'control-status',values:{Lead:'control-stage-lead',Qualified:'control-stage-qualified',Proposal:'control-stage-proposal',Negotiation:'control-stage-negotiation',Won:'task-complete'}}
};
export function controlFamily(input){
 const declared=input.dataset?.iconFamily;
 if(declared)return Object.hasOwn(CONTROL_FAMILIES,declared)?declared:null;
 if(input.type==='date')return 'date';
 if(input.dataset&&Object.hasOwn(input.dataset,'personStage'))return 'contact-stage';
 if(input.dataset&&Object.hasOwn(input.dataset,'dealStage'))return 'deal-stage';
 return Object.hasOwn(CONTROL_IDS,input.id)?CONTROL_IDS[input.id]:Object.hasOwn(CONTROL_NAMES,input.name)?CONTROL_NAMES[input.name]:null;
}
export function controlIconName(family,value){
 const entry=Object.hasOwn(CONTROL_FAMILIES,family||'')?CONTROL_FAMILIES[family]:null;
 if(!entry)return null;
 return entry.values&&Object.hasOwn(entry.values,value)?entry.values[value]:entry.icon;
}
