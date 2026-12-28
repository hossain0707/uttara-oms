import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {readFileSync,writeFileSync} from 'node:fs';
import PersonalWorkspace from '@/components/PersonalWorkspace';
import NatureShell from '@/components/nature/NatureShell';
import {api} from '@/lib/api';
vi.mock('@/lib/api',()=>({api:vi.fn()}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks();localStorage.clear();document.querySelector('#lake-test-styles')?.remove();delete document.documentElement.dataset.nature;delete document.documentElement.dataset.weather;});
it('keeps a basic-user home on the lake and its language and nature controls compact',async()=>{
 vi.stubGlobal('matchMedia',vi.fn(q=>({matches:q!=='(prefers-reduced-motion: reduce)',addEventListener:vi.fn(),removeEventListener:vi.fn()})));
 localStorage.setItem('oms-nature-place',JSON.stringify({name:'Seoul',lat:37.57,lon:126.98}));
 vi.mocked(api).mockImplementation(async path=>path==='/self/profile'?{version:1,details:{full_name:'Preview User',consent:true},goals:[],reviewer_assigned:false}:{items:[],can_manage:false});
 vi.stubGlobal('fetch',vi.fn(async(input:string)=>({ok:true,json:async()=>input.includes('open-meteo')?{current:{weather_code:0,wind_speed_10m:2},daily:{sunrise:[Date.now()/1000-14*3600],sunset:[Date.now()/1000-2*3600]}}:{code:200,data:{timings:Object.fromEntries(['Fajr','Dhuhr','Asr','Maghrib','Isha'].map((name,i)=>[name,`2026-12-28T${String(6+i*3).padStart(2,'0')}:12:00+09:00`])),date:{hijri:{day:'19',month:{en:'Rajab',number:7},year:'1448'}}}}})));
 const globals=readFileSync('app/globals.css','utf8'),theme=readFileSync('components/nature/NatureShell.css','utf8');
 const style=document.createElement('style');style.id='lake-test-styles';style.textContent=globals+'\n'+theme;document.head.append(style);
 render(<><NatureShell/><div id="application-surface"><div className="personal-shell"><main className="content"><PersonalWorkspace/></main></div></div></>);
 await screen.findByRole('heading',{name:'Preview User'});await waitFor(()=>expect(document.documentElement.dataset.nature).toBe('night'));await screen.findByText('06:12');
 expect(getComputedStyle(document.querySelector('.nature-backdrop')!).position).toBe('fixed');
 expect(getComputedStyle(document.querySelector('.nature-backdrop')!).zIndex).toBe('0');
 expect(getComputedStyle(document.querySelector('#application-surface')!).zIndex).toBe('1');
 expect(getComputedStyle(document.querySelector('.personal-shell')!).backgroundColor).toBe('rgba(0, 0, 0, 0)');
 expect(getComputedStyle(document.querySelector('.home-welcome')!).backgroundColor).toBe('rgba(4, 42, 32, 0.88)');
 expect(getComputedStyle(document.querySelector('.sr-only')!).width).toBe('1px');
 const toggle=screen.getByRole('button',{name:'Nature theme settings'});expect(toggle.textContent).toBe('');expect(getComputedStyle(toggle).width).toBe('44px');
 expect(screen.getByRole('combobox',{name:'Homepage language'})).toBeTruthy();
 if(process.env.LAKE_PREVIEW_OUTPUT){
  const doc='<!doctype html><html lang="en" data-nature="night" data-weather="clear" data-still="true"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'+globals+'\n'+theme+'</style></head><body>'+document.querySelector('#application-surface')!.parentElement!.innerHTML+'</body></html>';
  const attr=doc.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  writeFileSync(process.env.LAKE_PREVIEW_OUTPUT,'<!doctype html><title>Installed phone layout - synthetic fixture</title><style>body{margin:0;padding:24px;background:#24333a;color:white;font:14px system-ui}section{display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap}iframe{border:1px solid #718a91}h1{font-size:18px}</style><h1>Synthetic installed-phone layout: 320 / 390 / 430 CSS pixels</h1><p>Actual app components and styles. Synthetic data only. No sign-in or account actions.</p><section>'+[320,390,430].map(w=>'<iframe title="Phone '+w+'" width="'+w+'" height="844" srcdoc="'+attr+'"></iframe>').join('')+'</section>');
 }
 const scroll=vi.fn();Object.defineProperty(document.querySelector('.content')!,'scrollTo',{value:scroll});
 fireEvent.click(screen.getByRole('button',{name:'Community services'}));await screen.findByRole('heading',{name:'Community Services'});expect(scroll).toHaveBeenCalledWith({top:0});
});
