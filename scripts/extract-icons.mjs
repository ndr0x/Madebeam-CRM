import fs from 'node:fs';
const inventory=JSON.parse(fs.readFileSync('../reference/linear-assets.json','utf8'));
const symbols=inventory.inlineSvgs.flatMap(x=>[...x.markup.matchAll(/<symbol\b[^>]*id="([^"]+)"[^>]*>[\s\S]*?<\/symbol>/g)].map(m=>({id:m[1],markup:m[0]})));
console.log('Observed symbol names:',symbols.map(x=>x.id).join(', '));
const wanted=['Project','Team','Calendar','Checklist','CurrentUser','Document','Email','Phone','Search','Filter','Settings','Label','Link','Home','Inbox','Archive','Status','Chart','People','Users','Globe','ArrowRight','Check','ChevronDown','Plus','Bolt','List','Priority','Layers','Attachment','Issue','Export','Import','Download','Star','Activity','View','Workflow','Comment','Created','CompletedDate','CreditCard','AiApp','Agent','Trash','Clock','CustomView','BarChart','Gears','World','Send','Folder','Dollar','Shield','Database','Mic','Headphones','Pause','Subscribe','Refresh','Favorite','IssueStatusTodo','IssueStatusDone','IssueStatusStarted'];
const seen=new Set();
const selected=symbols.filter(s=>{if(!wanted.includes(s.id)||seen.has(s.id))return false;seen.add(s.id);return true;});
fs.writeFileSync('dist/assets/linear-icons.svg','<svg xmlns="http://www.w3.org/2000/svg"><defs>'+selected.map(s=>s.markup).join('')+'</defs></svg>');
const direct={};
for(const svg of inventory.inlineSvgs){if(svg.markup.includes('<symbol'))continue; const cleaned=svg.markup.replace(/ class="[^"]*"| style="[^"]*"/g,'').replace(/fill="lch\([^"]*\)"/g,'fill="currentColor"'); direct[svg.name]=cleaned;}
fs.writeFileSync('docs/linear-observed-icons.json',JSON.stringify(direct,null,2));
console.log('Selected:',selected.map(s=>s.id).join(', '));
