import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const read=file=>readFileSync(join(root,file),'utf8');
const source=read('src/assets/icons/calendar.svg');
const registry=read('src/components/product-icons.tsx');
const datePicker=read('src/components/ui.tsx');
const record=read('src/screens/RecordDetail.tsx');
const gallery=read('src/screens/DesignSystem.tsx');
const css=read('src/index.css');
let checks=0;
const check=(predicate,message)=>{assert(predicate,message);checks++};
// Every calendar-named asset and inline icon retains the approved owner-supplied paths.
const ref=[...source.matchAll(/<path d="([^"]+)"/g)].map(match=>match[1]);
check(ref.length===4,'Owner-approved custom calendar must include four paths');
check(ref[3].includes('9.01656 15.4347'),'Owner-approved filled date marker must be retained');
for(const name of ['calendar','calendar-check','calendar-add','calendar-date']){
 const svg=read(`src/assets/icons/${name}.svg`);
 check(svg===source,`${name}.svg must match the approved custom calendar exactly`);
 const match=registry.match(new RegExp(`  "${name}": <>\\n([\\s\\S]*?)\\n  </>,`));
 check(!!match,`${name} missing from registry`);
 const paths=[...match[1].matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]);
 check(JSON.stringify(paths)===JSON.stringify(ref),`Registry paths for ${name} differ from owner artwork`);
 check(!match[1].includes('stroke="black"'),`${name} should inherit text/icon color`);
}
check(registry.includes('CANONICAL_CALENDAR_NAMES.has(name) ? "calendar" : name'), 'All calendar variants must resolve to the canonical icon at runtime');
check(registry.includes('export const IconCalendar = makeProductIcon("calendar")'), 'IconCalendar adapter must resolve to the custom icon');
// Native calendar inputs can render OS/browser-dependent generic icons. The entire frontend uses DatePicker.
const walk=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(join(dir,item.name)):/\.(tsx|jsx)$/.test(item.name)?[join(dir,item.name)]:[]);
for(const file of walk(join(root,'src'))){
 const text=readFileSync(file,'utf8');
 check(!/<input\b[^>]*\btype\s*=\s*["'](?:date|datetime-local|month)["']/i.test(text),`${file}: native browser calendar input found`);
 check(!/(?:IconCalendar|CalendarDays|CalendarEvent|IconCalendarEvent|IconCalendarDays)\s*(?:,|\})\s*from\s*['"](?:@tabler\/icons-react|@heroicons\/react)/.test(text),`${file}: generic calendar icon import found`);
}
check(record.includes('<Field label="Due date"><DatePicker value={taskDate} onChange={setTaskDate}/></Field>'), 'Record detail task modal must use shared DatePicker');
check(datePicker.includes('<IconCalendar size={17}/>'), 'Date trigger must use custom calendar');
check(datePicker.includes('<IconCalendar size={16}/>'), 'All date shortcuts must use custom calendar');
check(datePicker.includes('createPortal(panel,document.body)'), 'Picker must escape modal/drawer clipping');
check(datePicker.includes("role=\"dialog\" aria-label=\"Choose a date\""), 'Picker popup needs a dialog label');
check(css.includes('.calendar-popover.calendar-portal'), 'Picker portal must be styled');
check(gallery.includes("name:'Madebeam date picker'"), 'Design System gallery must document the unified component');
console.log(`PASS ${checks} canonical calendar/icon/picker assertions; no generic calendar inputs remain.`);
