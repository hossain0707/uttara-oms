import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import WorkspaceHome from '@/components/WorkspaceHome';
import {reportToday,type PersonalReport} from '@/lib/report-book';
afterEach(cleanup);
it('derives progress from saved report entries and connects report shortcuts',()=>{
 const month=reportToday().slice(0,7);
 const report={id:'synthetic',month:month+'-01',version:1,status:'DRAFT',entries:[{day:month+'-01',notes:'',prayers:0,quran:0,hadith:0,literature:8,organization:0}],summary:'',totals:{literature:8},review_note:null,entered_days:1} satisfies PersonalReport;
 const navigate=vi.fn();
 render(<WorkspaceHome activeTab="home" name="Synthetic owner" reports={[report]} goals={[{metric:'literature',target:20}]} onNavigate={navigate} onRequestBlood={vi.fn()}/>);
 const progress=screen.getByRole('progressbar',{name:'Saved report days this month'});
 expect(progress.getAttribute('value')).toBe('1');
 expect(screen.getByRole('progressbar',{name:'Literature target progress'}).getAttribute('value')).toBe('8');
 fireEvent.click(screen.getByRole('button',{name:'Monthly report'}));
 expect(navigate).toHaveBeenCalledWith('reports','monthly');
});
it('connects the plus menu to the blood request action without creating a request',()=>{
 const request=vi.fn();
 render(<WorkspaceHome activeTab="profile" name="" reports={[]} goals={[]} onNavigate={vi.fn()} onRequestBlood={request}/>);
 const dialog=document.getElementById('workspace-quick-actions') as HTMLDialogElement;
 Object.defineProperty(dialog,'showModal',{value:()=>dialog.setAttribute('open','')});
 Object.defineProperty(dialog,'close',{value:()=>{dialog.removeAttribute('open');dialog.dispatchEvent(new Event('close'));}});
 fireEvent.click(screen.getByRole('button',{name:'Open quick actions'}));
 fireEvent.click(screen.getByRole('button',{name:'Request blood'}));
 expect(request).toHaveBeenCalledOnce();
 expect(dialog.open).toBe(false);
});
