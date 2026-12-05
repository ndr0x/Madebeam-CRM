import {hashPassword} from 'better-auth/crypto';
import {OWNER_EMAIL} from './auth.mjs';
const bad=(message,status=422)=>Object.assign(Error(message),{status});
const statement=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
export async function inviteMember(env,auth,actor,{email,name,role='member'}){
 email=String(email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['admin','member','owner'].includes(role))throw bad('Enter an email and valid role.');if(role==='owner'&&actor.id!=='bootstrap')throw bad('Owner membership cannot be created here.',403);if(role==='admin'&&actor.role!=='owner')throw bad('Only the owner can invite administrators.',403);
 if(!env.RESEND_API_KEY||!env.RESEND_FROM_EMAIL)throw bad('Configure Resend before inviting a teammate.',503);
 let member=await statement(env,'SELECT * FROM mbv33_members WHERE email=?',email).first();if(member)throw bad('This email already has a membership. Use resend or update access.',409);
 const id=crypto.randomUUID(),now=Date.now(),password=await hashPassword(crypto.randomUUID()+crypto.randomUUID());
 await env.DB.batch([statement(env,'INSERT INTO mbv33_auth_user(id,name,email,email_verified,created_at,updated_at) VALUES(?,?,?,1,?,?)',id,String(name||email).slice(0,100),email,now,now),statement(env,"INSERT INTO mbv33_auth_account(id,account_id,provider_id,user_id,password,created_at,updated_at) VALUES(?,?,'credential',?,?,?,?)",crypto.randomUUID(),id,id,password,now,now),statement(env,"INSERT INTO mbv33_members(id,email,name,role,status,created_at) VALUES(?,?,?,?,'invited',?)",id,email,String(name||email).slice(0,100),role,new Date().toISOString()),statement(env,'INSERT INTO mbv33_audit_log(event,ref,details,at,actor) VALUES(?,?,?,?,?)','member_invited',id,JSON.stringify({role}),new Date().toISOString(),actor.id)]);
 try{await auth.api.requestPasswordReset({body:{email,redirectTo:'/reset-password'}});}catch{throw bad('Invitation saved, but email delivery failed. Use Resend invitation after checking email configuration.',503);}return {id,invited:true};
}
export async function teamRoutes({request,env,auth,actor,db}){
 const url=new URL(request.url);if(url.pathname!=='/api/team')return null;
 if(!['owner','admin'].includes(actor.role))throw bad('Administrator access required.',403);
 if(request.method==='GET')return Response.json({members:(await statement(env,'SELECT id,email,name,role,status,revision FROM mbv33_members ORDER BY created_at,id').all()).results});
 if(request.method!=='POST')throw bad('Method not allowed',405);const b=await request.json();
 if(b.action==='invite')return Response.json(await inviteMember(env,auth,actor,b),{status:201});
 const old=await statement(env,'SELECT * FROM mbv33_members WHERE id=?',String(b.id||'')).first();if(!old)throw bad('Membership not found.',404);if(old.role==='owner')throw bad('The workspace owner cannot be changed here.',403);if(old.role==='admin'&&actor.role!=='owner')throw bad('Only the owner can change administrators.',403);if(b.revision!==old.revision)throw bad('Membership changed. Refresh before saving.',409);
 if(b.action==='resend'){if(old.status!=='invited')throw bad('Only pending invitations can be resent.');await statement(env,"DELETE FROM mbv33_auth_verification WHERE value=? AND identifier LIKE 'reset-password:%'",old.id).run();await auth.api.requestPasswordReset({body:{email:old.email,redirectTo:'/reset-password'}});return Response.json({sent:true});}
 let role=old.role,status=old.status;if(b.action==='role'){if(!['admin','member'].includes(b.role)||b.role==='admin'&&actor.role!=='owner')throw bad('Only the owner can assign administrators.',403);role=b.role;}else if(b.action==='disable')status='disabled';else if(b.action==='revoke'){if(old.status!=='invited')throw bad('This invitation is no longer pending.');status='revoked';}else throw bad('Unknown membership action');
 await db.exec('BEGIN');try{await db.prepare('UPDATE mbv33_members SET role=?,status=?,revision=CASE WHEN revision=? THEN revision+1 ELSE NULL END WHERE id=?').run(role,status,old.revision,old.id);if(status!=='active'&&status!=='invited'){await db.prepare('DELETE FROM mbv33_auth_session WHERE user_id=?').run(old.id);await db.prepare("DELETE FROM mbv33_auth_verification WHERE value=? AND identifier LIKE 'reset-password:%'").run(old.id);}await db.prepare('INSERT INTO audit_log(event,ref,details,at,actor) VALUES(?,?,?,?,?)').run('membership_updated',old.id,JSON.stringify({role,status}),new Date().toISOString(),actor.id);await db.exec('COMMIT');}catch(e){await db.exec('ROLLBACK');throw e;}return Response.json({saved:true});
}
export async function bootstrapOwner(env,auth,request){
 if(request.method!=='POST'||!env.CRM_BOOTSTRAP_TOKEN||request.headers.get('authorization')!=='Bearer '+env.CRM_BOOTSTRAP_TOKEN)throw bad('Not found',404);
 if(await statement(env,"SELECT id FROM mbv33_members WHERE role='owner'").first())throw bad('Owner setup already exists.',409);
 return Response.json(await inviteMember(env,auth,{id:'bootstrap',role:'owner'},{email:OWNER_EMAIL,name:'Nordin',role:'owner'}),{status:201});
}
