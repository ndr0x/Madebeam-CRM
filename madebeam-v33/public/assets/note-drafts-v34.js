/* Private server draft storage, separate from performed notes and commercial evidence. */
(() => {
 'use strict';
 const boot=JSON.parse(document.getElementById('mb-server-bootstrap').textContent),entries={};
 for(const [id,v]of Object.entries(boot.noteDrafts||{}))entries[id]={text:v.text,revision:v.revision,pending:null,busy:false,error:null};
 const entry=id=>entries[id]??={text:'',revision:0,pending:null,busy:false,error:null};
 async function drain(id){const e=entry(id);if(e.busy||e.error)return;e.busy=true;try{
  while(e.pending!==null){const text=e.pending;e.pending=null;const r=await fetch('/api/note-drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId:id,text,revision:e.revision})}),out=await r.json();if(!r.ok)throw Error(out.error||'Draft not saved');e.revision=out.revision;e.text=text;}
 }catch(err){e.error=err;notify('Note draft not saved: '+err.message+'. Copy the text before leaving.');}finally{e.busy=false;}}
 window.MadebeamDrafts={
  load(){return Object.fromEntries(Object.entries(entries).map(([id,v])=>[id,v.text]));},
  save(id,text){const e=entry(id);e.text=text;e.pending=text;void drain(id);},
  async flush(id){const e=entry(id);for(let i=0;i<150;i++){if(e.error)throw e.error;if(!e.busy&&e.pending===null)return;await new Promise(r=>setTimeout(r,30));}throw Error('Note draft is still saving');},
  async clear(id){await this.flush(id);this.save(id,'');await this.flush(id);}
 };
})();
