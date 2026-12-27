import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import PrayerCard from '@/components/community/PrayerCard';
import CommunityPanel from '@/components/community/CommunityPanel';
import {api} from '@/lib/api';
vi.mock('@/lib/api',()=>({api:vi.fn()}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks();localStorage.clear();});
it('loads calculated ISO prayer times, saves city settings and recovers from an unavailable provider',async()=>{
 const fetcher=vi.fn().mockRejectedValue(new Error('offline'));vi.stubGlobal('fetch',fetcher);
 render(<PrayerCard/>);
 await screen.findByRole('alert');
 expect(fetcher.mock.calls[0][0]).toContain('school=1');
 expect(fetcher.mock.calls[0][0]).toContain('iso8601=true');
 fireEvent.click(screen.getByRole('button',{name:'Prayer location and calculation settings'}));
 fireEvent.change(screen.getByLabelText('City'),{target:{value:'4'}});
 await waitFor(()=>expect(localStorage.getItem('oms-prayer-settings')).toContain('"location":4'));
 expect(fetcher.mock.calls.at(-1)?.[0]).toContain('city=Busan');
 const timings=Object.fromEntries(['Fajr','Dhuhr','Asr','Maghrib','Isha'].map((name,i)=>[name,`2026-12-28T${String(5+i*3).padStart(2,'0')}:19:00+09:00`]));
 fetcher.mockResolvedValue({ok:true,json:async()=>({code:200,data:{timings,date:{hijri:{day:'18',month:{en:'Rajab'},year:'1448'}}}})});
 fireEvent.click(screen.getByRole('button',{name:'Retry'}));
 await screen.findByText('05:19');
 expect(screen.queryByRole('alert')).toBeNull();
 expect(screen.getByText(/Confirm with your mosque/)).toBeTruthy();
});
it('creates a private task and marks it complete using its current version',async()=>{
 const item={id:'synthetic',kind:'TASK',title:'Read a chapter',starts_at:null,completed:false,version:1};
 let created=false;
 vi.mocked(api).mockImplementation(async(path,options)=>{
  if(options?.method==='POST'){created=true;return item;}
  if(options?.method==='PATCH')return {...item,completed:true,version:2};
  return {items:created?[item]:[]};
 });
 render(<CommunityPanel view="tasks" onClose={vi.fn()} onChanged={vi.fn()}/>);
 await screen.findByText('No tasks yet. Add your first task above.');
 fireEvent.change(screen.getByLabelText('Title'),{target:{value:item.title}});
 fireEvent.click(screen.getByRole('button',{name:'Add task'}));
 await screen.findByRole('heading',{name:item.title});
 expect(api).toHaveBeenCalledWith('/community/tasks',expect.objectContaining({method:'POST',body:JSON.stringify({title:item.title,due_at:null})}));
 fireEvent.click(screen.getByRole('button',{name:'Mark complete'}));
 await waitFor(()=>expect(api).toHaveBeenCalledWith('/community/tasks/synthetic',expect.objectContaining({method:'PATCH',body:JSON.stringify({expected_version:1,completed:true,archived:false})})));
});

it('keeps the same provider Hijri date when switching the homepage to Bangla',async()=>{
 const timings=Object.fromEntries(['Fajr','Dhuhr','Asr','Maghrib','Isha'].map((n,i)=>[n,`2026-12-28T${String(5+i*3).padStart(2,'0')}:19:00+06:00`]));
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({code:200,data:{timings,date:{hijri:{day:'19',month:{en:'Rajab',number:7},year:'1448'}}}})})));
 const {rerender}=render(<PrayerCard language="en"/>);await screen.findByText('19 Rajab 1448 H');
 rerender(<PrayerCard language="bn"/>);expect(screen.getByText('১৯ রজব ১৪৪৮ হিজরি')).toBeTruthy();
 expect(screen.getByText(/^গণনাকৃত সময়সূচি/)).toBeTruthy();expect(screen.queryByText(/Confirm with your mosque/)).toBeNull();
});
