import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';

test('legacy window-capture stage entry points open the guarded dialog without changing the opportunity',()=>{
 let html='',closed=0;
 const state={opportunities:[{id:'fictional-opp',title:'Fictional pilot',stage:'Qualified',type:'Pilot',amount:1200,next:'Confirm the buyer brief',nextDate:'2026-11-03'}]};
 const document={querySelector:()=>null,addEventListener(){},body:{insertAdjacentHTML(_where,value){html=value;}}};
 const context=vm.createContext({state,document,window:{},icon:()=>'',renderDialer:()=>'',renderAccounts:()=>'',renderPipeline:()=>'',render(){},mb23StagePopup(){throw Error('Unbridged legacy popup');},mb23SetStage(){throw Error('Optimistic legacy stage mutation');},mb23ClosePortal(){closed++;},console});
 vm.runInContext(readFileSync(new URL('../public/assets/revenue-engine-v25.js',import.meta.url),'utf8'),context);
 context.mb23StagePopup(state.opportunities[0],'Won');assert.match(html,/id="mb25-stage"/);assert.match(html,/<option selected>Won<\/option>/);assert.match(html,/Payment reference/);assert.equal(state.opportunities[0].stage,'Qualified');
 context.mb23SetStage('fictional-opp','Lost');assert.equal(closed,1);assert.match(html,/<option selected>Lost<\/option>/);assert.equal(state.opportunities[0].stage,'Qualified');
});
