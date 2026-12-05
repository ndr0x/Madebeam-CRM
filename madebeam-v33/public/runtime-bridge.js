/* Persistence bootstrap. The existing CRM's rendering, styles and DOM remain unchanged. */
(() => {
  'use strict';
  const el = document.getElementById('mb-server-bootstrap');
  if (!el) throw new Error('Madebeam backend bootstrap missing. Open through the server, not file://.');
  const boot=JSON.parse(el.textContent);
  const data={core:boot.core.data,ops:boot.ops.data,records:boot.records.data};
  const revisions={core:boot.core.revision,ops:boot.ops.revision,records:boot.records.revision};
  const state={core:{busy:false,pending:null},ops:{busy:false,pending:null},records:{busy:false,pending:null}};
  let backendFailed=false;
  function failed(reason) {
    if (backendFailed) return;
    backendFailed=true;
    console.error('CRM storage failure:',reason);
    // Never claim a successful local save when the server did not persist it.
    window.alert('The CRM could not save to its database. Stop editing and check your connection. Reload only after resolving the error.');
  }
  async function drain(name) {
    const entry=state[name];if(entry.busy||backendFailed)return;
    entry.busy=true;
    try {
      while(entry.pending!==null){
        const snapshot=entry.pending;entry.pending=null;
        const resp=await fetch('/api/workspace/'+name, {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:snapshot,revision:revisions[name]}),cache:'no-store',keepalive:JSON.stringify(snapshot).length<55000});
        const output=await resp.json().catch(()=>({error:'Unparseable server response'}));
        if(!resp.ok)throw new Error(output.error||('HTTP '+resp.status));
        revisions[name]=output.revision;
      }
    }catch(e){failed(e.message)}finally{entry.busy=false}
  }
  window.MadebeamOffers=Object.freeze({pilot:1200,standardRetainer:3500,growthRetainer:5000});
  window.MadebeamStore={
    load(name){return JSON.stringify(data[name]);},
    save(name,value){
      if(backendFailed)return;
      try{ const parsed={...data[name],...JSON.parse(value)};data[name]=parsed;state[name].pending=parsed;void drain(name) }
      catch(e){failed(e.message)}
    },
    // Production reset is deliberately not a button click: backups must be explicit.
    clear(){failed('Reset from the prototype is disabled in production.');},
    configured: Boolean(boot.telnyxConfigured),
    hasSaveFailure(){return backendFailed;},
    revisions(){return {...revisions};},
    acceptRemote(snapshots){
      for(const name of ['core','ops','records']){
        if(state[name].busy || state[name].pending!==null)throw new Error('Finish saving changes before deleting records');
        if(!snapshots?.[name]?.data || !Number.isInteger(snapshots[name].revision))throw new Error('Invalid database response');
      }
      for(const name of ['core','ops','records']){
        data[name]=snapshots[name].data;
        revisions[name]=snapshots[name].revision;
      }
      void refreshAccountAttempts();
    },
    async flush(name='core'){
      for(let i=0;i<150;i++){
        if(backendFailed)throw new Error('Database connection failed');
        if(!state[name].busy && state[name].pending===null)return;
        await new Promise(resolve=>setTimeout(resolve,30));
      }
      throw new Error('The database is still saving. Retry after it finishes.');
    }
  };
  const request=async (path,options={})=>{
    const response=await fetch(path,{cache:'no-store',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});
    const body=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(body.error||`Request failed (${response.status})`);
    return body;
  };
  let attemptCounts=null, attemptRequest=0;
  const attemptGoal=10;
  function attemptReading(accountId){
    const count=attemptCounts===null?null:(Object.hasOwn(attemptCounts,accountId)?attemptCounts[accountId]:0);
    return {count,percent:Math.min(100,(count??0)*100/attemptGoal),label:count===null?'Attempt history loading':`${count} recorded ${count===1?'attempt':'attempts'} · ${attemptGoal} attempt target`};
  }
  window.MadebeamAttempts={reading:attemptReading,count:accountId=>attemptReading(accountId).count};
  async function refreshAccountAttempts(){
    const version=++attemptRequest;
    try{
      const {counts}=await request('/api/outreach/account-attempts');
      if(version!==attemptRequest||!counts)return;
      attemptCounts=counts;
      for(const cell of document.querySelectorAll('[data-account-dials]')){
        const {count,percent,label}=attemptReading(cell.dataset.accountDials);
        cell.querySelector('.crm-dials-count').textContent=`${count}/${attemptGoal}`;
        cell.style.setProperty('--dial-progress',`${percent}%`);
        cell.title=label;
        cell.setAttribute('aria-label',label);
      }
    }catch{
      if(version===attemptRequest&&attemptCounts===null){
        for(const cell of document.querySelectorAll('[data-account-dials]')){
          cell.querySelector('.crm-dials-count').textContent='—/10';
          cell.title='Attempt history unavailable';
          cell.setAttribute('aria-label',cell.title);
        }
      }
    }
  }
  void refreshAccountAttempts();
  function refreshVisibleAttempts(){
    if(!document.hidden&&document.querySelector('[data-account-dials]'))void refreshAccountAttempts();
  }
  window.addEventListener('focus',refreshVisibleAttempts);
  setInterval(refreshVisibleAttempts,15000);
  let client,activeCall,activeAttempt,muted=false,connecting=null,onEvent=()=>{},termNotified=false;
  const terminal=new Set(['hangup','destroy','purge']);
  const callStatus={trying:'dialing',requesting:'dialing',ringing:'ringing',early:'ringing',answering:'ringing',active:'connected',held:'connected',hangup:'ended',destroy:'ended',purge:'ended'};
  let lastStatus='';
  let statusQueue=Promise.resolve();
  async function sendStatus(value,callId='',providerIds={}){
    if(!activeAttempt||!value||value===lastStatus)return;
    lastStatus=value;
    const attempt=activeAttempt;
    statusQueue=statusQueue.catch(()=>{}).then(()=>request(`/api/calls/${attempt}/status`,{method:'POST',body:JSON.stringify({status:value,clientCallId:callId,providerLegId:providerIds.telnyxLegId||'',providerSessionId:providerIds.telnyxSessionId||''})}));
    try{await statusQueue;void refreshAccountAttempts()}catch(e){lastStatus='';onEvent({type:'error',message:'Call status was not saved. Reconnect and retry before continuing.'});console.error('Call state recording failed:',e)}
  }
  function notification(payload){
    if(payload.type!=='callUpdate'||!payload.call)return;
    const info=payload.call;
    if(activeCall && info.id && activeCall.id && info.id!==activeCall.id && info.recoveredCallId!==activeCall.id)return;
    if(info.state && callStatus[info.state]) void sendStatus(callStatus[info.state],info.id||'',info.telnyxIDs||{});
    if(terminal.has(info.state) && !termNotified){termNotified=true;onEvent({type:'ended',state:info.state})}
    else if(info.state==='active')onEvent({type:'connected'});
    else if(['requesting','trying','early','ringing'].includes(info.state))onEvent({type:'dialing',state:info.state});
  }
  function ensureAudio(){let media=document.getElementById('mbRemoteAudio');if(!media){media=document.createElement('audio');media.id='mbRemoteAudio';media.autoplay=true;media.playsInline=true;media.style.display='none';document.body.appendChild(media)}return media}
  async function connect(){
    if(client?.connected)return;
    if(connecting)return connecting;
    connecting=(async()=>{
      if(!window.isSecureContext && !['localhost','127.0.0.1'].includes(location.hostname))throw new Error('Microphone access requires HTTPS.');
      const [sdk,credentials]=await Promise.all([import('/assets/telnyx-sdk.js'),request('/api/telephony/token')]);
      ensureAudio();
      client=new sdk.TelnyxRTC({login_token:credentials.token,remoteElement:'mbRemoteAudio',audio:true});
      client.on('telnyx.notification', payload=>{if(payload.type==='userMediaError')onEvent({type:'error',message:'Microphone unavailable. Resolve permissions before continuing.'});else notification(payload)});
      return await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('Telnyx connection timed out.')),25000);
        client.on('telnyx.ready',()=>{clearTimeout(timer);resolve()});
        client.on('telnyx.error',e=>{clearTimeout(timer);reject(new Error(String(e?.message||'Telnyx connection failed')))});
        Promise.resolve(client.connect()).catch(e=>{clearTimeout(timer);reject(e)});
      });
    })();
    try {return await connecting} finally {connecting=null}
  }
  window.MadebeamTelephony={
    microphoneReadiness(){try{return JSON.parse(sessionStorage.getItem('mb36-microphone-check')||'null')?.until>Date.now()?'Checked this session':'Not checked';}catch{return 'Not checked';}},
    async workspaceHealth(){
      try{const r=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(5000)});return r.ok?'Reachable':r.status===401?'Sign-in required':'Unreachable';}catch{return 'Unreachable';}
    },
    async connectionHealth(){
      const pc=activeCall?.peer?.instance;
      const live=!!activeCall&&!termNotified;
      let reports=null;
      if(live&&pc?.getStats)try{reports=[...((await pc.getStats()).values())];}catch{}
      return {provider:client?.connected?'connected':connecting?'connecting':'disconnected',callId:live?activeCall.id:null,mediaState:live?pc?.connectionState||'unknown':'idle',reports};
    },
    async start({accountId,contactId,batchId,phone,onState}){
      if(!window.MadebeamStore.configured)throw new Error('Telnyx is not yet configured on the backend.');
      if(activeAttempt)throw new Error('Finish and log the previous call first.');
      await connect();
      const prep=await request('/api/calls/prepare',{method:'POST',body:JSON.stringify({accountId,contactId,batchId,phone})});
      activeAttempt=prep.attemptId;onEvent=onState;muted=false;termNotified=false;lastStatus='';statusQueue=Promise.resolve();
      try{
        activeCall=client.newCall({destinationNumber:prep.phone,callerNumber:prep.caller,audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
        await sendStatus('dialing',activeCall?.id||'');
        return {attemptId:activeAttempt,phone:prep.phone};
      }catch(err){await sendStatus('failed');activeCall=null;activeAttempt=null;throw err}
    },
    async hangup(){if(!activeCall)return;const previous=activeCall;await previous.hangup();await sendStatus('ended',previous.id||'');if(!termNotified){termNotified=true;onEvent({type:'ended'})}},
    mute(){if(!activeCall)throw new Error('No active call');muted=!muted; if(muted)activeCall.muteAudio(); else activeCall.unmuteAudio();return muted;},
    attempt(){return activeAttempt;},
    async finish(disposition,note,seconds,details={}){
      if(!activeAttempt)throw new Error('No active call to log');
      await sendStatus('ended',activeCall?.id||'');
      await statusQueue;
      await request(`/api/calls/${activeAttempt}/disposition`,{method:'POST',body:JSON.stringify({disposition,note,seconds,followUpDue:details.followUpDue||'',followUpAt:details.followUpAt||'',timezone:details.timezone||'',nextTouchAt:details.nextTouchAt||''})});
    },
    clearFinished(){
      activeAttempt=null;activeCall=null;lastStatus='';muted=false;onEvent=()=>{};
    },
    async reportFailed(){if(activeAttempt){await sendStatus('failed');activeAttempt=null;activeCall=null;onEvent=()=>{}}},
  };
})();
