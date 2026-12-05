import type { MeddicAssessment } from '../lib/meddic';
export type Tier = 'A'|'B'|'C';
export type ContactStatus = 'Ready'|'Needs review'|'Do not call';
export type Contact = {
 id: string; name: string; role: string; company: string; domain: string; companyId?: string;
 phone: string; email: string; website: string; city: string; tier: Tier;
 status: ContactStatus; initials: string; avatar: string; brandColor: string;
 signal: string; pain: string; lastTouch: string; batch: string; notes: string;
 industry?: string; buyerStage?: string; linkedin?: string; countryCode?: string; timeZone?: string;
 simulationReady?: boolean;
};
export type Activity = { id: string; contactId: string; type: 'call'|'note'|'task'|'preview'|'opportunity'; title: string; detail: string; time: string; companyId?: string; accountName?: string; outcome?: string; connected?: boolean; decisionMaker?: boolean; dispositionId?: string; qualification?: 'qualified'|'unqualified'; };
export type TaskPriority = 'Urgent'|'High'|'Medium'|'Low';
export type Task = { id: string; contactId: string; title: string; due: string; done: boolean; companyId?: string; accountName?: string; priority?: TaskPriority; };
export type Opportunity = { id: string; contactId: string; companyId?: string; name: string; revenueType: 'Pilot'|'Retainer'; amount: number; stage: string; closeDate: string; nextAction: string; nextActionDate: string; owner?: string; blocker?: string; stageChangedAt?: string; stageHistory?: {stage:string; time:string; label:string}[]; qualifiedRequirements?: {decisionMaker:boolean;nextStep:boolean;evidence:boolean}; meddic?: MeddicAssessment; };

