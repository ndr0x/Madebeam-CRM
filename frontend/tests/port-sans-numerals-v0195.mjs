import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

function cssFiles(dir){
 const paths=[];
 for(const ent of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,ent.name);
  if(ent.isDirectory())paths.push(...cssFiles(path));
  else if(ent.name.endsWith('.css'))paths.push(path);
 }
 return paths;
}
const files=cssFiles('src');
let proportional=0;
for(const file of files){
 const css=readFileSync(file,'utf8');
 assert.doesNotMatch(css,/font-variant-numeric\s*:\s*tabular-nums\b/,`${file} still activates tabular numerals`);
 proportional+=(css.match(/font-variant-numeric\s*:\s*proportional-nums\b/g)||[]).length;
}
assert.equal(proportional,18,'Expected all 18 legacy tabular declarations converted to proportional forms');
const globalCss=readFileSync('src/index.css','utf8');
assert.match(globalCss,/font-family:\s*'Port Sans'/);
console.log('PASS v0.19.5: 18 live CSS numeric styles use native proportional Port Sans numerals, not alternate tabular forms.');
