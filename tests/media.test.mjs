import test from 'node:test';
import assert from 'node:assert/strict';
import {publicUrl,linkedinProfile,accountMedia,personMedia,profilePhoto,captureLinkedinPhoto,mediaAvatar} from '../web/media.js';
import {csvContacts,parseCSV,validateBackup} from '../web/core.js';
import {createSeed} from '../web/data.js';

test('Account URLs normalize to the public HTTPS origin and preserve a domain-specific favicon source',()=>{
  const media=accountMedia('https://www.github.com/team?token=unneeded#section');
  assert.equal(media.website,'https://www.github.com/');assert.match(media.faviconUrl,/domain=www.github.com&sz=64/);assert.doesNotMatch(media.faviconUrl,/token|section/);
  assert.equal(publicUrl('github.com/path'),'https://github.com/');
  for(const url of ['javascript:alert(1)','https://user:password@example.com','http://localhost','http://127.0.0.1','https://intranet.local','https://example.com:8080'])assert.throws(()=>publicUrl(url));
});
test('LinkedIn capture accepts person profiles, strips tracking and rejects company and spoofed hosts',()=>{
  assert.equal(linkedinProfile('linkedin.com/in/wesbos/?trk=abc'),'https://www.linkedin.com/in/wesbos/');
  for(const value of ['https://linkedin.com.evil.example/in/wesbos','https://example.com/in/wesbos','https://linkedin.com/company/company','javascript:alert(1)'])assert.throws(()=>linkedinProfile(value));
});
test('Changing LinkedIn identity clears the previous photo; manual images take precedence',()=>{
  const old={linkedinUrl:'https://www.linkedin.com/in/first/',capturedPhotoUrl:'https://media.licdn.com/profile-displayphoto-first.jpg',photoSource:'linkedin-preview',photoLookupState:'captured'};
  const next=personMedia({linkedinUrl:'linkedin.com/in/second'},old);assert.equal(next.capturedPhotoUrl,'');assert.equal(next.photoLookupState,'pending');
  const same=personMedia({linkedinUrl:old.linkedinUrl},old);assert.equal(same.capturedPhotoUrl,old.capturedPhotoUrl);
  const manual=personMedia({linkedinUrl:old.linkedinUrl,photoUrl:'https://example.com/portrait.png'},old);assert.equal(manual.photoSource,'manual');assert.equal(manual.capturedPhotoUrl,'');
});
test('Public photo resolver rejects generic logos and handles unavailable/rate-limited responses without inventing a photo',async()=>{
  const url='https://media.licdn.com/dms/image/v2/abc/profile-displayphoto-shrink_200_200/test.jpg';
  assert.equal(profilePhoto({status:'success',data:{photo:{url}}}),url);
  assert.equal(profilePhoto({status:'success',data:{photo:{url:'https://static.licdn.com/sc/h/linkedin-logo.png'}}}),'');
  assert.equal(profilePhoto({status:'success',data:{image:{url:'https://evil.example/portrait.png'}}}),'');
  let received;
  const result=await captureLinkedinPhoto('linkedin.com/in/example',{fetcher:async(request,options)=>{received={request,options};return {ok:true,status:200,json:async()=>({status:'success',data:{photo:{url}}})};}});
  assert.equal(result.state,'captured');assert.equal(received.request.hostname,'api.microlink.io');assert.equal(received.options.credentials,'omit');assert.equal(received.request.searchParams.get('url'),'https://www.linkedin.com/in/example/');
  const limited=await captureLinkedinPhoto('linkedin.com/in/example',{fetcher:async()=>({status:429})});assert.deepEqual(limited,{url:'',state:'rate-limited'});
});
test('CSV media columns and extended backup records round-trip while older backups remain valid',()=>{
  const imported=csvContacts(parseCSV('Name,Company,Website,LinkedIn URL,Photo URL\nTest Person,Example,https://example.com,https://linkedin.com/in/example,https://example.com/picture.jpg'),[]).contacts[0];
  assert.equal(imported.companyWebsite,'https://example.com');assert.equal(imported.linkedinUrl,'https://linkedin.com/in/example');assert.equal(imported.photoUrl,'https://example.com/picture.jpg');
  const data=createSeed();assert.doesNotThrow(()=>validateBackup({schema:1,data}));data.accounts=[{id:'a-test',name:'Example',...accountMedia('example.com')}];Object.assign(data.people[0],personMedia(imported));
  const restored=validateBackup(JSON.parse(JSON.stringify({schema:1,data})));assert.equal(restored.accounts[0].website,'https://example.com/');assert.equal(restored.people[0].photoUrl,'https://example.com/picture.jpg');
  restored.people[0].linkedinUrl='javascript:alert(1)';assert.throws(()=>validateBackup({schema:1,data:restored}),/Invalid contact/);
});
test('Avatar markup escapes record content and never renders unsafe image schemes',()=>{
  const html=mediaAvatar({name:'<script> Person',photoUrl:'javascript:alert(1)'});assert.doesNotMatch(html,/<script>|<img/);assert.match(html,/avatar-fallback/);
  assert.match(mediaAvatar({name:'Person',photoUrl:'https://example.com/photo.jpg'}),/referrerpolicy="no-referrer"/);
});
