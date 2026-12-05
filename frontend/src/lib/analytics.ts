import type { Activity } from '../data/demo';

/** Pure analytics helpers, independent from React and data transport. */
export type CyclePeriod = '7d'|'30d'|'cycle';
export type DailyCallRecord = {date:string;dials:number;connections:number;decisionMakers:number};
export function dayKey(date:Date):string {
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function shiftDay(date:Date,delta:number):Date {
 const next=new Date(date); next.setDate(next.getDate()+delta); return next;
}
const isBusinessDay = (date:Date) => date.getDay()!==0&&date.getDay()!==6;
/** 22 weekdays including the current weekday (holidays require an external calendar). */
export function workingCycleStart(end:Date,businessDays=22):Date {
 let cursor=new Date(end);let included=0;
 while(included<businessDays){if(isBusinessDay(cursor))included+=1;if(included<businessDays)cursor=shiftDay(cursor,-1);}
 return cursor;
}
export function cycleDates(now:Date,period:CyclePeriod):string[] {
 const end=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 const start=period==='cycle'?workingCycleStart(end):shiftDay(end,period==='7d'?-6:-29);
 const days:string[]=[];
 for(let cursor=start;cursor<=end;cursor=shiftDay(cursor,1))days.push(dayKey(cursor));
 return days;
}
/** ISO events with TZ offsets are bucketed in the viewer's local timezone. */
export function eventDayKey(timestamp:string):string {
 const parsed=new Date(timestamp);
 return Number.isNaN(parsed.getTime())?'':dayKey(parsed);
}
export function aggregateDailyCalls(activities:Activity[],dates:string[]):DailyCallRecord[]{
 const rows=new Map<string,DailyCallRecord>(dates.map(date=>[date,{date,dials:0,connections:0,decisionMakers:0}]));
 for(const activity of activities){
  if(activity.type!=='call')continue;
  const record=rows.get(eventDayKey(activity.time));if(!record)continue;
  record.dials+=1;
  if(activity.connected===true)record.connections+=1;
  if(activity.connected===true&&activity.decisionMaker===true)record.decisionMakers+=1;
 }
 return [...rows.values()];
}
