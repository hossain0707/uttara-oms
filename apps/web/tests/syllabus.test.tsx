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

it('renders real catalog scopes in a narrow installed-app fixture',async()=>{
 const {readFileSync,writeFileSync}=await import('node:fs');
 const full=JSON.parse(readFileSync('../api/app/data/syllabus.json','utf8'));
 mock.api.mockImplementation((path:string)=>Promise.resolve(path.endsWith('/catalog')?full:{...state,category:'WORKER',plan:'worker'}));
 render(<div id="application-surface"><div className="personal-shell"><main className="content"><div className="personal-workspace"><MySyllabus books={[]} onAdd={vi.fn()} onManage={vi.fn()} onSaved={vi.fn()}/></div></main></div></div>);
 expect(await screen.findByRole('heading',{name:'Worker syllabus'})).toBeTruthy();
 expect(screen.getByRole('button',{name:'Next tasks'})).toBeTruthy();
 fireEvent.click(screen.getByText('Memorization',{exact:true}));
 expect(screen.getByRole('heading',{name:'Memorize Al-Fil through An-Nas with meaning'})).toBeTruthy();
 fireEvent.click(screen.getByText('All tasks',{exact:true}));
 if(process.env.SYLLABUS_PREVIEW_OUTPUT){
  const css=['app/globals.css','components/Library.css','components/Syllabus.css','components/nature/NatureShell.css'].map(p=>readFileSync(p,'utf8')).join('\n');
  const app=document.querySelector('#application-surface')!.outerHTML;
  const doc='<!doctype html><html data-nature="night"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body><div class="nature-backdrop" aria-hidden="true"></div>'+app+'</body></html>';
  const escaped=doc.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  writeFileSync(process.env.SYLLABUS_PREVIEW_OUTPUT,'<!doctype html><meta charset="utf-8"><title>Syllabus layout review • synthetic fixture</title><style>body{background:#203b38;color:white;font:15px system-ui;margin:20px}section{display:flex;gap:24px;flex-wrap:wrap}iframe{border:1px solid #799b8c}</style><h1>Syllabus layout • synthetic Worker preview</h1><p>Actual components and styles. 320 / 390 / 430 CSS pixels. No account data.</p><section>'+[320,390,430].map(w=>'<iframe title="Phone '+w+'" width="'+w+'" height="844" srcdoc="'+escaped+'"></iframe>').join('')+'</section>');
 }
});
