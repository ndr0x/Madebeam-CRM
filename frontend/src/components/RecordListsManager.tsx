import {useRecordSubmission} from '../lib/record-submission';
import React, { useState } from 'react';
import { IconFolder, IconPlus, IconPencil } from './product-icons';
import { Button, Field, Input, Modal } from './ui';
import type { RecordList } from '../lib/record-lists';
import { validListName } from '../lib/record-lists';

type Props={open:boolean;onClose:()=>void;lists:RecordList[];onCreate:(name:string)=>void|Promise<void>;onRename:(id:string,name:string)=>void|Promise<void>;onDelete:(id:string)=>void|Promise<void>;notify:(msg:string)=>void};
export function RecordListsManager({open,onClose,lists,onCreate,onRename,onDelete,notify}:Props){
 const {saving,submit}=useRecordSubmission(notify);
 const [name,setName]=useState('');const [renaming,setRenaming]=useState<string|null>(null);const [renameText,setRenameText]=useState('');const [confirmDelete,setConfirmDelete]=useState<string|null>(null);
 const create=()=>{if(!validListName(name,lists)){notify('Choose a unique list name');return}submit(()=>onCreate(name.trim()),()=>setName(''))};
 const saveRename=()=>{if(!renaming||!validListName(renameText,lists,renaming)){notify('Choose a unique list name');return}submit(()=>onRename(renaming,renameText.trim()),()=>setRenaming(null))};
 return <Modal open={open} onClose={onClose} title="Manage lists" icon={<IconFolder size={18}/>} size="md" footer={<Button onClick={onClose}>Done</Button>}>
  <div className="mb-list-manager"><p className="record-muted">Lists group contacts for review and outreach planning. They do not change calling batches or consent statuses.</p><div className="mb-list-manager-create"><Field label="New list"><Input value={name} maxLength={60} placeholder="Name your list" onChange={e=>setName(e.target.value)}/></Field><Button onClick={create} icon={<IconPlus size={16}/>} disabled={saving||!validListName(name,lists)}>Create</Button></div>
  <div className="mb-list-manager-rows">{lists.map(list=><div className="mb-list-manager-row" key={list.id}>{renaming===list.id?<><Input value={renameText} maxLength={60} onChange={e=>setRenameText(e.target.value)}/><Button size="sm" onClick={saveRename} disabled={saving||!validListName(renameText,lists,list.id)}>Save</Button><Button size="sm" onClick={()=>setRenaming(null)}>Cancel</Button></>:<><span><strong>{list.name}</strong><small>{list.contactIds.length} {list.contactIds.length===1?'contact':'contacts'}</small></span>{confirmDelete===list.id?<><Button size="sm" onClick={()=>setConfirmDelete(null)}>Cancel</Button><Button size="sm" disabled={saving} onClick={()=>submit(()=>onDelete(list.id),()=>setConfirmDelete(null))}>Confirm delete</Button></>:<><Button size="sm" icon={<IconPencil size={14}/>} onClick={()=>{setRenaming(list.id);setRenameText(list.name)}}>Rename</Button><Button size="sm" onClick={()=>setConfirmDelete(list.id)}>Delete</Button></>}</>}</div>)}{!lists.length&&<p className="record-muted">No saved lists yet. Create your first list above or select contacts from Accounts.</p>}</div></div>
 </Modal>;
}
