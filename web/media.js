import {escapeHtml as e} from './core.js';

export function publicUrl(value,{image=false}={}){
  const raw=String(value||'').trim();if(!raw)return '';
  if(image&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(raw)&&raw.length<700000)return raw;
  const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(raw)?raw:'https://'+raw);
  const host=url.hostname.toLowerCase();
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port||!host.includes('.')||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal')||host.endsWith('.test')||host.endsWith('.invalid')||/^[\d.]+$/.test(host)||host.includes(':'))throw Error('Use a public website URL without credentials or a port.');
  url.protocol='https:';url.hash='';if(!image){url.search='';url.pathname='/';}return url.href;
}
export function linkedinProfile(value){
  if(!String(value||'').trim())return '';
  const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(value)?value:'https://'+value);
  if(url.username||url.password||url.port||!['https:','http:'].includes(url.protocol)||!(url.hostname==='linkedin.com'||url.hostname.endsWith('.linkedin.com')))throw Error('Use a LinkedIn person URL, such as linkedin.com/in/name.');
  const match=url.pathname.match(/^\/in\/([a-z\d_%.-]+)\/?$/i);if(!match)throw Error('Use a LinkedIn person URL, such as linkedin.com/in/name.');
  return 'https://www.linkedin.com/in/'+match[1]+'/';
}
export function accountMedia(website){const url=publicUrl(website);return {website:url,faviconUrl:url?'https://www.google.com/s2/favicons?domain='+encodeURIComponent(new URL(url).hostname)+'&sz=64':'',faviconSource:url?'Google favicon service':''};}
export function personMedia({linkedinUrl='',photoUrl=''},previous={}){
  const linkedin=linkedinProfile(linkedinUrl),manual=photoUrl?publicUrl(photoUrl,{image:true}):'';
  const same=linkedin===previous.linkedinUrl;
  return {linkedinUrl:linkedin,photoUrl:manual||'',photoSource:manual?'manual':same&&previous.photoSource==='linkedin-preview'?'linkedin-preview':'',capturedPhotoUrl:manual?'':same?previous.capturedPhotoUrl||'':'',photoLookupState:manual?'manual':same?previous.photoLookupState||'':linkedin?'pending':''};
}
export function profilePhoto(metadata){
  const image=metadata?.data?.photo||metadata?.data?.image;
  if(metadata?.status!=='success'||!image?.url)return '';
  let url;try{url=publicUrl(image.url,{image:true});}catch{return '';}
  const hostname=new URL(url).hostname;
  // Reject generic LinkedIn brand art and unrelated preview images.
  if(!(hostname==='media.licdn.com'||hostname==='media-exp1.licdn.com'||hostname.endsWith('.licdn.com'))||!/(profile|displayphoto|d4e03|d5603|d5635|d4d03|d4e35)/i.test(url))return '';
  return url;
}
export async function captureLinkedinPhoto(linkedinUrl,{fetcher=fetch,signal}={}){
  const profile=linkedinProfile(linkedinUrl);if(!profile)return {url:'',state:'empty'};
  const request=new URL('https://api.microlink.io/');request.searchParams.set('url',profile);
  request.searchParams.set('data.photo.selector','meta[property="og:image"]');request.searchParams.set('data.photo.attr','content');request.searchParams.set('data.photo.type','image');
  const response=await fetcher(request,{credentials:'omit',referrerPolicy:'no-referrer',signal:signal||AbortSignal.timeout(18000)});
  if(response.status===429)return {url:'',state:'rate-limited'};
  if(!response.ok)return {url:'',state:'unavailable'};
  const result=await response.json(),url=profilePhoto(result);
  return {url,state:url?'captured':'unavailable'};
}
export function mediaAvatar(person,size=''){
  const name=String(person.name||'?'),initials=name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();
  let photo='';try{photo=publicUrl(person.photoUrl||person.capturedPhotoUrl||'',{image:true});}catch{}
  return `<span class="avatar media-avatar ${size}" style="--avatar-color:${['#62CED9','#B999F7','#F58CBF','#F6C85F','#8AB8FF','#70DCA3'][[...name].reduce((sum,c)=>sum+c.codePointAt(0),0)%6]};--avatar-ink:${['#104A55','#432075','#6D1741','#624300','#153E7B','#164D32'][[...name].reduce((sum,c)=>sum+c.codePointAt(0),0)%6]}"><span class="avatar-fallback">${e(initials)}</span>${photo?`<img src="${e(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-media-image>`:''}</span>`;
}
export function mediaCompany(account,name){let src='';try{src=account?.faviconUrl?publicUrl(account.faviconUrl,{image:true}):'';}catch{}return `<span class="company-avatar media-company"><span>${e(String(name||'?').slice(0,1))}</span>${src?`<img src="${e(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-media-image>`:''}</span>`;}
