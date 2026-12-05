import {drawing,line,circle,dot,solidHandset,microphone,badgeBody} from './geometry.mjs';
export const groups={
  'Workspace and records':'home people person company list sequence task calendar deal analytics settings note mail history',
  'Actions and navigation':'search add close check more edit copy delete download upload external-link link filter sort view-options board grid sidebar chevron-down chevron-up chevron-left chevron-right arrow-right sort-direction',
  'Properties and utilities':'clock globe location label favorite image appearance database shield storage',
  Calling:'phone parallel-dialer call-queue call-script call-outgoing call-ringing call-connected call-end call-no-answer voicemail call-busy call-failed call-canceled call-not-interested call-dnc microphone microphone-off headphones dialpad call-wrap-up',
  'Themes and supporting states':'theme-light theme-dark theme-system play pause stop calendar-check focus task-complete overdue backup restore'
};
// IDs pin the exact recorded variant, rather than selecting by an ambiguous label.
export const exact={
  home:'fe372ae00fae',people:'9672239d017b',person:'17ef76062601',company:'df83f65b8036',list:'1983d11c087c',sequence:'870118c04da4',task:'b50f26b81dc6','task-complete':'ab8abe76d2dc',calendar:'9ce0f02fa44c',deal:'bc20d592242b',analytics:'6f63d407ab0f',settings:'3ba416e455a3',note:'bd33b7f47def',mail:'47f4f6dda695',history:'6daf651bcea8',
  search:'a3ea70c29d72',add:'1f4cd44aeab6',close:'0947a4bcaab9',check:'f5ab948cb698',more:'0e96378743a0',edit:'8e782d175854',copy:'74ca73bfcc86',delete:'80b14a4bf7d2',download:'ea1baa852f61',upload:'87781b2a4271','external-link':'b32a4295f19a',link:'e8edcb02aeba',filter:'2382860470a9',sort:'9306119bc75b','view-options':'40c0cec835f2',board:'8ac39b79707a','chevron-down':'b7a4b7e209b6','chevron-left':'309bcdadc720','chevron-right':'4bfb0b85142a','sort-direction':'5e7ba40b8140',
  clock:'5b9685aaae40',globe:'3de3c936cf51',label:'cdf4a1f374a8',favorite:'72447fde1c3c',image:'309ddc6e5033',headphones:'d14164a2d979','theme-system':'aeaf5bbf8f59',play:'55d2bbf48d9e',focus:'b7e06b5e89a8'
};
export const derivedSources={sidebar:'0c11cbb761e5'};
export const aliases={
  lists:'list',tasks:'task',deals:'deal',calls:'phone',user:'person',world:'globe',star:'favorite',mic:'microphone',mute:'microphone-off',trash:'delete',design:'appearance',plus:'add',chevron:'chevron-down',right:'chevron-right',left:'chevron-left',display:'view-options',arrow:'arrow-right',collapse:'sidebar',external:'external-link',chevrons:'chevron-up',split:'parallel-dialer',checklist:'task',send:'sequence',return:'arrow-right',bolt:'parallel-dialer',
  'light-theme':'theme-light','dark-theme':'theme-dark','system-theme':'theme-system','calendar-confirmed':'calendar-check','end-call':'call-end',ringing:'call-ringing',connected:'call-connected','no-answer':'call-no-answer',busy:'call-busy',failed:'call-failed',canceled:'call-canceled','do-not-call':'call-dnc','wrap-up':'call-wrap-up',
};
export const reviewNames='home people company sequence task calendar deal search phone parallel-dialer call-end microphone-off voicemail call-dnc call-script call-wrap-up'.split(' ');
export const revisionNames='phone parallel-dialer call-end call-outgoing call-ringing call-connected call-no-answer call-busy call-failed call-canceled call-not-interested call-dnc call-queue call-script grid task task-complete external-link'.split(' ');
const phone=[{raw:`<path data-part="handset" d="${solidHandset}"/>`}];
const addPhone=parts=>drawing([...phone,...parts]);
const dataShape=[line('M2.5 3.25C2.5 1.25 13.5 1.25 13.5 3.25C13.5 5.25 2.5 5.25 2.5 3.25ZM2.5 3.25V12.25C2.5 14.7 13.5 14.7 13.5 12.25V3.25M2.5 7.75C2.5 10.2 13.5 10.2 13.5 7.75')];
export function customDefinitions(ref){
  const output={};const put=(name,parts,meaning)=>output[name]={...drawing(parts),kind:'custom',meaning};
  put('phone',phone,'Telephone calls; power dialer and call actions');
  put('grid',[
    line('M3.25 2H5.25Q6.5 2 6.5 3.25V5.25Q6.5 6.5 5.25 6.5H3.25Q2 6.5 2 5.25V3.25Q2 2 3.25 2Z'),
    line('M10.75 2H12.75Q14 2 14 3.25V5.25Q14 6.5 12.75 6.5H10.75Q9.5 6.5 9.5 5.25V3.25Q9.5 2 10.75 2Z'),
    line('M3.25 9.5H5.25Q6.5 9.5 6.5 10.75V12.75Q6.5 14 5.25 14H3.25Q2 14 2 12.75V10.75Q2 9.5 3.25 9.5Z'),
    line('M10.75 9.5H12.75Q14 9.5 14 10.75V12.75Q14 14 12.75 14H10.75Q9.5 14 9.5 12.75V10.75Q9.5 9.5 10.75 9.5Z')
  ],'Four equal softly rounded tiles for grid views');
  put('location',[line('M12.5 6.5C12.5 10 8 14.25 8 14.25C8 14.25 3.5 10 3.5 6.5C3.5 .15 12.5 .15 12.5 6.5Z'),circle(8,6,1.5)],'Geographic location');
  put('appearance',[circle(8,8,6),line('M8 2V14M8 4.5H10M8 7H11.75M8 9.5H11M8 12H9.5')],'Appearance and theme preferences');
  put('database',dataShape,'Workspace records and stored data');
  put('shield',[line('M8 1.75L13.75 4V7.5Q13.75 11.75 8 14.25Q2.25 11.75 2.25 7.5V4Z')],'Security and protected access');
  put('storage',[line('M3.75 2.25H12.25L14.25 10V12.25Q14.25 14.25 12.25 14.25H3.75Q1.75 14.25 1.75 12.25V10ZM1.75 10H14.25'),dot(11.75,12,.75),line('M4.25 12H8.25')],'Browser storage usage');
  put('parallel-dialer',[
    line('M8 1.75V3.5M3.65 5V3.5H12.35V5'),
    {raw:`<g data-part="parallel-handsets"><path transform="translate(.1 6) scale(.47)" d="${solidHandset}"/><path transform="translate(8.35 6) scale(.47)" d="${solidHandset}"/></g>`}
  ],'One calling session branching to two separate solid handsets');
  for(const [name,parts,meaning] of [
    ['call-outgoing',[line('M10.25 5.5L14.25 1.5M10.5 1.5H14.25V5.25')],'Call attempts and outbound calls'],
    ['call-ringing',[line('M10.5 2Q13.5 2.5 14 5.5M10.5 4Q11.5 4.2 12 5.5')],'Ringing or connecting'],
    ['call-connected',[line('M10 3.75L11.5 5.25L14.25 1.75')],'Connected conversation'],
    ['call-no-answer',[line('M10 3.5H14.25')],'No answer'],
    ['call-busy',[dot(10.25,3.5,.65),dot(12.25,3.5,.65),dot(14.25,3.5,.65)],'Busy destination'],
    ['call-failed',[line('M12.25 1.5V3.75'),dot(12.25,5.75,.75)],'Failed call'],
    ['call-canceled',[line('M10.25 1.75L14 5.5M14 1.75L10.25 5.5')],'Canceled call'],
    ['call-not-interested',[line('M10 2.25H14.25M10 4.5H12.25')],'Not interested disposition']
  ])output[name]={...addPhone(parts),kind:'custom',meaning};
  put('call-end',[{raw:'<path data-part="handset" d="M1.25 8.1C4.8 4.1 11.2 4.1 14.75 8.1V10.9C14.75 11.55 14.18 12.06 13.54 11.93L10.8 11.38C10.33 11.29 10 10.88 10 10.4V8.6C8.68 8.2 7.32 8.2 6 8.6V10.4C6 10.88 5.67 11.29 5.2 11.38L2.46 11.93C1.82 12.06 1.25 11.55 1.25 10.9Z"/>'}],'Solid horizontal receiver for ending a call');
  put('voicemail',[circle(4,7.5,2.25),circle(12,7.5,2.25),line('M4 9.75H12')],'Voicemail disposition');
  output['call-dnc']={...addPhone([circle(12.25,3.75,2),line('M10.85 5.15L13.65 2.35')]),kind:'custom',meaning:'Solid handset with prohibition badge; excluded contacts'};
  put('microphone',microphone,'Microphone enabled');
  put('microphone-off',[...microphone,line('M2 2L14 14')],'Microphone muted; not speaker volume');
  put('dialpad',Array.from({length:9},(_,i)=>dot(4+(i%3)*4,3.5+Math.floor(i/3)*4,.85)),'DTMF keypad');
  put('pause',[line('M5.5 3V13M10.5 3V13')],'Paused session or save and pause');
  put('stop',[line('M3.5 3.5H12.5V12.5H3.5Z')],'Stop calling session');
  put('theme-light',[circle(8,8,2.5),...['M8 1.5V3','M8 13V14.5','M1.5 8H3','M13 8H14.5','M3.4 3.4L4.4 4.4','M11.6 11.6L12.6 12.6','M3.4 12.6L4.4 11.6','M11.6 4.4L12.6 3.4'].map(line)],'Light colour theme');
  put('theme-dark',[line('M13.75 9.5C12.9 12.2 10.8 14 8 14C4.7 14 2 11.3 2 8C2 5.2 3.8 3.1 6.5 2.25C5 4.5 5.2 7.1 7 9C8.9 10.8 11.5 11 13.75 9.5Z')],'Dark colour theme');
  put('overdue',[circle(8,8,6),line('M8 4.25V8L10.25 9.25'),dot(13.25,2.5,1.25)],'Overdue tasks and deadlines');
  const derived=(name,body,editable,sourceIds,meaning)=>output[name]={body,editable,kind:'derived',sourceIds,meaning};
  derived('sidebar',`<g transform="translate(16 0) scale(-1 1)">${ref('sidebar').body}</g>`,null,[derivedSources.sidebar],'Mirrored sidebar menu with the narrow navigation panel on the left');
  derived('chevron-up',`<g transform="rotate(180 8 8)">${ref('chevron-down').body}</g>`,null,[exact['chevron-down']],'Expanded or upward direction');
  derived('arrow-right',`<g transform="rotate(90 8 8)">${ref('upload').body}</g>`,null,[exact.upload],'Continue or next');
  const check=drawing([line('M10 12L11.5 13.5L14.5 10')]);
  derived('calendar-check',badgeBody(ref('calendar').body,check.body,'calendar-check-cut'),null,[exact.calendar],'Confirmed or booked meeting');
  const miniPhone=drawing([{raw:`<path data-part="handset" transform="translate(8.8 8.8) scale(.45)" d="${solidHandset}"/>`}]);
  derived('call-queue',badgeBody(ref('list').body,miniPhone.body,'call-queue-cut'),null,[exact.list],'Calling queue and eligible contacts');
  derived('call-script',badgeBody(ref('note').body,miniPhone.body,'call-script-cut'),null,[exact.note],'Conversation guide and call script');
  derived('call-wrap-up',badgeBody(ref('note').body,check.body,'call-wrap-up-cut'),null,[exact.note],'Disposition and call wrap-up');
  const backupArrow=drawing([line('M10.25 12L12.25 10L14.25 12M12.25 10V14.5')]);
  derived('backup',badgeBody(output.database.body,backupArrow.body,'backup-cut'),null,[],'Export the complete workspace backup');
  const restoreArrow=drawing([line('M10.25 12L12.25 14L14.25 12M12.25 10V14')]);
  derived('restore',badgeBody(output.database.body,restoreArrow.body,'restore-cut'),null,[],'Restore records from a reviewed backup');
  for(const value of Object.values(output))if(!value.editable)value.editable=value.body;
  return output;
}
