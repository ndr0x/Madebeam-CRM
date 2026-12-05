import {build} from 'esbuild';
import fs from 'node:fs/promises';
await build({entryPoints:['web/telnyx-client.js'],outfile:'web/voice-bundle.js',bundle:true,format:'esm',platform:'browser',target:['es2022'],minify:true,legalComments:'linked'});
await fs.access('web/assets/TELNYX-VOICE-LICENSE.txt');
console.log('Built the Telnyx browser SDK bundle. No account credentials included.');
