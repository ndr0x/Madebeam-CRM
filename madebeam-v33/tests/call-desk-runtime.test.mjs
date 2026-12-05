import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const script=fs.readFileSync(new URL('../public/assets/daily-workspace-v36.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
test('batch-first workspace uses the saved list prospect and keeps all workflow tabs visible',async()=>{
 const listeners=[],saved=new Map([['mb40-context',JSON.stringify({day:'2026-11-02',tab:'attention',workspace:'activity',focus:{accountId:'a',contactId:'p2'}})]]);
 const core={accounts:[{id:'a',name:'Agency'}],contacts:[{id:'p1',accountId:'a',name:'Original buyer'},{id:'p2',accountId:'a',name:'Inspected buyer'}],batches:[{id:'b',entries:[{accountId:'a',contactId:'p1',status:'waiting'}]}],callEvents:[],opportunities:[],tasks:[],call:{active:false,ended:false},page:'dialer',batchId:'b'};
 const sandbox={state:core,htmlSafe:v=>String(v??''),toToday:()=> '2026-11-02',getAccount:id=>core.accounts.find(a=>a.id===id),getQueue:()=>core.accounts,selectedQueueAccount:()=>core.accounts[0],renderDialer:()=>'<div></div>',render:()=>{},logCall:async()=>{},startCall:async()=>{},renderPostCallOverlay:()=>'',getContact:()=>core.contacts[0],setInterval:()=>{},fetch:async()=>({ok:true,json:async()=>({items:[],nextActions:{},groups:[],defaultReviewDate:'2026-11-03'})}),sessionStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},document:{getElementById:()=>null,querySelector:()=>null,addEventListener:(...args)=>listeners.push(args)},window:{MadebeamStore:{hasSaveFailure:()=>false},MadebeamCadenceUI:{openBuyer:()=>{}}},console,crypto:{randomUUID:()=> 'stable-test-id'}};
 sandbox.window.addEventListener=()=>{};vm.createContext(sandbox);
 const contactDefinition=html.match(/const contactFor=a=>[^\n]+/)[0];vm.runInContext(contactDefinition,sandbox);
 vm.runInContext(script,sandbox);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(vm.runInContext('contactFor(state.accounts[0]).id',sandbox),'p1');
 assert.equal(core.batches[0].entries[0].contactId,'p1');assert.equal(saved.has('mb40-context'),true);
 assert.equal(vm.runInContext('renderPostCallOverlay()',sandbox),'');
 core.call.ended=true;core.disposition='Wrong stakeholder';core.dialNote='Spoke to the operations manager';
 const wrap=vm.runInContext('renderPostCallOverlay()',sandbox);assert.match(wrap,/Save outcome/);assert.match(wrap,/Wrong stakeholder/);assert.doesNotMatch(wrap,/qualifiedCheck/);
 // Exercise the no-valid-buyer branch against the retained desk's structural slots.
 core.accounts=[];core.contacts=[];core.call.ended=false;sandbox.icon=()=>'';
 sandbox.document.createElement=()=>{const left={innerHTML:'',insertAdjacentHTML(_,s){this.innerHTML+=s;}},middle={innerHTML:'',querySelector:()=>null,insertAdjacentHTML(_,s){this.innerHTML+=s;}},grid={html:'',insertAdjacentHTML(_,s){this.html+=s;}};return {set innerHTML(_){},get innerHTML(){return grid.html+left.innerHTML+middle.innerHTML;},content:{querySelector:selector=>({'.mb08-left':left,'.mb08-middle':middle,'.mb08-grid':grid}[selector]||null)}};};
 const empty=vm.runInContext('renderDialer()',sandbox);assert.match(empty,/Calling list/);assert.match(empty,/LinkedIn/);assert.match(empty,/Buyer status/);assert.match(empty,/Opportunity stage/);assert.doesNotMatch(empty,/Choose a buyer to get started|data-desk="choose-buyer"|Buyer workspace|Set next action/);
 const preflight=fs.readFileSync(new URL('../public/assets/acquisition-v34.js',import.meta.url),'utf8');assert.match(preflight,/mb36-session-actions.*data-desk="build-list"/);
 assert(listeners.some(([name])=>name==='change'));
});
