import crypto from 'node:crypto';

export function verifyTelnyxEvent(raw,headers,publicKey,now=Date.now()){
 if(!publicKey)throw Error('Telnyx webhook public key is not configured');
 const stamp=String(headers['telnyx-timestamp']||''),signature=String(headers['telnyx-signature-ed25519']||'');
 if(!/^\d+$/.test(stamp)||Math.abs(now-Number(stamp)*1000)>300000)throw Error('Webhook outside replay window');
 const bytes=Buffer.from(publicKey,'base64');if(bytes.length!==32)throw Error('Invalid Telnyx public key');
 const key=crypto.createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),bytes]),format:'der',type:'spki'});
 if(!crypto.verify(null,Buffer.concat([Buffer.from(stamp+'|'),raw]),key,Buffer.from(signature,'base64')))throw Error('Invalid Telnyx webhook signature');
 const data=JSON.parse(raw.toString()).data;
 if(!data||typeof data.id!=='string'||data.id.length>200||!data.event_type||!Number.isFinite(Date.parse(data.occurred_at)))throw Error('Malformed provider event');
 return data;
}

/** Carrier status cannot invent a buyer disposition. Terminal states never regress. */
export function applyProviderStatus(db,event){
 const existing=db.prepare('SELECT id FROM provider_events WHERE id=?').get(event.id);if(existing)return {duplicate:true};
 const leg=event.payload?.call_leg_id;
 const call=leg?db.prepare('SELECT * FROM call_attempts WHERE provider_leg_id=?').get(leg):null;
 db.prepare('INSERT INTO provider_events(id,call_id,payload,occurred_at,received_at) VALUES(?,?,?,?,?)').run(event.id,call?.id||null,JSON.stringify(event),event.occurred_at,new Date().toISOString());
 if(!call)return {matched:false,needsReconciliation:true};
 const next=({'call.initiated':'dialing','call.ringing':'ringing','call.answered':'connected','call.hangup':'ended'})[event.event_type];
 const rank={prepared:0,dialing:1,ringing:2,connected:3,ended:4,failed:4};
 if(next&&rank[next]>=rank[call.status]){
  db.prepare("UPDATE call_attempts SET status=?,connected_at=CASE WHEN ?='connected' THEN COALESCE(connected_at,?) ELSE connected_at END,ended_at=CASE WHEN ?='ended' THEN COALESCE(ended_at,?) ELSE ended_at END WHERE id=?").run(next,next,event.occurred_at,next,event.occurred_at,call.id);
 }
 return {matched:true};
}
