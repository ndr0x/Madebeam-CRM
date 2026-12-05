import fs from 'node:fs';
import {ICONS as previous} from '../dist/icons.js';
const names={people:'members',company:'workspace',lists:'list-view',sequence:'send',tasks:'checklist',deals:'goal',calls:'phone',analytics:'chart-bar',settings:'settings',home:'activity',search:'search',mail:'mail',phone:'phone',note:'document',clock:'history',world:'globe',star:'bookmark',label:'label',database:'database',mic:'microphone',headphones:'headphones',shield:'security',folder:'folder',calendar:'calendar',link:'link',bolt:'split-right',send:'send',refresh:'refresh',trash:'delete',user:'profile',checklist:'checklist',design:'appearance',inbox:'inbox',plus:'add',close:'close',chevron:null,right:null,left:null,filter:'filter',display:'preferences',menu:'menu',download:'download',upload:'upload',check:'check',more:'more',arrow:'arrow-right',sort:'sort',board:'board',list:'list-view',pause:'pause',play:'play',stop:'stop',edit:'edit',collapse:'sidebar',external:'external-link',grid:'grid-view',sidebar:'sidebar',bell:'notifications',history:'history',attachment:'attachment',return:'arrow-right',book:'knowledge',spark:'ai-spark',chevrons:null,image:'image',location:'map-pin',copy:'copy',volume:'volume',mute:'volume-off',split:'split-right'};
const icons={};
for(const [semantic,name] of Object.entries(names)){
  if(!name){icons[semantic]=previous[semantic];continue;}
  const svg=fs.readFileSync(`assets/custom-icons/${name}.svg`,'utf8');
  if(/<\s*(script|foreignObject|image|use|style|iframe)|\son\w+\s*=|(?:href|url\s*\()/i.test(svg))throw Error('Unexpected active SVG content: '+name);
  icons[semantic]=svg.replace(/^[\s\S]*?<svg\b[^>]*>/,'').replace(/<\/svg>[\s\S]*$/,'').trim();
}
fs.writeFileSync('dist/icons.js','// Custom icon family v4 supplied by the user. Four directional chevrons retain Iconoir artwork.\nexport const ICONS='+JSON.stringify(icons,null,2)+';\nexport const ICON_NAMES='+JSON.stringify(Object.fromEntries(Object.entries(names).map(([key,name])=>[key,name?'custom/'+name:'iconoir/'+key])),null,2)+';\n');
console.log(`${Object.values(names).filter(Boolean).length} semantic icons now use the supplied custom family.`);
