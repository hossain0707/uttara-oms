import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {createRef} from 'react';
import CalendarView from '@/components/calendar/CalendarView';
import NatureShell from '@/components/nature/NatureShell';
import WorkspaceHome from '@/components/WorkspaceHome';
import ServicesHub from '@/components/community/ServicesHub';
import BloodBank from '@/components/BloodBank';
import {banglaDate,calendarMonth,hijriDate} from '@/lib/calendars';
import {environmentPhase,weatherEffect} from '@/lib/nature';
import {api} from '@/lib/api';
vi.mock('@/lib/api',()=>({api:vi.fn(async()=>({items:[],can_manage:false}))}));
vi.mock('@/components/community/PrayerCard',()=>({default:()=> <section>Prayer test</section>}));
afterEach(()=>{cleanup();vi.clearAllMocks();vi.unstubAllGlobals();localStorage.clear();delete document.documentElement.dataset.nature;});
it('uses the Bangladesh Bangla calendar across New Year and leap-year Falgun',()=>{
 expect(banglaDate(new Date('2027-04-14T12:00:00Z'))).toMatchObject({year:1434,month:1,day:1});
 expect(banglaDate(new Date('2027-02-21T12:00:00Z'))).toMatchObject({month:11,day:8});
 expect(banglaDate(new Date('2028-02-29T12:00:00Z'))).toMatchObject({month:11,day:16});
 for(const mode of ['islamic','bangla','english'] as const){const m=calendarMonth(new Date('2027-03-01T12:00:00Z'),mode);expect(m.cells.length%7).toBe(0);expect(m.cells.length).toBeLessThanOrEqual(42);expect(m.end>m.first).toBe(true);}
 expect(hijriDate(new Date('2027-03-01T12:00:00Z'),1).day).not.toBe(hijriDate(new Date('2027-03-01T12:00:00Z')).day);
});
it('remembers the dropdown calendar and provides a navigable full month with date details',()=>{
 localStorage.setItem('synthetic-calendar',JSON.stringify({mode:'bangla',adjust:1}));
 render(<CalendarView onClose={vi.fn()} preferenceKey="synthetic-calendar"/>);
 expect((screen.getByLabelText('Calendar type') as HTMLSelectElement).value).toBe('bangla');
 fireEvent.change(screen.getByLabelText('Calendar type'),{target:{value:'english'}});
 expect(JSON.parse(localStorage.getItem('synthetic-calendar')!).mode).toBe('english');
 const before=screen.getByRole('grid').getAttribute('aria-label');fireEvent.click(screen.getByRole('button',{name:'Next month'}));expect(screen.getByRole('grid').getAttribute('aria-label')).not.toBe(before);
 expect(screen.getAllByRole('gridcell').length).toBeGreaterThanOrEqual(28);
});
it('translates the homepage while keeping all bottom labels English and removes Edit profile',async()=>{
 render(<WorkspaceHome language="bn" activeTab="home" name="Synthetic" reports={[]} goals={[]} onNavigate={vi.fn()} onRequestBlood={vi.fn()} onMenu={vi.fn()} menuOpen={false} menuTriggerRef={createRef()}/>);
 expect(screen.getByText('আসসালামু আলাইকুম')).toBeTruthy();expect(screen.getByText('অন্যান্য সেবা')).toBeTruthy();
 expect(Array.from(screen.getByRole('navigation').querySelectorAll('button')).map(b=>b.textContent)).toEqual(['Home','Reports','Library','Profile','Menu']);
 expect(screen.queryByRole('button',{name:'Edit profile'})).toBeNull();
});
it('reuses the existing Blood Bank route from the services hub',()=>{
 const blood=vi.fn();render(<ServicesHub language="en" canManage={false} onClose={vi.fn()} onBlood={blood} onOpen={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:/Blood Bank/}));expect(blood).toHaveBeenCalledOnce();
});
it('keeps nature effects and weather requests out of ordinary browser tabs',()=>{
 vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})));const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);render(<NatureShell/>);
 expect(document.querySelector('.nature-backdrop')).toBeNull();expect(document.documentElement.dataset.nature).toBeUndefined();expect(fetcher).not.toHaveBeenCalled();
});
it('activates installed-phone theme without requesting geolocation automatically',async()=>{
 vi.stubGlobal('matchMedia',vi.fn(q=>({matches:q==='(display-mode: standalone)'||q==='(max-width: 900px)',addEventListener:vi.fn(),removeEventListener:vi.fn()})));
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({current:{weather_code:61,wind_speed_10m:2},daily:{sunrise:[Date.now()/1000-4000],sunset:[Date.now()/1000+4000]}})})));
 render(<NatureShell/>);await waitFor(()=>{expect(document.documentElement.dataset.nature).toBe('day');expect(document.documentElement.dataset.weather).toBe('rain');});expect(document.querySelector('.nature-backdrop')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Nature theme settings'}));fireEvent.click(screen.getByRole('checkbox',{name:/Still mode/}));expect(document.documentElement.dataset.still).toBe('true');
});
it('uses sunrise/sunset and weather classifications with a time-only fallback',()=>{
 expect(environmentPhase(200000,{sunrise:1000,sunset:10000000})).toBe('sunrise');
 expect(environmentPhase(8000000,{sunrise:1000,sunset:10000000})).toBe('sunset');
 expect(environmentPhase(20000000,{sunrise:1000,sunset:10000000})).toBe('night');
 expect(environmentPhase(Date.now(),{},2)).toBe('night');expect(weatherEffect(75)).toBe('snow');expect(weatherEffect(61)).toBe('rain');expect(weatherEffect(3)).toBe('clouds');expect(weatherEffect(0,30)).toBe('wind');
});
it('shows real Blood Bank counts and reuses donor searching',async()=>{
 vi.mocked(api).mockImplementation(async(path)=>path==='/blood/summary'?{listed_donors:2,open_requests:1,fulfilled_requests:0}:{items:[],has_more:false});render(<BloodBank onProfile={vi.fn()}/>);
 await screen.findByText('Listed donors');expect(screen.getByText('2')).toBeTruthy();expect(screen.queryByText('1,248')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Find a donor'}));await waitFor(()=>expect(api).toHaveBeenCalledWith(expect.stringContaining('/blood/donors?')));
});