// All names, conversations, account context, deal records and phone numbers are fictional demo data.
// Photos are public stock-image URLs. Photos do not portray the named fictional contacts.
export const demoContacts: Contact[] = [
 {id:'c1',name:'Eric Glyman',role:'Chief executive officer',company:'Ramp',domain:'ramp.com',phone:'+1 (415) 555-0112',email:'eric@example.com',website:'ramp.com',city:'New York, NY',tier:'A',status:'Ready',initials:'EG',avatar:'https://images.pexels.com/photos/614810/pexels-photo-614810.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#dfff00',signal:'Recent paid media expansion across product lines',pain:'Additional landing-page production ahead of a launch',lastTouch:'Not contacted',batch:'Agency expansion',notes:'Demo data. Validate whether this account fits the agency ICP before any real outreach.'},
 {id:'c2',name:'Maya Bennett',role:'VP of performance',company:'Velocity Partners',domain:'velocitypartners.com',phone:'+1 (212) 555-0189',email:'maya@example.com',website:'velocitypartners.com',city:'New York, NY',tier:'A',status:'Ready',initials:'MB',avatar:'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#272727',signal:'Hiring for paid media and conversion roles',pain:'Campaign queues move faster than available design capacity',lastTouch:'Yesterday',batch:'Agency expansion',notes:'Ask how post-click delivery is currently handled.'},
 {id:'c3',name:'Michael Truett',role:'Head of client services',company:'Cursor',domain:'cursor.com',phone:'+1 (646) 555-0148',email:'michael@example.com',website:'cursor.com',city:'Brooklyn, NY',tier:'B',status:'Needs review',initials:'MT',avatar:'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#202020',signal:'New campaign workflow introduced',pain:'Internal handoffs and quality checks',lastTouch:'3 days ago',batch:'Agency expansion',notes:'Demo only. Confirm role and company relationship.'},
 {id:'c4',name:'Dan Anisse',role:'Founder',company:'Relume',domain:'relume.io',phone:'+1 (312) 555-0124',email:'dan@example.com',website:'relume.io',city:'Chicago, IL',tier:'B',status:'Ready',initials:'DA',avatar:'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#ec6df5',signal:'New conversion-focused service offer',pain:'Need to handle page variants without more review overhead',lastTouch:'Last week',batch:'Conversion services',notes:''},
 {id:'c5',name:'Olivia Parker',role:'Director of paid media',company:'Directive',domain:'directiveconsulting.com',phone:'+1 (206) 555-0165',email:'olivia@example.com',website:'directiveconsulting.com',city:'Seattle, WA',tier:'A',status:'Ready',initials:'OP',avatar:'https://images.pexels.com/photos/415829/pexels-photo-415829.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#2563eb',signal:'Multiple product-specific paid campaigns',pain:'Post-click experimentation throughput',lastTouch:'Not contacted',batch:'Agency expansion',notes:'Ask what happens when a client asks for another page version.'},
 {id:'c6',name:'Jordan Lee',role:'Chief operating officer',company:'NoGood',domain:'nogood.io',phone:'+1 (332) 555-0120',email:'jordan@example.com',website:'nogood.io',city:'New York, NY',tier:'A',status:'Ready',initials:'JL',avatar:'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#f5df50',signal:'New client wins in demand generation',pain:'Predictable QA and turnaround when launch volume spikes',lastTouch:'Monday',batch:'Agency expansion',notes:''},
 {id:'c7',name:'Sophia Greene',role:'VP of growth',company:'Refine Labs',domain:'refinelabs.com',phone:'+1 (617) 555-0191',email:'sophia@example.com',website:'refinelabs.com',city:'Boston, MA',tier:'B',status:'Do not call',initials:'SG',avatar:'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#4230a2',signal:'Paid strategy content published',pain:'Unknown',lastTouch:'Opted out',batch:'Conversion services',notes:'Do not call. This status is respected by the dialer.'},
 {id:'c8',name:'Noah Adams',role:'Founder',company:'KlientBoost',domain:'klientboost.com',phone:'+1 (949) 555-0196',email:'noah@example.com',website:'klientboost.com',city:'Costa Mesa, CA',tier:'C',status:'Ready',initials:'NA',avatar:'https://images.pexels.com/photos/91227/pexels-photo-91227.jpeg?auto=compress&cs=tinysrgb&w=256',brandColor:'#111111',signal:'Active paid acquisition service offering',pain:'Need discovery',lastTouch:'Not contacted',batch:'New agency research',notes:''}
];
export const seedActivity: Activity[] = [
 {id:'a1',contactId:'c2',type:'call',title:'Connected with Maya Bennett',detail:'Campaign launches are increasing; send a preview of one landing-page direction.',time:'2026-11-12T16:30:00',outcome:'Connected · Relevant',connected:true,decisionMaker:true,dispositionId:'connected'},
 {id:'a2',contactId:'c2',type:'task',title:'Follow-up arranged',detail:'Send the 12-hour Post-Click Preview outline.',time:'2026-11-12T16:38:00'},
 {id:'a3',contactId:'c6',type:'note',title:'Account brief updated',detail:'Possible production overflow around launch peaks.',time:'2026-11-11T17:00:00'},
];
export const seedTasks: Task[] = [
 {id:'t1',contactId:'c2',title:'Send post-click preview outline',due:'2026-11-13',done:false,priority:'High'},
 {id:'t2',contactId:'c6',title:'Research launch-related production demand',due:'2026-11-16',done:false,priority:'Urgent'},
 {id:'t3',contactId:'c4',title:'Review site experience before call',due:'2026-11-17',done:false,priority:'Medium'},
];
export const seedOpportunities: Opportunity[] = [
 {id:'o1',contactId:'c2',name:'Campaign production pilot',revenueType:'Pilot',amount:1800,stage:'Qualified',closeDate:'2026-11-27',nextAction:'Send preview scope',nextActionDate:'2026-11-13'},
 {id:'o2',contactId:'c6',name:'Ongoing post-click production',revenueType:'Retainer',amount:5000,stage:'Discovery',closeDate:'2026-12-10',nextAction:'Confirm monthly campaign volume',nextActionDate:'2026-11-16'}
];
// Product-approved opportunity pipeline. Older stage values remain visible in legacy columns until manually updated.
export const stages = ['Qualified','Discovery call','Preview','Pilot','Retainer','Won','Lost'];
export const dispositions = [
 {id:'connected',label:'Connected · Relevant',detail:'Had a substantive conversation',kind:'success'},
 {id:'preview',label:'Preview accepted',detail:'Prospect agreed to review a sample',kind:'success'},
 {id:'meeting',label:'Meeting booked',detail:'Time and next step confirmed',kind:'success'},
 {id:'no-answer',label:'No answer',detail:'No live conversation',kind:'neutral'},
 {id:'voicemail',label:'Voicemail',detail:'Message left',kind:'neutral'},
 {id:'gatekeeper',label:'Gatekeeper',detail:'Did not reach decision-maker',kind:'neutral'},
 {id:'not-now',label:'Not a priority',detail:'Revisit at a better time',kind:'neutral'},
 {id:'not-fit',label:'Not a fit',detail:'Do not advance this account',kind:'neutral'},
 {id:'dnc',label:'Do not call',detail:'Remove from callable pool',kind:'warning'},
];
