/** Frontend-only named record lists. List membership is by stable contact id, not a calling batch. */
export type RecordList = { id: string; name: string; contactIds: string[]; createdAt: string };

export function uniqueContactIds(ids: string[]): string[] {
 return [...new Set(ids.filter(id=>typeof id === 'string' && id.trim().length > 0))];
}
export function sanitizeLists(lists: RecordList[], validContactIds: string[]): RecordList[] {
 const valid = new Set(validContactIds);
 return lists.filter(list=>list && typeof list.id==='string' && typeof list.name==='string' && Array.isArray(list.contactIds))
  .map(list=>({...list,contactIds:uniqueContactIds(list.contactIds).filter(id=>valid.has(id))}));
}
export function addIdsToList(lists: RecordList[], listId: string, ids: string[]): RecordList[] {
 return lists.map(list=>list.id===listId?{...list,contactIds:uniqueContactIds([...list.contactIds,...ids])}:list);
}
export function removeIdsFromList(lists: RecordList[],listId:string,ids:string[]):RecordList[] {
 const removed=new Set(ids);return lists.map(list=>list.id===listId?{...list,contactIds:list.contactIds.filter(id=>!removed.has(id))}:list);
}
export function validListName(name:string,lists:RecordList[],exceptId?:string):boolean {
 const normalized=name.trim().replace(/\s+/g,' ').toLowerCase();
 return normalized.length>0 && normalized.length<=60 && !lists.some(list=>list.id!==exceptId&&list.name.trim().toLowerCase()===normalized);
}
