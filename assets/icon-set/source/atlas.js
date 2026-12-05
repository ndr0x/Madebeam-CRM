const data=JSON.parse(document.getElementById('icon-data').textContent);
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let instance=0;
const svg=(i,size,namespace=true)=>{const prefix='atlas-'+(++instance)+'-';const content=namespace?i.body.replace(/\bid="([^"]+)"/g,(_,id)=>'id="'+prefix+id+'"').replace(/url\(#([^)]+)\)/g,(_,id)=>'url(#'+prefix+id+')'):i.body;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${i.viewBox}" fill="currentColor" stroke="none" aria-hidden="true" ${size?`style="width:${size}px;height:${size}px"`:''}>${content}</svg>`;};
const title=n=>n.replaceAll('-',' ');
const records=Object.values(data.icons);
let selected;
const allIcons={...data.icons,...data.controlIcons};
if($('control-review'))$('control-review').innerHTML=Object.values(data.controlIcons||{}).map(i=>`<button class="sample" data-name="${i.name}">${svg(i)}<span class="native">${svg(i)}</span><span>${esc(i.sourceLabel)}</span><small>exact</small></button>`).join('');
function render(){const query=$('search').value.toLowerCase(),kind=$('kind').value,family=$('family').value;const visible=records.filter(i=>(kind==='all'||(kind==='revised'?i.revised:i.kind===kind))&&(family==='all'||i.family===family)&&[i.name,i.family,...i.placements.map(p=>p.area+' '+p.slot)].join(' ').toLowerCase().includes(query));$('count').textContent=visible.length+' of 80 icons';$('gallery').innerHTML=visible.map(i=>`<button class="tile" data-name="${i.name}" title="Inspect ${esc(title(i.name))}">${svg(i)}<span>${title(i.name)}</span><small>${i.kind}${i.revised?' · revised':''}</small></button>`).join('');}
function detail(i){selected=i;$('detail-title').textContent=title(i.name);$('zoom').innerHTML=svg(i);const source=i.sourceIds.length?data.references[i.sourceIds[0]]:data.references['a3ea70c29d72'];$('reference').innerHTML=source.svg;$('reference-label').textContent=i.kind==='exact'?'Exact atlas source':'Reference anchor · compare weight and softness';$('sizes').innerHTML=[14,16,20,24].map(n=>`<span>${svg(i,n)}${n}px</span>`).join('');$('provenance').textContent=i.kind+' · '+(i.sourceIds.length?'source '+i.sourceIds.join(', '):'original Madebeam construction')+' · viewBox '+i.viewBox;$('fingerprint').textContent='Geometry SHA-256: '+i.geometryFingerprint;$('placements').innerHTML=i.placements.map(p=>`<li><b>${esc(p.area)}</b> — ${esc(p.slot)}</li>`).join('');$('code').textContent=svg(i,undefined,false);$('detail').showModal();}
$('review').innerHTML=records.filter(i=>i.review).map(i=>`<button class="sample" data-name="${i.name}">${svg(i)}<span class="native">${svg(i)}</span><span>${title(i.name)}</span><small>${i.kind}</small></button>`).join('');
if($('revision-review'))$('revision-review').innerHTML=['phone','parallel-dialer','call-end','call-outgoing','grid','task','task-complete','external-link'].map(name=>data.icons[name]).map(i=>`<button class="sample" data-name="${i.name}">${svg(i)}<span class="native">${svg(i)}</span><span>${title(i.name)}</span><small>${i.kind}</small></button>`).join('');
$('family').innerHTML='<option value="all">All families</option>'+[...new Set(records.map(i=>i.family))].map(f=>`<option>${f}</option>`).join('');
document.addEventListener('click',event=>{const item=event.target.closest('[data-name]');if(item)detail(allIcons[item.dataset.name]);});
$('search').addEventListener('input',render);$('kind').addEventListener('change',render);$('family').addEventListener('change',render);
$('size').onchange=()=>document.documentElement.style.setProperty('--size',$('size').value+'px');
$('theme').onclick=()=>{const dark=document.body.classList.toggle('dark');$('theme').textContent=dark?'Light preview':'Dark preview';};
$('grid').onclick=()=>{const on=document.body.classList.toggle('grid-on');$('grid').setAttribute('aria-pressed',String(on));};
$('close').onclick=()=>$('detail').close();
$('detail').addEventListener('click',e=>{if(e.target===$('detail'))$('detail').close();});
$('download').onclick=()=>{const url=URL.createObjectURL(new Blob([svg(selected,undefined,false)],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download=selected.name+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
render();
