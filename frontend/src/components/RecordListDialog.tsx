import {useRecordSubmission} from '../lib/record-submission';
import React, { useEffect, useState } from 'react';
import { IconFolder, IconPlus } from './product-icons';
import { Button, Field, Input, Modal, Select } from './ui';
import { validListName, type RecordList } from '../lib/record-lists';

type Props={open:boolean;onClose:()=>void;recordIds:string[];lists:RecordList[];onAddToList:(listId:string,ids:string[])=>void|Promise<void>;onCreateList:(name:string,ids:string[])=>void|Promise<void>;notify:(message:string)=>void};
/** Shared picker for one record, all contacts on an account, or a bulk selection. */
export function RecordListDialog({open,onClose,recordIds,lists,onAddToList,onCreateList,notify}:Props){
 const {saving,submit}=useRecordSubmission(notify);
 const [choice,setChoice]=useState('__new');
 const [name,setName]=useState('');
 useEffect(()=>{if(open){setChoice(lists.length?lists[0].id:'__new');setName('')}},[open]);
 const isNew=choice==='__new';
 const canCreate=validListName(name,lists);
 const count=recordIds.length;
 const save=()=>{
  if(!count){notify('Select at least one record');return}
  if(isNew){if(!canCreate){notify('Choose a unique list name (1–60 characters)');return}submit(()=>onCreateList(name.trim(),recordIds),onClose)}
  else{if(!lists.some(list=>list.id===choice)){notify('Choose a valid list');return}submit(()=>onAddToList(choice,recordIds),onClose)}
 };
 return <Modal open={open} onClose={onClose} title="Add to list" icon={<IconFolder size={18}/>} size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button tone="solid" disabled={saving||!count||(isNew&&!canCreate)} onClick={save}>{isNew?'Create list':'Add records'}</Button></>}>
  <div className="record-modal-fields">
   <p className="record-muted">{count} {count===1?'contact':'contacts'} selected. Saved lists organize records without changing calling eligibility or calling batches.</p>
   <Field label="List"><Select value={choice} onChange={setChoice} options={[...lists.map(list=>({label:`${list.name} · ${list.contactIds.length}`,value:list.id})),{label:'Create new list',value:'__new'}]}/></Field>
   {isNew&&<Field label="List name"><Input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Follow-up prospects" maxLength={60} startIcon={<IconPlus size={16}/>}/></Field>}
  </div>
 </Modal>
}
