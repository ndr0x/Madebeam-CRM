import type { Activity, Task, TaskPriority } from '../data/demo.ts';

export const TASK_PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'] as const;
export type TaskStatusFilter = 'Open' | 'Completed' | 'All';
export type TasksView = 'All' | 'Tasks' | 'Activity';

export function taskPriority(task:Task):TaskPriority {
 return TASK_PRIORITIES.includes(task.priority as TaskPriority) ? task.priority as TaskPriority : 'Medium';
}
export function taskDateStatus(task:Task,day:string):'Completed'|'Overdue'|'Today'|'Upcoming'{
 if(task.done)return 'Completed';
 if(task.due<day)return 'Overdue';
 if(task.due===day)return 'Today';
 return 'Upcoming';
}
export function filterTasks(tasks:Task[],status:TaskStatusFilter,priority:TaskPriority|'All',query:string,contactNames:Record<string,string>={}):Task[]{
 const q=query.trim().toLowerCase();
 return tasks.filter(task => (status==='All'||(status==='Completed'?task.done:!task.done))
  && (priority==='All'||taskPriority(task)===priority)
  && (!q||`${task.title} ${contactNames[task.contactId]||''} ${task.accountName||''}`.toLowerCase().includes(q)))
 .sort((a,b)=>TASK_PRIORITIES.indexOf(taskPriority(a))-TASK_PRIORITIES.indexOf(taskPriority(b))||a.due.localeCompare(b.due)||a.title.localeCompare(b.title));
}
export function priorityGroups(tasks:Task[]) {
 return TASK_PRIORITIES.map(priority=>({priority,tasks:tasks.filter(task=>taskPriority(task)===priority)})).filter(group=>group.tasks.length>0);
}
export function filterActivity(activities:Activity[],query:string,contactNames:Record<string,string>={}):Activity[]{
 const q=query.trim().toLowerCase();
 return activities.filter(a=>!q||`${a.title} ${a.detail} ${contactNames[a.contactId]||''} ${a.accountName||''}`.toLowerCase().includes(q))
  .sort((a,b)=>b.time.localeCompare(a.time));
}
