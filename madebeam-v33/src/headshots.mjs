// Approved third-party enrichment, not a LinkedIn scraper.
export function linkedinKey(value) {
  try {
    const u = new URL(String(value || '').trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const matched = /^\/in\/([a-z0-9_-]+)\/?$/i.exec(u.pathname);
    if (u.protocol !== 'https:' || host !== 'linkedin.com' || !matched) return '';
    return `linkedin.com/in/${matched[1].toLowerCase()}`;
  } catch { return ''; }
}

export function imageUrl(value) {
  try {
    const u = new URL(String(value || '').trim());
    if (u.protocol !== 'https:' || !u.hostname || /(^|\.)linkedin\.com$/i.test(u.hostname)) return '';
    return u.toString();
  } catch { return ''; }
}

export async function lookupApolloHeadshot({apiKey, linkedinUrl, name, fetchImpl = fetch}) {
  const key = linkedinKey(linkedinUrl);
  if (!key) throw Object.assign(new Error('A valid LinkedIn person URL is required.'), {status: 422});
  if (!apiKey) throw Object.assign(new Error('Apollo headshot lookup is not configured.'), {status: 503});
  const url = new URL('https://api.apollo.io/api/v1/people/match');
  url.searchParams.set('linkedin_url', `https://www.${key}`);
  if (name) url.searchParams.set('name', String(name).slice(0, 180));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  let resp;
  try {
    resp = await fetchImpl(url, {method: 'POST', headers: {'x-api-key': apiKey, accept: 'application/json', 'content-type': 'application/json'}, signal: controller.signal});
  } catch {
    throw Object.assign(new Error('Apollo enrichment is temporarily unreachable.'), {status: 502});
  } finally { clearTimeout(timeout); }
  if (!resp.ok) {
    if (resp.status === 401 || resp.status === 403) throw Object.assign(new Error('Apollo rejected the configured API key or permissions.'), {status: 502});
    if (resp.status === 429) throw Object.assign(new Error('Apollo rate limit reached; try again later.'), {status: 429});
    throw Object.assign(new Error('Apollo headshot lookup failed.'), {status: 502});
  }
  let data;
  try { data = await resp.json(); } catch { throw Object.assign(new Error('Invalid enrichment response.'), {status: 502}); }
  const person = data?.person;
  if (!person || linkedinKey(person.linkedin_url) !== key) {
    throw Object.assign(new Error('No verified headshot was returned for this LinkedIn profile.'), {status: 404});
  }
  if (!['high', 'medium'].includes(String(person.match_confidence || '').toLowerCase())) {
    throw Object.assign(new Error('The profile match is too uncertain to assign a photo.'), {status: 409});
  }
  const photoUrl = imageUrl(person.photo_url);
  if (!photoUrl) throw Object.assign(new Error('No available headshot for this LinkedIn profile.'), {status: 404});
  return {linkedinUrl: `https://www.${key}`, photoUrl, source: 'apollo'};
}
