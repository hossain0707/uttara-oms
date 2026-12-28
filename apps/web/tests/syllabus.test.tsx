import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import MySyllabus from '@/components/MySyllabus';
import {matchingBook} from '@/components/Library';
import library from '@/data/library.json';
const mock=vi.hoisted(()=>({api:vi.fn()}));vi.mock('@/lib/api',()=>({api:mock.api}));
afterEach(()=>{cleanup();mock.api.mockReset();});
const state={version:1,category:'SUPPORTER',category_source:'self-reported',settings:{},stage:'',plan:'supporter',missing:[],local_approved:false,managed:false,progress:{},year:2026,higher_study:false,note:''};
const task={id:'foundation:supporter:quran',title:'Quran basics',kind:'practice',target:1,scope:'Learn with meaning',books:[]};
const catalog={version:'test',checked_on:'2026-12-28',tracks:[{id:'supporter',name:'Supporter • Beginner plan',published:false,annual:false,url:'',requirements:[task]}]};
it('shows the personal plan with honest source status and saves versioned progress',async()=>{
 mock.api.mockImplementation((path:string,opts?:RequestInit)=>Promise.resolve(path.endsWith('/catalog')?catalog:opts?{...state,version:2,progress:{[task.id]:{count:1,choice:''}}}:state));
 const saved=vi.fn();render(<MySyllabus books={[]} onAdd={vi.fn()} onManage={vi.fn()} onSaved={saved}/>);
 expect(await screen.findByText('Supporter • Beginner plan')).toBeTruthy();
 expect(screen.getByText(/Awaiting leader approval/)).toBeTruthy();
 fireEvent.click(screen.getByRole('checkbox',{name:'I completed this requirement'}));
 await waitFor(()=>expect(saved).toHaveBeenCalledOnce());
 const call=mock.api.mock.calls.find(([path])=>path==='/self/syllabus/progress');
 expect(JSON.parse(call![1].body)).toEqual({expected_version:1,task_id:task.id,count:1,choice:''});
 expect(screen.getByText('100%')).toBeTruthy();
});
it('does not invent a track when education is missing',async()=>{
 mock.api.mockImplementation((path:string)=>Promise.resolve(path.endsWith('/catalog')?catalog:{...state,category:'RUKON',plan:'',missing:['education']}));
 render(<MySyllabus books={[]} onAdd={vi.fn()} onManage={vi.fn()} onSaved={vi.fn()}/>);
 expect(await screen.findByLabelText('Education level')).toBeTruthy();
 expect(screen.queryByText('Supporter • Beginner plan')).toBeNull();
});
it('matches an existing book across differently named tracks without adding a duplicate',()=>{
 const group=library.tracks.flatMap(t=>t.entries).filter(e=>e.url==='https://bjilibrary.com/1778');
 expect(matchingBook([{title:group[0].title,total_pages:100,completed_pages:30}],group[group.length-1].title)?.completed_pages).toBe(30);
});
it('makes a failed load recoverable instead of showing a fake syllabus',async()=>{
 mock.api.mockRejectedValue(new Error('Connection unavailable'));
 render(<MySyllabus books={[]} onAdd={vi.fn()} onManage={vi.fn()} onSaved={vi.fn()}/>);
 expect(await screen.findByRole('status')).toBeTruthy();
 expect(screen.getByRole('button',{name:'Reload syllabus'})).toBeTruthy();
});
