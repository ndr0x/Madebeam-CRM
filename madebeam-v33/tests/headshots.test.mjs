import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedinKey, imageUrl, lookupApolloHeadshot} from '../src/headshots.mjs';
const url='https://www.linkedin.com/in/jane-doe-123/';
test('accepts only person LinkedIn profile URLs',()=>{
 assert.equal(linkedinKey(url),'linkedin.com/in/jane-doe-123');
 assert.equal(linkedinKey('https://www.linkedin.com/company/madebeam'),'');
 assert.equal(linkedinKey('https://evil.com/in/jane-doe-123'),'');
 assert.equal(linkedinKey('http://www.linkedin.com/in/jane-doe-123'),'');
});
test('requires a direct HTTPS image, not a LinkedIn profile page',()=>{
 assert.equal(imageUrl('https://cdn.example.org/face.jpg'),'https://cdn.example.org/face.jpg');
 assert.equal(imageUrl(url),'');
 assert.equal(imageUrl('http://cdn.example.org/face.jpg'),'');
});
test('looks up photos with verified LinkedIn profile match',async()=>{
 let seen='';
 const photo=await lookupApolloHeadshot({apiKey:'test-only',linkedinUrl:url,name:'Jane Doe',fetchImpl:async (target,opts)=>{
  seen=String(target);assert.equal(opts.headers['x-api-key'],'test-only');
  return {ok:true,json:async()=>({person:{linkedin_url:url,match_confidence:'high',photo_url:'https://images.example.com/face.png'}})};
 }});
 assert.match(seen,/linkedin_url=/);
 assert.equal(photo.photoUrl,'https://images.example.com/face.png');
});
test('refuses incorrect identity, low confidence, and missing photos',async()=>{
 for(const person of [
  {linkedin_url:'https://www.linkedin.com/in/someone-else',match_confidence:'high',photo_url:'https://images.example.com/face.png'},
  {linkedin_url:url,match_confidence:'low',photo_url:'https://images.example.com/face.png'},
  {linkedin_url:url,match_confidence:'high',photo_url:null},
 ]) await assert.rejects(lookupApolloHeadshot({apiKey:'test-only',linkedinUrl:url,fetchImpl:async()=>({ok:true,json:async()=>({person})})}));
});
test('does not call external services without a configured key',async()=>{
 let called=false;
 await assert.rejects(lookupApolloHeadshot({linkedinUrl:url,fetchImpl:async()=>{called=true}}));
 assert.equal(called,false);
});
