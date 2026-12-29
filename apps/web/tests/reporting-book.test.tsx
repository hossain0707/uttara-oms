import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import PersonalWorkspace from '@/components/PersonalWorkspace';
import {api,downloadPersonalReport} from '@/lib/api';
import {reportToday,type PersonalReport} from '@/lib/report-book';
vi.mock('@/lib/api',()=>({api:vi.fn(),downloadPersonalReport:vi.fn()}));
afterEach(()=>{cleanup();vi.clearAllMocks();vi.unstubAllGlobals();});
function fixture(status='',reviewer=true,previous=false){
 const day=previous?new Date(Date.parse(reportToday().slice(0,7)+'-01T12:00:00Z')-86400000).toISOString().slice(0,10):reportToday(),month=day.slice(0,7)+'-01';
 let reports:PersonalReport[]=status?[{id:'r1',month,version:1,status,entries:[{day,prayers:0,quran:null,hadith:null,literature:20,organization:45,notes:'Saved note'}],summary:'Saved evaluation',totals:{prayers:0,literature:20},review_note:status==='RETURNED'?'Please correct the dates':null,entered_days:1,goals:[]}]:[];
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(path==='/self/profile')return {version:1,details:{full_name:'Synthetic Owner',consent:true,books:[]},goals:[],reviewer_assigned:reviewer};
  if(path==='/self/reports/daily'&&options?.method==='PUT'){
   const b=JSON.parse(String(options.body));const old=reports.find(r=>r.month===b.entry.day.slice(0,7)+'-01');
   const r={id:'r1',month:b.entry.day.slice(0,7)+'-01',version:b.expected_version+1,status:'DRAFT',entries:[b.entry],summary:old?.summary||'',totals:{prayers:b.entry.prayers||0,literature:b.entry.literature||0},entered_days:1,review_note:null,daily_states:{[b.entry.day]:{completed:b.completed,locked:false,saved_at:new Date().toISOString()}}};reports=[r];return r;
  }
  if(path==='/self/reports'){
   if(options?.method==='PUT'){const b=JSON.parse(String(options.body));const r={...b,id:'r1',version:b.expected_version+1,status:b.submit?'SUBMITTED':'DRAFT',totals:{},review_note:null,entered_days:b.entries.length};reports=[r];return r;}
   return {items:reports};
  }
  return {items:[]};
 });return day;
}
async function open(){render(<PersonalWorkspace/>);await screen.findByRole('heading',{name:'Synthetic Owner'});fireEvent.click(screen.getByRole('tab',{name:'Daily & monthly reports'}));await screen.findByRole('region',{name:'Personal reporting book'});}
function consent(){const el=screen.getByRole('checkbox',{name:'Report consent'}) as HTMLInputElement;if(!el.checked)fireEvent.click(el);}
const writes=(path='/self/reports/daily')=>vi.mocked(api).mock.calls.filter(([p,o])=>p===path&&o?.method==='PUT');
it('auto-saves while typing and preserves editable same-day values after manual completion',async()=>{
 const day=fixture();await open();consent();fireEvent.change(screen.getByLabelText('Prayers (prayers)'),{target:{value:'5'}});fireEvent.change(screen.getByLabelText('Literature (pages)'),{target:{value:'10'}});
 await waitFor(()=>expect(writes()).toHaveLength(1),{timeout:2000});
 expect(JSON.parse(String(writes()[0][1]?.body))).toMatchObject({entry:{day,prayers:5,literature:10},completed:false,consent:true,expected_version:0});
 expect((screen.getByLabelText('Literature (pages)') as HTMLInputElement).value).toBe('10');
 fireEvent.click(screen.getByRole('button',{name:'Save daily report'}));
 await waitFor(()=>expect(writes()).toHaveLength(2));expect(JSON.parse(String(writes()[1][1]?.body)).completed).toBe(true);
 expect(screen.getByLabelText('Prayers (prayers)').matches(':disabled')).toBe(false);
 fireEvent.change(screen.getByLabelText('Prayers (prayers)'),{target:{value:'4'}});await waitFor(()=>expect(writes()).toHaveLength(3),{timeout:2000});
 expect(JSON.parse(String(writes()[2][1]?.body))).toMatchObject({entry:{prayers:4,literature:10},expected_version:2});
 expect(screen.queryByRole('button',{name:/Edit /})).toBeNull();
});
it('saves monthly reflections without losing a daily auto-save or its version',async()=>{
 fixture();await open();consent();fireEvent.change(screen.getByLabelText('Daily notes'),{target:{value:'Saved automatically'}});await waitFor(()=>expect(writes()).toHaveLength(1),{timeout:2000});
 fireEvent.change(screen.getByLabelText('Achievements'),{target:{value:'Read consistently'}});fireEvent.change(screen.getByLabelText('Monthly summary'),{target:{value:'My plan'}});fireEvent.click(screen.getByRole('button',{name:'Save draft'}));await waitFor(()=>expect(writes('/self/reports')).toHaveLength(1));
 expect(JSON.parse(String(writes('/self/reports')[0][1]?.body))).toMatchObject({expected_version:1,achievements:'Read consistently',summary:'My plan',entries:[{notes:'Saved automatically'}]});
});
it('shows save failure and retains unsynced values for retry',async()=>{
 fixture();const original=vi.mocked(api).getMockImplementation()!;vi.mocked(api).mockImplementation((path,opts)=>path==='/self/reports/daily'?Promise.reject(new Error('Network unavailable')):original(path,opts));
 await open();consent();fireEvent.change(screen.getByLabelText('Daily notes'),{target:{value:'Keep this note'}});await screen.findByText(/Network unavailable/,{},{timeout:2000});expect((screen.getByLabelText('Daily notes') as HTMLTextAreaElement).value).toBe('Keep this note');expect(screen.getByRole('button',{name:'আবার সংরক্ষণ করুন'})).toBeTruthy();
});
it('keeps old days read-only and allows monthly review only after the report day ends',async()=>{
 const day=fixture('DRAFT',true,true);await open();fireEvent.change(screen.getByLabelText('Reporting month'),{target:{value:day.slice(0,7)}});expect(screen.getByLabelText('Prayers (prayers)').matches(':disabled')).toBe(true);expect(screen.queryByRole('button',{name:'Save daily report'})).toBeNull();
 consent();fireEvent.click(screen.getByRole('button',{name:'Submit for review'}));expect(screen.getByRole('dialog')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Confirm submission'}));await waitFor(()=>expect(writes('/self/reports')).toHaveLength(1));expect(JSON.parse(String(writes('/self/reports')[0][1]?.body)).submit).toBe(true);await waitFor(()=>expect((screen.getByLabelText('Monthly summary') as HTMLTextAreaElement).disabled).toBe(true));
});
it('preserves review restrictions and downloads only saved reports',async()=>{
 fixture('SUBMITTED',false);await open();expect(screen.getByLabelText('Prayers (prayers)').matches(':disabled')).toBe(true);fireEvent.click(screen.getByRole('button',{name:'Download PDF'}));await waitFor(()=>expect(downloadPersonalReport).toHaveBeenCalledWith('r1','pdf'));expect(writes()).toHaveLength(0);
});
it('validates prayer limits, explicit no and unknown values',async()=>{
 fixture();await open();consent();const input=screen.getByLabelText('Prayers (prayers)') as HTMLInputElement;fireEvent.change(input,{target:{value:'6'}});expect(input.value).toBe('');expect(screen.getByRole('alert').textContent).toContain('০ থেকে ৫');fireEvent.change(input,{target:{value:'0'}});fireEvent.click(screen.getByLabelText('Family meeting'));fireEvent.click(screen.getByLabelText('Family meeting'));fireEvent.click(screen.getByRole('button',{name:'Save daily report'}));await waitFor(()=>expect(writes()).toHaveLength(1));expect(JSON.parse(String(writes()[0][1]?.body)).entry).toMatchObject({prayers:0,family_meeting:false,social_work:null});expect(screen.queryByLabelText('Congregational prayers (prayers)')).toBeNull();
});
it('opens the bottom Menu, navigates to history, and retains unsynced daily values',async()=>{
 const day=fixture('DRAFT');vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()})));await open();const drawer=document.getElementById('workspace-menu') as HTMLDialogElement;Object.defineProperty(drawer,'showModal',{value:()=>drawer.setAttribute('open','')});Object.defineProperty(drawer,'close',{value:()=>{drawer.removeAttribute('open');drawer.dispatchEvent(new Event('close'));}});const trigger=screen.getByRole('button',{name:'Open workspace menu'});fireEvent.change(screen.getByLabelText('Daily notes'),{target:{value:'Unsynced mobile note'}});fireEvent.click(trigger);expect(drawer.open).toBe(true);fireEvent.click(screen.getByRole('button',{name:'Daily history'}));expect(drawer.open).toBe(false);fireEvent.click(screen.getByRole('button',{name:'View '+day}));expect((screen.getByLabelText('Daily notes') as HTMLTextAreaElement).value).toBe('Unsynced mobile note');
});
it('retains newer typing while an older save is in flight, then saves the latest values',async()=>{
 fixture();const original=vi.mocked(api).getMockImplementation()!;
 let release!:(value:unknown)=>void;let pending:unknown;let first=true;
 vi.mocked(api).mockImplementation(async(path,opts)=>{
  if(path==='/self/reports/daily'&&first){first=false;pending=await original(path,opts);return new Promise(resolve=>{release=resolve;});}
  return original(path,opts);
 });
 await open();consent();fireEvent.change(screen.getByLabelText('Daily notes'),{target:{value:'First version'}});
 await waitFor(()=>expect(release).toBeTypeOf('function'),{timeout:2000});
 fireEvent.change(screen.getByLabelText('Daily notes'),{target:{value:'Newer typing remains'}});release(pending);
 await waitFor(()=>expect((screen.getByLabelText('Daily notes') as HTMLTextAreaElement).value).toBe('Newer typing remains'));
 await waitFor(()=>expect(writes()).toHaveLength(2),{timeout:2000});
 expect(JSON.parse(String(writes()[1][1]?.body))).toMatchObject({expected_version:1,entry:{notes:'Newer typing remains'}});
});
it('opens on Bangladesh today and horizontally centers that selected date',async()=>{
 fixture();const scroll=vi.fn();Object.defineProperty(HTMLElement.prototype,'scrollTo',{value:scroll,configurable:true});
 await open();const day=reportToday(),selected=screen.getByRole('button',{name:`Select ${day}`});
 expect(selected.getAttribute('aria-current')).toBe('date');expect(selected.getAttribute('aria-pressed')).toBe('true');
 await waitFor(()=>expect(scroll.mock.calls.some(([options])=>typeof options==='object'&&'left' in options)).toBe(true));
});
