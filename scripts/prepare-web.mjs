import fs from 'node:fs/promises';
import path from 'node:path';
// public/ is generated. web/ remains the authored, buildless CRM source.
const target=path.resolve('public');
if(target!==path.join(process.cwd(),'public'))throw Error('Unexpected public path');
await fs.mkdir(target,{recursive:true});
await fs.cp('madebeam-v33/public',target,{recursive:true,filter:source=>!['voice-client.js','voice-setup.html','beam-twilio-gateway.zip','TWILIO-VOICE-LICENSE.txt'].some(file=>source.endsWith(file))});
await fs.rm(path.join(target,'index.html'),{force:true});
await fs.rm(path.join(target,'component-gallery.html'),{force:true});
await fs.cp('frontend/dist/assets',path.join(target,'v0196','assets'),{recursive:true});
// The owner's licensed webfont is added only to the private staging build artifact.
if(process.env.MADEBEAM_PREVIEW_FONT){
 const font=await fs.readFile(process.env.MADEBEAM_PREVIEW_FONT);
 if(font.subarray(0,4).toString()!=='wOF2')throw Error('Expected the owned WOFF2 font.');
 await fs.mkdir(path.join(target,'fonts'),{recursive:true});
 await fs.writeFile(path.join(target,'fonts','PortSans-Regular.woff2'),font);
}
console.log('Prepared CRM assets. No runtime credentials are included.');
