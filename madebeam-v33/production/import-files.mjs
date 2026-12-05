const fail=(message)=>Object.assign(Error(message),{status:503});
const validKey=key=>/^v33\/import-previews\/[0-9a-f-]{36}\.csv$/i.test(String(key||''));
export async function offloadPreview(env,job){if(!env?.BUCKET)throw fail('Private import storage is not configured');job.csvKey='v33/import-previews/'+job.id+'.csv';await env.BUCKET.put(job.csvKey,job.csv,{httpMetadata:{contentType:'text/csv; charset=utf-8'}});delete job.csv;}
export async function loadPreview(env,job){if(typeof job.csv==='string')return;if(!validKey(job.csvKey))throw fail('Import preview file is unavailable. Upload the CSV again.');const object=await env.BUCKET?.get(job.csvKey);if(!object)throw fail('Import preview file expired or is unavailable. Upload the CSV again.');job.csv=new TextDecoder().decode(await object.arrayBuffer());}
export async function discardPreview(env,job){if(validKey(job.csvKey)){try{await env.BUCKET?.delete(job.csvKey);}catch{/* An orphan cannot be read through application routes; metadata expiry still applies. */}}}
export async function prunePreviews(env,previous,next){const keep=new Set(next.map(j=>j.id));for(const job of previous)if(!keep.has(job.id))await discardPreview(env,job);}
