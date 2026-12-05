import { useMemo, useState } from 'react';
import { addDays, format, isValid, parseISO } from 'date-fns';
import { Button, DatePicker, EmptyState, Field, IconButton, Input, Modal, SearchInput, SearchSelect, Segmented, Surface, Textarea } from '../components/ui';
import { ViewHeader } from '../components/crm';
import {
 IconBriefcase, IconCheck, IconTasksActivities, IconClock, IconMail,
 IconNotes, IconPhone, IconPlus, IconPriorityUrgent, IconPriorityHigh, IconPriorityMedium,
 IconPriorityLow, IconTrash, IconX,
} from '../components/product-icons';
import { filterActivity, filterTasks, priorityGroups, TASK_PRIORITIES, taskDateStatus, taskPriority, type TaskStatusFilter, type TasksView } from '../lib/tasks-activity';
import type {SequenceEnrollment,SequenceTemplate} from '../lib/sequences';
import {enrolledStep} from '../lib/sequences';
import {SequenceChannelIcon} from '../components/SequenceChannelIcon';
import type { Activity, Contact, Task, TaskPriority } from '../data/demo';
import { useRecordSubmission } from '../lib/record-submission';
import type { CompanyRecord } from '../lib/records';
import { recordPickerOptions, referenceFromPicker } from '../lib/record-search';
import './tasks-activity.css';

const newId = () => Math.random().toString(36).slice(2,10);
const localDate = () => format(new Date(),'yyyy-MM-dd');
const dateLabel = (s:string) => s?format(new Date(`${s}T12:00:00`),'MMM d'):'No date';
const priorityIcon = {
 Urgent:IconPriorityUrgent,
 High:IconPriorityHigh,
 Medium:IconPriorityMedium,
 Low:IconPriorityLow,
};

function PriorityMark({priority,size=18}:{priority:TaskPriority;size?:number}) {
 const Icon=priorityIcon[priority];
 return <span className={`mb-task-priority-mark priority-${priority.toLowerCase()}`}><Icon size={size}/></span>;
}
function ContactLink({contact,accountName,companyId,onOpenContact,onOpenAccount}:{contact:Contact|undefined;accountName?:string;companyId?:string;onOpenContact:(id:string)=>void;onOpenAccount:(name:string)=>void}) {
 if(!contact)return accountName?<button className="record-table-link" type="button" onClick={()=>onOpenAccount(companyId||accountName)}>{accountName}</button>:<span>General</span>;
 return <><button className="record-table-link" type="button" onClick={()=>onOpenContact(contact.id)}>{contact.name}</button><span aria-hidden="true"> · </span><button className="record-table-link" type="button" onClick={()=>onOpenAccount(contact.companyId||contact.company)}>{contact.company}</button></>;
}
function PriorityOptions({value,onChange}:{value:TaskPriority;onChange:(next:TaskPriority)=>void}){
 return <div className="mb-task-priority-choices" role="group" aria-label="Task priority">{TASK_PRIORITIES.map(p=><button key={p} type="button" aria-pressed={value===p} className={`mb-task-priority-choice ${value===p?'selected':''}`} onClick={()=>onChange(p)}><PriorityMark priority={p}/>{p}</button>)}</div>;
}
function ActivityIcon({type}:{type:Activity['type']}) {
 const Icon=type==='call'?IconPhone:type==='task'?IconTasksActivities:type==='opportunity'?IconBriefcase:type==='preview'?IconMail:IconNotes;
 return <Icon size={18}/>;
}

