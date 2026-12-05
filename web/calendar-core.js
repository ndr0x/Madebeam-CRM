export const EVENT_KINDS=['Meeting','Call','Follow-up','Focus'];
export const EVENT_COLORS={Meeting:'purple',Call:'teal','Follow-up':'amber',Focus:'rose'};
export const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
export function validDate(value){if(!DATE_RE.test(value||''))return false;const date=new Date(value+'T12:00:00Z');return !Number.isNaN(+date)&&date.toISOString().slice(0,10)===value;}
export function addDays(value,days){if(!validDate(value))throw Error('Invalid calendar date.');const date=new Date(value+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);}
export function monthStart(value){return value.slice(0,7)+'-01';}
export function shiftMonth(value,amount){const date=new Date(monthStart(value)+'T12:00:00Z');date.setUTCMonth(date.getUTCMonth()+amount);return date.toISOString().slice(0,10);}
export function weekStart(value,start=1){const day=new Date(value+'T12:00:00Z').getUTCDay();return addDays(value,-((day-start+7)%7));}
export function monthDates(value,start=1){const first=weekStart(monthStart(value),start);return Array.from({length:42},(_,i)=>addDays(first,i));}
export function todayIn(timeZone='Africa/Casablanca',now=new Date()){return dateTimeIn(now,timeZone).date;}
export function dateTimeIn(now,timeZone='Africa/Casablanca'){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));return{date:`${p.year}-${p.month}-${p.day}`,time:`${p.hour}:${p.minute}`};}
export function minuteOf(value){if(value==='24:00')return 1440;if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value||''))throw Error('Enter a valid time.');const [hour,minute]=value.split(':').map(Number);return hour*60+minute;}
export function timeOf(minute){const n=Math.max(0,Math.min(1440,minute));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
export function displayTime(value){if(!value)return '';const minute=minuteOf(value),hour=Math.floor(minute/60)%24;return `${hour%12||12}:${String(minute%60).padStart(2,'0')} ${hour<12?'AM':'PM'}`;}
export function normalizeEvent(value){
  if(!value||typeof value.title!=='string'||!value.title.trim()||value.title.length>200||!validDate(value.date))throw Error('Add an event title and valid date.');
  const allDay=Boolean(value.allDay),startTime=allDay?'':value.startTime||'09:00',endTime=allDay?'':value.endTime||'09:30';
  if(!allDay&&(minuteOf(startTime)>=1440||minuteOf(endTime)<=minuteOf(startTime)))throw Error('The end time must be after the start time.');
  if(value.id!==undefined&&(typeof value.id!=='string'||!value.id||value.id.length>200))throw Error('Invalid event identity.');
  if(value.personId!==undefined&&typeof value.personId!=='string')throw Error('Invalid event contact.');
  if(value.note!==undefined&&(typeof value.note!=='string'||value.note.length>10000))throw Error('Keep the event note under 10,000 characters.');
  return {...value,title:value.title.trim(),date:value.date,kind:EVENT_KINDS.includes(value.kind)?value.kind:'Meeting',allDay,startTime,endTime,personId:value.personId||'',note:value.note||'',status:['Planned','Done','Canceled'].includes(value.status)?value.status:'Planned',color:['gray','purple','teal','amber','rose','green','blue','pink','sky'].includes(value.color)?value.color:EVENT_COLORS[value.kind]||'purple'};
}
export function calendarItems(db,{kinds=EVENT_KINDS,includeCompleted=false}={}){
  const events=(db.events||[]).filter(event=>event.status!=='Canceled'&&(includeCompleted||event.status!=='Done')).map(event=>({...event,color:calendarTone(event),isTask:false}));
  const tasks=db.tasks.filter(task=>includeCompleted||!task.done).map(task=>({id:'task:'+task.id,taskId:task.id,isTask:true,title:task.title,date:task.due,kind:task.type==='Call'?'Call':'Follow-up',color:task.type==='Call'?'teal':'amber',allDay:true,startTime:'',endTime:'',personId:task.personId,status:task.done?'Done':'Planned',note:''}));
  return [...events,...tasks].filter(event=>kinds.includes(event.kind)).sort((a,b)=>a.date.localeCompare(b.date)||Number(b.allDay)-Number(a.allDay)||(a.startTime||'').localeCompare(b.startTime||''));
}
export function layoutDay(items){
  const sorted=items.filter(item=>!item.allDay).map(item=>({...item,start:minuteOf(item.startTime),end:minuteOf(item.endTime)})).sort((a,b)=>a.start-b.start||a.end-b.end);const result=[];let group=[],groupEnd=-1;
  function flush(){const ends=[];let count=0;const placed=group.map(item=>{let column=ends.findIndex(end=>end<=item.start);if(column<0)column=ends.length;ends[column]=item.end;count=Math.max(count,ends.length);return {...item,column};});result.push(...placed.map(item=>({...item,columns:count})));group=[];}
  for(const item of sorted){if(group.length&&item.start>=groupEnd)flush();group.push(item);groupEnd=group.length===1?item.end:Math.max(groupEnd,item.end);}if(group.length)flush();return result;
}
const escapeICS=value=>String(value||'').replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll(',','\\,').replaceAll(';','\\;');
const unescapeICS=value=>String(value||'').replace(/\\([nN,;\\])/g,(_,v)=>v.toLowerCase()==='n'?'\n':v);
export function calendarImportCandidates(existing,incoming){const ids=new Set(existing.flatMap(x=>[x.externalId,x.id?x.id+'@madebeam-crm':'']).filter(Boolean));let duplicates=0;const events=[];for(const item of incoming){if(item.externalId&&ids.has(item.externalId)){duplicates++;continue;}events.push(item);if(item.externalId)ids.add(item.externalId);}return{events,duplicates};}
export function exportCalendar(events,timeZone='Africa/Casablanca'){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Madebeam//CRM Calendar//EN','CALSCALE:GREGORIAN'];
  for(const raw of events){const event=normalizeEvent(raw),date=event.date.replaceAll('-','');lines.push('BEGIN:VEVENT','UID:'+escapeICS(event.id||crypto.randomUUID())+'@madebeam-crm','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''));
    if(event.allDay)lines.push('DTSTART;VALUE=DATE:'+date,'DTEND;VALUE=DATE:'+addDays(event.date,1).replaceAll('-',''));
    else{lines.push(`DTSTART;TZID=${timeZone}:${date}T${event.startTime.replace(':','')}00`);const endDate=event.endTime==='24:00'?addDays(event.date,1).replaceAll('-',''):date;lines.push(`DTEND;TZID=${timeZone}:${endDate}T${(event.endTime==='24:00'?'00:00':event.endTime).replace(':','')}00`);}
    lines.push('SUMMARY:'+escapeICS(event.title),'DESCRIPTION:'+escapeICS(event.note),'CATEGORIES:'+event.kind,'STATUS:'+(event.status==='Canceled'?'CANCELLED':'CONFIRMED'),'END:VEVENT');}
  lines.push('END:VCALENDAR');return lines.join('\r\n');
}
export function parseCalendar(text,timeZone='Africa/Casablanca'){
  if(typeof text!=='string'||text.length>2000000||!text.includes('BEGIN:VCALENDAR'))throw Error('Choose an iCalendar (.ics) file under 2 MB.');
  const unfolded=text.replace(/\r?\n[ \t]/g,''),blocks=[...unfolded.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/g)];if(blocks.length>2000)throw Error('Import at most 2,000 events at once.');const events=[];let skipped=0;
  const parseDate=(key,value)=>{const match=String(value||'').match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);if(!match)throw Error('Invalid date.');let date=`${match[1]}-${match[2]}-${match[3]}`,time=match[4]?`${match[4]}:${match[5]}`:'';if(match[7])({date,time}=dateTimeIn(new Date(`${date}T${time}:${match[6]||'00'}Z`),timeZone));else if(time&&key.includes('TZID=')){const source=key.split('TZID=')[1].split(';')[0];if(source!==timeZone)throw Error('Different timezone.');}return{date,time};};
  for(const block of blocks){try{const fields={};for(const line of block[1].split(/\r?\n/)){const at=line.indexOf(':');if(at<0)continue;const key=line.slice(0,at),name=key.split(';')[0];fields[name]={key,value:line.slice(at+1)};}if(fields.RRULE||!fields.DTSTART||!fields.SUMMARY){skipped++;continue;}const start=parseDate(fields.DTSTART.key,fields.DTSTART.value),end=fields.DTEND?parseDate(fields.DTEND.key,fields.DTEND.value):null;const allDay=!start.time;if(end&&end.date!==start.date&&!(allDay&&end.date===addDays(start.date,1))&&!(end.date===addDays(start.date,1)&&end.time==='00:00')){skipped++;continue;}
    const event=normalizeEvent({title:unescapeICS(fields.SUMMARY.value),date:start.date,startTime:start.time,endTime:end?(end.date===start.date?end.time:'24:00'):timeOf(Math.min(1440,minuteOf(start.time||'09:00')+30)),allDay,note:unescapeICS(fields.DESCRIPTION?.value),kind:EVENT_KINDS.includes(fields.CATEGORIES?.value)?fields.CATEGORIES.value:'Meeting',status:fields.STATUS?.value==='CANCELLED'?'Canceled':'Planned',externalId:fields.UID?.value||''});events.push(event);
  }catch{skipped++;}}
  return {events,skipped};
}

export function calendarTone(event){return ['Done','Canceled'].includes(event.status)?'gray':EVENT_COLORS[event.kind]||'gray';}
