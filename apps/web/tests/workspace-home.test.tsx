import {afterEach,expect,it,vi} from 'vitest';
import {createRef} from 'react';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import WorkspaceHome from '@/components/WorkspaceHome';
import {reportToday,type PersonalReport} from '@/lib/report-book';
vi.mock('@/lib/api',()=>({api:vi.fn(async()=>({items:[],can_manage:false}))}));
vi.mock('@/components/community/PrayerCard',()=>({default:()=> <section>Prayer card</section>}));
afterEach(cleanup);
const menuProps=()=>({onMenu:vi.fn(),menuOpen:false,menuTriggerRef:createRef<HTMLButtonElement>()});
it('derives progress from saved entries and keeps report navigation in the bottom bar',()=>{
 const month=reportToday().slice(0,7);
 const report={id:'synthetic',month:month+'-01',version:1,status:'DRAFT',entries:[{day:month+'-01',notes:'',prayers:0,quran:0,hadith:0,literature:8,organization:0}],summary:'',totals:{literature:8},review_note:null,entered_days:1} satisfies PersonalReport;
 const navigate=vi.fn();
 render(<WorkspaceHome {...menuProps()} activeTab="home" name="Synthetic owner" reports={[report]} goals={[{metric:'literature',target:20}]} onNavigate={navigate} onRequestBlood={vi.fn()}/>);
 expect(screen.getByRole('progressbar',{name:'Saved report days this month'}).getAttribute('value')).toBe('1');
 expect(screen.getByRole('progressbar',{name:'Literature target progress'}).getAttribute('value')).toBe('8');
 fireEvent.click(screen.getByRole('button',{name:'Reports'}));
 expect(navigate).toHaveBeenCalledWith('reports','daily');
 expect(screen.queryByRole('button',{name:'Request permissions'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Open quick actions'})).toBeNull();
});
it('places Menu after Profile and opens the existing drawer',()=>{
 const props=menuProps();
 render(<WorkspaceHome {...props} activeTab="profile" name="" reports={[]} goals={[]} onNavigate={vi.fn()} onRequestBlood={vi.fn()}/>);
 expect(Array.from(screen.getByRole('navigation').querySelectorAll('button')).map(b=>b.textContent)).toEqual(['Home','Reports','Library','Profile','Menu']);
 fireEvent.click(screen.getByRole('button',{name:'Open workspace menu'}));expect(props.onMenu).toHaveBeenCalledOnce();
});

it('connects premium shortcuts to the existing blood bank and personal syllabus',()=>{
 const navigate=vi.fn();
 const {container}=render(<WorkspaceHome {...menuProps()} activeTab="home" name="Synthetic" reports={[]} goals={[]} onNavigate={navigate} onRequestBlood={vi.fn()}/>);
 const row=within(container.querySelector('.premium-quick-links') as HTMLElement);
 fireEvent.click(row.getByRole('button',{name:'Blood Bank'}));expect(navigate).toHaveBeenLastCalledWith('blood');
 fireEvent.click(row.getByRole('button',{name:'Syllabus & learning'}));expect(navigate).toHaveBeenLastCalledWith('library');
 expect(row.getAllByRole('button')).toHaveLength(4);
});