export function TasksActivityPage({readOnly=false,companies,sequenceDue,onOpenSequenceContact,onSequenceCall,contacts,tasks,activities,onAddTask,onAddActivity,onToggleTask,onChangePriority,onDeleteTask,onOpenContact,onOpenAccount,notify}:{
 readOnly?:boolean;
 companies?:CompanyRecord[];
 sequenceDue:{enrollment:SequenceEnrollment;template:SequenceTemplate|undefined;contact:Contact|undefined}[];
 onOpenSequenceContact:(id:string)=>void;
 onSequenceCall:(id:string)=>void;
 contacts:Contact[];
 tasks:Task[];
 activities:Activity[];
 onAddTask:(task:Task)=>void|Promise<void>;
 onAddActivity:(activity:Activity)=>void|Promise<void>;
 onToggleTask:(id:string)=>void|Promise<void>;
 onChangePriority:(id:string,priority:TaskPriority)=>void|Promise<void>;
 onDeleteTask:(id:string)=>void|Promise<void>;
 onOpenContact:(id:string)=>void;
 onOpenAccount:(name:string)=>void;
 notify:(message:string)=>void;
}) {
 const {saving,submit}=useRecordSubmission(notify);
 const [view,setView]=useState<TasksView>('All');
 const [status,setStatus]=useState<TaskStatusFilter>('Open');
 const [priorityFilter,setPriorityFilter]=useState<TaskPriority|'All'>('All');
 const [search,setSearch]=useState('');
 const [taskDialog,setTaskDialog]=useState(false);
 const [activityDialog,setActivityDialog]=useState(false);
 const [taskTitle,setTaskTitle]=useState('');
 const [taskDue,setTaskDue]=useState(format(addDays(new Date(),1),'yyyy-MM-dd'));
 const [taskPriorityValue,setTaskPriorityValue]=useState<TaskPriority>('Medium');
 const [taskContact,setTaskContact]=useState('');
 const [logTitle,setLogTitle]=useState('');
 const [logDetails,setLogDetails]=useState('');
 const [logContact,setLogContact]=useState('');
 const [logType,setLogType]=useState<'note'|'preview'>('note');
 const [editingPriority,setEditingPriority]=useState<string|null>(null);
 const day=localDate();
 const names=useMemo(()=>Object.fromEntries(contacts.map(c=>[c.id,`${c.name} ${c.company}`])),[contacts]);
 const contactById=useMemo(()=>new Map(contacts.map(c=>[c.id,c])),[contacts]);
 const linkedRecordOptions=useMemo(()=>recordPickerOptions(contacts,companies),[contacts,companies]);
 const visibleTasks=useMemo(()=>filterTasks(tasks,status,priorityFilter,search,names),[tasks,status,priorityFilter,search,names]);
 const groupedTasks=useMemo(()=>priorityGroups(visibleTasks),[visibleTasks]);
 const visibleActivity=useMemo(()=>filterActivity(activities,search,names),[activities,search,names]);
 const openTasks=tasks.filter(t=>!t.done).length;
 const dueToday=tasks.filter(t=>!t.done&&t.due===day).length;
 const overdue=tasks.filter(t=>!t.done&&t.due<day).length;
 const completed=tasks.filter(t=>t.done).length;
 const addTask=()=>{
  if(!taskTitle.trim()||!taskDue)return;
  submit(()=>onAddTask({id:newId(),...referenceFromPicker(taskContact),title:taskTitle.trim(),due:taskDue,done:false,priority:taskPriorityValue}),()=>{
  setTaskTitle('');setTaskDue(format(addDays(new Date(),1),'yyyy-MM-dd'));setTaskPriorityValue('Medium');setTaskContact('');setTaskDialog(false);setView('Tasks');setStatus('Open');setPriorityFilter('All');notify('Task created');});
 };
 const addLog=()=>{
  if(!logTitle.trim()||!logDetails.trim())return;
  submit(()=>onAddActivity({id:newId(),...referenceFromPicker(logContact),title:logTitle.trim(),detail:logDetails.trim(),time:new Date().toISOString(),type:logType}),()=>{
  setLogTitle('');setLogDetails('');setLogContact('');setLogType('note');setActivityDialog(false);setView('Activity');notify('Activity logged');});
 };
 const renderTasks=()=> <section className="mb-work-panel" aria-label="Tasks">
  <div className="mb-work-panel-head"><div><h2>Tasks</h2><span>{visibleTasks.length} shown</span></div><Segmented value={status} onChange={setStatus} options={[{label:'Open',value:'Open'},{label:'Completed',value:'Completed'},{label:'All',value:'All'}]}/></div>
  <div className="mb-priority-filters" role="group" aria-label="Filter by priority">
   <button className={priorityFilter==='All'?'active':''} aria-pressed={priorityFilter==='All'} onClick={()=>setPriorityFilter('All')} type="button">All priorities</button>
   {TASK_PRIORITIES.map(p=><button key={p} className={priorityFilter===p?'active':''} aria-pressed={priorityFilter===p} onClick={()=>setPriorityFilter(p)} type="button"><PriorityMark priority={p} size={17}/>{p}</button>)}
  </div>
  {groupedTasks.length? <div className="mb-work-task-groups">{groupedTasks.map(group=><div className="mb-work-task-group" key={group.priority}>
   <div className="mb-work-group-title"><PriorityMark priority={group.priority} size={20}/><span>{group.priority}</span><small>{group.tasks.length}</small></div>
   <div className="mb-work-task-list">{group.tasks.map(task=>{
    const contact=contactById.get(task.contactId);
    const dateStatus=taskDateStatus(task,day);
    return <div className={`mb-work-task-row ${task.done?'is-done':''}`} key={task.id}>
     <button type="button" className={`task-checkbox ${task.done?'checked':''}`} role="checkbox" aria-checked={task.done} aria-label={`${task.done?'Reopen':'Complete'} ${task.title}`} disabled={readOnly||saving} onClick={()=>submit(()=>onToggleTask(task.id),()=>{})}>{task.done&&<IconCheck size={15}/>}</button>
     <div className="mb-work-task-main"><strong>{task.title}</strong><div className="mb-work-task-context"><ContactLink contact={contact} companyId={task.companyId} accountName={task.accountName} onOpenContact={onOpenContact} onOpenAccount={onOpenAccount}/></div></div>
     <span className={`mb-work-due ${dateStatus==='Overdue'?'overdue':''}`} title={task.due}>{dateStatus==='Overdue'?'Overdue':dateStatus==='Today'?'Today':dateLabel(task.due)}</span>
     <div className="mb-work-row-actions"><button type="button" className="mb-work-priority-trigger" disabled={readOnly||saving} onClick={()=>setEditingPriority(task.id)} title={`Change priority: ${taskPriority(task)}`} aria-label={`Change priority for ${task.title}`}><PriorityMark priority={taskPriority(task)}/></button><IconButton label={`Delete ${task.title}`} icon={<IconTrash size={16}/>} disabled={readOnly||saving} onClick={()=>submit(()=>onDeleteTask(task.id),()=>notify('Task deleted'))}/></div>

    </div>})}</div>
  </div>)}</div> : <EmptyState icon={<IconTasksActivities size={23}/>} title={status==='Completed'?'No completed tasks':'No tasks in this view'} action={<Button size="sm" disabled={readOnly} onClick={()=>setTaskDialog(true)} icon={<IconPlus size={16}/>}>New task</Button>}/>}
 </section>;
 const renderActivities=()=> <section className="mb-work-panel" aria-label="Activity log"><div className="mb-work-panel-head"><div><h2>Activity log</h2><span>{visibleActivity.length} recorded</span></div><Button size="sm" disabled={readOnly} onClick={()=>setActivityDialog(true)} icon={<IconPlus size={16}/>}>Log activity</Button></div>
 {visibleActivity.length?<div className="mb-work-timeline">{visibleActivity.map(activity=>{
  const contact=contactById.get(activity.contactId);
  const parsed=parseISO(activity.time);
  return <div className="mb-work-event" key={activity.id}><div className="mb-work-event-icon"><ActivityIcon type={activity.type}/></div><div className="mb-work-event-body"><strong>{activity.title}</strong><p>{activity.detail}</p><div className="mb-work-event-meta">{(contact||activity.accountName)&&<><ContactLink contact={contact} companyId={activity.companyId} accountName={activity.accountName} onOpenContact={onOpenContact} onOpenAccount={onOpenAccount}/><span> · </span></>}{isValid(parsed)?format(parsed,'MMM d · h:mm a'):'Date unavailable'}</div></div></div>;
 })}</div>:<EmptyState icon={<IconClock size={22}/>} title="No activity recorded" action={<Button size="sm" disabled={readOnly} onClick={()=>setActivityDialog(true)}>Log activity</Button>}/>}
 </section>;
 return <div className="page-scroll mb-work-page"><ViewHeader title="Tasks & activities" right={<><Button icon={<IconNotes size={17}/>} disabled={readOnly} onClick={()=>setActivityDialog(true)}>Log activity</Button><Button tone="solid" icon={<IconPlus size={17}/>} disabled={readOnly} onClick={()=>setTaskDialog(true)}>New task</Button></>}/>
 <div className="mb-work-summary" aria-label="Task summary"><div><strong>{openTasks}</strong><span>Open</span></div><div><strong>{dueToday}</strong><span>Due today</span></div><div><strong>{overdue}</strong><span>Overdue</span></div><div><strong>{completed}</strong><span>Completed</span></div></div>
 {sequenceDue.length>0&&<section className="mb-work-sequence-due"><div className="mb-work-panel-head"><div><h2>Sequence steps due</h2><span>{sequenceDue.length} awaiting action</span></div></div><div className="mb-work-sequence-list">{sequenceDue.slice(0,6).map(row=>{const step=enrolledStep(row.enrollment,row.template);return step?<div className="mb-work-sequence-item" key={row.enrollment.id}><SequenceChannelIcon channel={step.channel} size={18}/><div><strong>{step.title}</strong><small>{row.contact?.name} · {row.contact?.company}</small></div><span>{row.enrollment.nextDue}</span><Button size="sm" onClick={()=>step.channel==='call'?onSequenceCall(row.enrollment.contactId):onOpenSequenceContact(row.enrollment.contactId)}>{step.channel==='call'?'Open Call Desk':'Log step'}</Button></div>:null})}</div></section>}
 <div className="mb-work-toolbar"><Segmented value={view} onChange={setView} options={[{label:'All',value:'All'},{label:'Tasks',value:'Tasks'},{label:'Activity',value:'Activity'}]}/><SearchInput value={search} onChange={setSearch} placeholder="Search tasks or activities"/></div>
 <div className={`mb-work-layout ${view==='All'?'dual':'single'}`}>{view!=='Activity'&&renderTasks()}{view!=='Tasks'&&renderActivities()}</div>
 <Modal open={editingPriority!==null} title="Set priority" icon={<PriorityMark priority={taskPriority(tasks.find(task=>task.id===editingPriority)||{id:'',title:'',contactId:'',due:day,done:false})} size={20}/>} onClose={()=>setEditingPriority(null)} size="sm"><PriorityOptions value={taskPriority(tasks.find(task=>task.id===editingPriority)||{id:'',title:'',contactId:'',due:day,done:false})} onChange={p=>{if(editingPriority)submit(()=>onChangePriority(editingPriority,p),()=>{setEditingPriority(null);notify('Priority updated')})}}/></Modal>
 <Modal open={taskDialog} onClose={()=>setTaskDialog(false)} title="New task" icon={<IconTasksActivities size={19}/>} footer={<><Button onClick={()=>setTaskDialog(false)}>Cancel</Button><Button tone="solid" onClick={addTask} disabled={saving||!taskTitle.trim()||!taskDue}>Create task</Button></>}>
  <div className="mb-work-dialog-fields"><Field label="Task"><Input autoFocus placeholder="Send the post-click preview" value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addTask()}}}/></Field><div className="mb-work-form-row"><Field label="Account or person"><SearchSelect value={taskContact} onChange={setTaskContact} options={linkedRecordOptions} placeholder="Find an account or person"/></Field><Field label="Due"><DatePicker value={taskDue} onChange={setTaskDue}/></Field></div><Field label="Priority"><PriorityOptions value={taskPriorityValue} onChange={setTaskPriorityValue}/></Field></div>
 </Modal>
 <Modal open={activityDialog} onClose={()=>setActivityDialog(false)} title="Log activity" icon={<IconNotes size={19}/>} footer={<><Button onClick={()=>setActivityDialog(false)}>Cancel</Button><Button tone="solid" onClick={addLog} disabled={saving||!logTitle.trim()||!logDetails.trim()}>Save activity</Button></>}>
  <div className="mb-work-dialog-fields"><Field label="Activity type"><Segmented value={logType} onChange={setLogType} options={[{label:'Note',value:'note'},{label:'Preview',value:'preview'}]}/></Field><Field label="Title"><Input autoFocus placeholder="Discussed landing-page requirements" value={logTitle} onChange={e=>setLogTitle(e.target.value)}/></Field><Field label="Details"><Textarea placeholder="What happened?" value={logDetails} onChange={e=>setLogDetails(e.target.value)} rows={4}/></Field><Field label="Account or person"><SearchSelect value={logContact} onChange={setLogContact} options={linkedRecordOptions} placeholder="Find an account or person"/></Field></div>
 </Modal>
 </div>;
}
