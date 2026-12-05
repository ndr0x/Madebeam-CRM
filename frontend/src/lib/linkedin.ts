/** Only validated member URLs are opened directly; a name search is a fallback, not an inferred profile match. */
export function normalizeLinkedInProfileUrl(value:string):string|null {
 const raw=value.trim();
 if(!raw)return '';
 try {
  const url=new URL(/^https?:\/\//i.test(raw)?raw:`https://${raw}`);
  if(url.protocol!=='https:'||!['linkedin.com','www.linkedin.com'].includes(url.hostname.toLowerCase()))return null;
  if(!/^\/(in|pub)\/[^/]+/i.test(url.pathname))return null;
  return `https://www.linkedin.com${url.pathname.replace(/\/$/,'')}`;
 }catch{return null;}
}
export function linkedInPersonSearchUrl(name:string,company:string):string {
 return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${name} ${company}`.trim())}`;
}
