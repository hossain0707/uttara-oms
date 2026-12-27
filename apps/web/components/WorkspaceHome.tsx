'use client';
import {useRef,useState} from 'react';
import {House,NotebookPen,BarChart3,Target,ShieldCheck,BookOpen,Droplet,Plus,UserRound,ArrowRight,X} from 'lucide-react';
import {reportToday,reportMetrics,type PersonalReport} from '@/lib/report-book';
type Props={name:string;photo?:string;reports:PersonalReport[];goals:{metric:string;target:number}[];onNavigate:(tab:string,section?:string)=>void;activeTab:string;onRequestBlood:()=>void};
export default function WorkspaceHome(p:Props){
 const today=reportToday(),month=today.slice(0,7),current=p.reports.find(r=>r.month===month+'-01'),days=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate(),recorded=current?.entries.length||0,percent=Math.min(100,Math.round(recorded/days*100));
 const [actionsOpen,setActionsOpen]=useState(false),dialog=useRef<HTMLDialogElement>(null);
 const monthLabel=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
 const actions=[{label:'Daily report',tab:'reports',section:'daily',Icon:NotebookPen},{label:'Monthly report',tab:'reports',section:'monthly',Icon:BarChart3},{label:'Targets & books',tab:'targets',Icon:Target},{label:'Request permissions',tab:'access',Icon:ShieldCheck}];
 const goals=current?.goals??p.goals;
 function quick(tab:string,section?:string){dialog.current?.close();setActionsOpen(false);p.onNavigate(tab,section);}
 return <>
 {p.activeTab==='home'&&<div className="workspace-home">
  <section className="home-welcome"><div className="home-avatar">{p.photo?<img src={p.photo} alt="" width={64} height={64}/>:<UserRound size={32}/>}</div><div><p>Assalamu Alaikum</p><h2>{p.name||'Welcome'}</h2><button type="button" className="home-profile-link" onClick={()=>p.onNavigate('profile')}>My profile <ArrowRight size={13}/></button></div><button className="home-edit-profile" type="button" onClick={()=>p.onNavigate('edit-profile')}>Edit profile</button></section>
  <div className="home-shortcuts">{actions.map(({label,tab,section,Icon})=><button type="button" key={label} onClick={()=>p.onNavigate(tab,section)}><Icon size={28}/><span>{label}</span></button>)}</div>
  <section className="home-card"><h3>My progress <span>({monthLabel})</span></h3><div className="home-progress"><div className="home-progress-ring" style={{background:`conic-gradient(#167344 ${percent}%,#e5ece8 0)`}}><strong>{percent}%</strong></div><div><div className="home-progress-label"><span>Saved report days</span><strong>{recorded} / {days}</strong></div><progress aria-label="Saved report days this month" max={days} value={recorded}/><p>{current?({DRAFT:'Draft',SUBMITTED:'Submitted for review',RETURNED:'Returned for correction',REVIEWED:'Reviewed'} as Record<string,string>)[current.status]||current.status:'No saved report this month'}</p></div></div><button className="home-text-link" type="button" onClick={()=>p.onNavigate('reports','daily')}>Open daily report <ArrowRight size={14}/></button></section>
  <section className="home-card"><div className="home-card-heading"><h3>This month’s targets</h3><button type="button" onClick={()=>p.onNavigate('targets')}>View all</button></div>{goals.length?goals.map(g=>{const metric=reportMetrics.find(m=>m.key===g.metric),actual=current?.totals[g.metric]??0;return <div className="home-target" key={g.metric}><Target size={18}/><div><div><span>{metric?.label||g.metric}</span><strong>{actual} / {g.target}</strong></div><progress aria-label={(metric?.label||g.metric)+' target progress'} value={Math.min(actual,g.target)} max={g.target}/></div></div>}):<p className="home-empty">No targets assigned for this month.</p>}</section>
  <section className="home-card"><h3>Quick links</h3><div className="home-quick-links"><button type="button" onClick={()=>p.onNavigate('library')}><BookOpen size={24}/><span>Library</span></button><button type="button" className="home-blood-link" onClick={()=>p.onNavigate('blood')}><Droplet size={24}/><span>Blood Bank</span></button><button type="button" onClick={()=>p.onNavigate('reports','ledger')}><NotebookPen size={24}/><span>Daily history</span></button></div></section>
 </div>}
 <nav className="workspace-bottom-nav" aria-label="Main mobile navigation">
  <button type="button" aria-current={p.activeTab==='home'?'page':undefined} onClick={()=>p.onNavigate('home')}><House size={23}/><span>Home</span></button>
  <button type="button" aria-current={p.activeTab==='reports'?'page':undefined} onClick={()=>p.onNavigate('reports','daily')}><NotebookPen size={23}/><span>Reports</span></button>
  <button type="button" className="home-add-button" aria-label="Open quick actions" aria-expanded={actionsOpen} aria-controls="workspace-quick-actions" onClick={()=>{dialog.current?.showModal();setActionsOpen(true);}}><Plus size={29}/></button>
  <button type="button" aria-current={p.activeTab==='library'?'page':undefined} onClick={()=>p.onNavigate('library')}><BookOpen size={23}/><span>Library</span></button>
  <button type="button" aria-current={p.activeTab==='profile'?'page':undefined} onClick={()=>p.onNavigate('profile')}><UserRound size={23}/><span>Profile</span></button>
 </nav>
 <dialog ref={dialog} id="workspace-quick-actions" className="home-action-sheet" aria-labelledby="home-actions-title" onClose={()=>setActionsOpen(false)} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.currentTarget.close();}}}>
 <div className="home-card-heading"><h2 id="home-actions-title">Quick actions</h2><button type="button" aria-label="Close quick actions" onClick={()=>dialog.current?.close()}><X size={22}/></button></div>
 <button type="button" onClick={()=>quick('reports','daily')}><NotebookPen size={22}/>Add daily report</button>
 <button type="button" onClick={()=>quick('targets')}><BookOpen size={22}/>Update reading progress</button>
 <button type="button" onClick={()=>{dialog.current?.close();setActionsOpen(false);p.onRequestBlood();}}><Droplet size={22}/>Request blood</button>
 </dialog>
 </>;
}
