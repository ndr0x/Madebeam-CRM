import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {companyDirectory,inferLocation,countryEmoji,countryName,localTime,operationalSummary,buildRecordSummaries} from '../src/lib/records.ts';
import {demoContacts} from '../src/data/demo.ts';
import {STARTER_SEQUENCES,enrollContact} from '../src/lib/sequences.ts';
const source=path=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');
const people=[{...demoContacts[1],id:'a',company:'Alpha Agency',city:'New York, NY',countryCode:undefined,timeZone:undefined},
{...demoContacts[2],id:'b',company:'alpha agency',city:'New York, NY',countryCode:undefined,timeZone:undefined},
{...demoContacts[3],id:'c',company:'Beta Agency',city:'Seattle, WA',countryCode:undefined,timeZone:undefined}];
const standalone={id:'comp-x',name:'New Studio',domain:'new.studio',city:'London',countryCode:'GB',timeZone:'Europe/London',tier:'A',createdAt:'2026-11-18T00:00:00Z'};
const companies=companyDirectory(people,[standalone]);
assert.equal(companies.length,3,'case-insensitive account normalization');
assert.equal(companies.find(c=>c.key==='alpha agency').people.length,2);
assert.equal(companies.find(c=>c.key==='new studio').people.length,0,'company without person is legitimate');
assert.equal(companies.find(c=>c.key==='new studio').timeZone,'Europe/London');
assert.equal(inferLocation('New York, NY').countryCode,'US');
assert.equal(inferLocation('New York, NY').timeZone,'America/New_York');
assert.equal(inferLocation('Seattle, WA').timeZone,'America/Los_Angeles');
assert.equal(inferLocation('London, UK').countryCode,'GB');
assert.equal(inferLocation('Vancouver, BC').countryCode,'CA');
assert.equal(inferLocation('Toronto, Canada').countryCode,'CA');
assert.equal(inferLocation('Unknown', 'US').timeZone,'','never guess US city zone from country alone');
assert.equal(inferLocation('Unknown', 'US','America/Chicago').timeZone,'America/Chicago');
assert.equal(countryEmoji('AU'),'🇦🇺');
assert.equal(countryName('CA'),'Canada');
const date=new Date('2026-11-19T17:00:00.000Z');
assert.equal(localTime(date,'America/New_York'),'12:00 PM');
assert.equal(localTime(date,'Europe/London'),'5:00 PM');
assert.equal(localTime(date,'Bad/Zone'),null);
assert.equal(localTime(date,''),null);
const activities=[
 {id:'one',contactId:'a',type:'call',time:'2026-11-17T17:00:00Z',title:'Call',detail:''},
 {id:'two',contactId:'b',type:'call',time:'2026-11-18T17:00:00Z',title:'Call',detail:''},
 {id:'three',contactId:'',accountName:'Alpha Agency',type:'note',time:'2026-11-19T19:00:00Z',title:'Internal account note',detail:''},
 {id:'four',contactId:'a',type:'task',time:'2026-11-19T21:00:00Z',title:'Task created',detail:''},
 {id:'five',contactId:'',accountName:'Alpha Agency',type:'preview',time:'2026-11-19T18:00:00Z',title:'Preview sent',detail:''},
];
const tasks=[{id:'t1',contactId:'a',title:'Callback tomorrow',due:'2026-11-20',done:false},{id:'t2',contactId:'b',title:'Already completed',due:'2026-11-19',done:true}];
const full=operationalSummary(['a','b'],'Alpha Agency',activities,tasks,[],[],[]);
assert.equal(full.lastTouch,'2026-11-19T18:00:00Z','account touches include account-only previews');
assert.equal(full.next?.title,'Callback tomorrow');
const person=operationalSummary(['a'],'Alpha Agency',activities,tasks,[],[],[],false);
assert.equal(person.lastTouch,'2026-11-17T17:00:00Z','company-only interactions not attributed to all people');
assert.equal(person.next?.source,'task');
const other=operationalSummary(['b'],'Alpha Agency',activities,tasks,[],[],[],false);
assert.equal(other.lastTouch,'2026-11-18T17:00:00Z');
assert.equal(other.next,null,'completed tasks are excluded');
const enroll=enrollContact(STARTER_SEQUENCES[0],people[0],[],'2026-11-19T18:00:00.000Z');
const sequenced=operationalSummary(['a'],'Alpha Agency',activities,[],[],[enroll],STARTER_SEQUENCES,false);
assert.equal(sequenced.next?.source,'sequence');
assert.equal(sequenced.next?.due,'2026-11-19');
const indexes=buildRecordSummaries(people,companies,activities,tasks,[],[enroll],STARTER_SEQUENCES);
assert.deepEqual(indexes.perPerson.get('a'),operationalSummary(['a'],'Alpha Agency',activities,tasks,[],[enroll],STARTER_SEQUENCES,false));
assert.equal(indexes.perCompany.get('alpha agency').lastTouch,'2026-11-19T18:00:00Z');
assert.equal(indexes.perPerson.get('b').lastTouch,'2026-11-18T17:00:00Z');
const opportunity={contactId:'a',nextAction:'Review pilot',nextActionDate:'2026-11-20',stage:'Qualified'};
assert.equal(operationalSummary(['a'],'Alpha Agency',[],[],[opportunity],[],[],false).next?.source,'opportunity');
assert.match(source('src/App.tsx'),/label:'Records'/);
assert.match(source('src/App.tsx'),/page==='accounts'&&<RecordsPage/);
assert.match(source('src/screens/Records.tsx'),/Companies \$\{companies.length\}/);
assert.match(source('src/screens/Records.tsx'),/People \$\{contacts.length\}/);
assert.match(source('src/screens/Records.tsx'),/Local time/);
assert.match(source('src/screens/Records.tsx'),/Last touch/);
assert.match(source('src/screens/Records.tsx'),/Next step/);
assert.match(source('src/screens/Records.tsx'),/Next date/);
assert.match(source('src/screens/Records.tsx'),/CountryFlag/);
assert.match(source('src/screens/RecordDetail.tsx'),/record-overview-assignees/);
assert.match(source('src/screens/RecordDetail.tsx'),/EmptyCompanyDetail/);
for(const c of ['us','gb','ca']){const flag=source(`src/assets/flags/${c}.svg`);assert.match(flag,/<svg/);assert.match(flag,/#D9383E/)}
console.log('PASS 38 Records v0.17 grouping, location, clock, touch history, next action, flags, navigation and detail assertions');
