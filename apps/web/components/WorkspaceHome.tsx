'use client';
import {useEffect,useRef,useState,type RefObject} from 'react';
import VerifiedBadge from './VerifiedBadge';
import CalendarView from './calendar/CalendarView';
import ServicesHub from './community/ServicesHub';
import {homeText,homeNumber,type HomeLanguage} from '@/lib/home-language';
import PrayerCard from './community/PrayerCard';
import CommunityPanel from './community/CommunityPanel';
import {api} from '@/lib/api';
import {dailyReadings,dailyDuas,dailyIndex,type CommunityItem} from '@/lib/community';
import {GraduationCap,House,NotebookPen,Target,BookOpen,Droplet,Menu,UserRound,ArrowRight,Bell,CalendarDays,Heart,MapPin,Phone,ListTodo,Newspaper,HandHeart} from 'lucide-react';
import {reportToday,reportMetrics,type PersonalReport} from '@/lib/report-book';
type Props={verified?:boolean;language?:HomeLanguage;preferenceKey?:string;name:string;photo?:string;reports:PersonalReport[];goals:{metric:string;target:number}[];onNavigate:(tab:string,section?:string)=>void;activeTab:string;onRequestBlood:()=>void;onMenu:()=>void;menuOpen:boolean;homeReset?:number;menuTriggerRef:RefObject<HTMLButtonElement|null>};
export default function WorkspaceHome(p:Props){
 const homeSurface=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(document.documentElement.dataset.nature)homeSurface.current?.closest('.content')?.scrollTo?.({top:0});},[p.activeTab,p.homeReset]);
 const lang=p.language||'en',t=(text:string)=>homeText(lang,text),num=(n:number)=>homeNumber(lang,n);
 const today=reportToday(),month=today.slice(0,7),current=p.reports.find(r=>r.month===month+'-01'),days=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate(),recorded=current?.entries.length||0,percent=Math.min(100,Math.round(recorded/days*100));
 const [view,setView]=useState(''),[feed,setFeed]=useState<CommunityItem[]>([]),[canManage,setCanManage]=useState(false),[feedError,setFeedError]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;if(p.activeTab!=='home')return;setFeedError('');Promise.all(['ANNOUNCEMENT','EVENT'].map(kind=>api<{items:CommunityItem[];can_manage:boolean}>('/community?kind='+kind))).then(data=>{if(active){setFeed(data.flatMap(d=>d.items));setCanManage(data[0].can_manage);}}).catch(()=>{if(active)setFeedError('Community updates could not be loaded.');});return()=>{active=false;};},[p.activeTab,refresh]);
 useEffect(()=>{if(document.documentElement.dataset.nature)homeSurface.current?.closest('.content')?.scrollTo?.({top:0});},[view]);
 useEffect(()=>{setView('');},[p.activeTab,p.homeReset]);
 const reading=dailyReadings[dailyIndex(today,dailyReadings.length)],dua=dailyDuas[dailyIndex(today,dailyDuas.length)];
 const preview=(kind:string)=>feed.find(item=>item.kind===kind);
 const services=[{label:'Islamic calendar',key:'calendar',Icon:CalendarDays},{label:'Daily Dua',key:'dua',Icon:Heart},{label:'Nearby mosques',key:'mosques',Icon:MapPin},{label:'Community services',key:'SERVICE',Icon:HandHeart},{label:'Emergency contacts',key:'emergency',Icon:Phone},{label:'My tasks',key:'tasks',Icon:ListTodo},{label:'News & updates',key:'NEWS',Icon:Newspaper}];
 const monthLabel=new Intl.DateTimeFormat(lang==='bn'?'bn-BD':'en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z'));
 const goals=current?.goals??p.goals;
 return <>
 {p.activeTab==='home'&&<div ref={homeSurface} className="workspace-home community-home">
 {view==='calendar'?<CalendarView preferenceKey={(p.preferenceKey||'oms')+'-calendar'} language={lang} onClose={()=>setView('')}/>:view==='SERVICE'?<ServicesHub language={lang} canManage={canManage} onClose={()=>setView('')} onBlood={()=>p.onNavigate('blood')} onOpen={setView}/>:view&&view!=='dua'?<CommunityPanel view={view} onClose={()=>setView('')} onChanged={()=>setRefresh(n=>n+1)}/>:<>
  <section className="home-welcome"><div className="home-avatar">{p.photo?<img src={p.photo} alt="" width={64} height={64}/>:<UserRound size={32}/>}</div><div><p>{t('Assalamu Alaikum')}</p><h2>{p.name||t('Welcome')}<VerifiedBadge verified={p.verified}/></h2><button type="button" className="home-profile-link" onClick={()=>p.onNavigate('profile')}>{t('My profile')} <ArrowRight size={13}/></button></div></section>
  <PrayerCard language={lang}/>
  <div className="community-two"><a className="community-feature" href={reading.url} target="_blank" rel="noreferrer"><BookOpen size={27}/><h3>{t('Daily Quran & Hadith')}</h3><strong>{lang==='bn'?['সূরা আশ-শারহ · ৯৪:৫–৬','সূরা আল-বাকারা · ২:২৮৬','সূরা ত্বহা · ২০:১১৪'][dailyIndex(today,dailyReadings.length)]:reading.title}</strong><p lang="bn">{reading.note}</p><small>{t('Read Quran ↗')}</small><p>{t('Hadith reminder: intentions matter.')}</p></a><button type="button" className="community-feature community-dua" onClick={()=>setView(view==='dua'?'':'dua')}><Heart size={27}/><h3>{t('Today’s Dua')}</h3><strong lang="bn">{dua.title}</strong><p lang="ar" dir="rtl">{dua.arabic}</p><small>{t(dua.source)} · {t('View meaning')}</small></button></div>
  <a className="community-hadith-source" href="https://sunnah.com/bukhari:1" target="_blank" rel="noreferrer">{t('Hadith source: Sahih al-Bukhari 1 ↗')}</a>
  {view==='dua'&&<section className="home-card"><h3 lang="bn">{dua.title}</h3><p lang="ar" dir="rtl" className="dua-arabic">{dua.arabic}</p><p lang="bn">{dua.meaning}</p><a href={dua.url} target="_blank" rel="noreferrer">{t(dua.source)} ↗</a><button type="button" onClick={()=>setView('')}>{t('Close meaning')}</button></section>}
  {feedError&&<p role="alert" className="alert">{t(feedError)}<button type="button" onClick={()=>setRefresh(n=>n+1)}>{t('Retry')}</button></p>}
  <div className="premium-quick-links" aria-label={t('Quick services')}>
   <button type="button" onClick={()=>setView('EVENT')}><CalendarDays size={26}/><span>{t('Events & activities')}</span></button>
   <button type="button" onClick={()=>setView('SERVICE')}><HandHeart size={26}/><span>{t('Community services')}</span></button>
   <button type="button" className="premium-blood-link" onClick={()=>p.onNavigate('blood')}><Droplet size={26}/><span>{t('Blood Bank')}</span></button>
   <button type="button" onClick={()=>p.onNavigate('library')}><GraduationCap size={26}/><span>{t('Syllabus & learning')}</span></button>
  </div>
  <div className="community-two premium-updates">{[{kind:'ANNOUNCEMENT',title:'Announcements',Icon:Bell},{kind:'EVENT',title:'Upcoming events',Icon:CalendarDays}].map(({kind,title,Icon})=><button type="button" className={"community-updates home-card "+(kind==='EVENT'?'home-event-card':'home-announcement-card')} key={kind} onClick={()=>setView(kind)}><Icon size={23}/><h3>{t(title)}</h3><p>{preview(kind)?.title||t(feedError?'Updates unavailable':kind==='EVENT'?'No published events yet.':'No published announcements yet.')}</p>{preview(kind)?.starts_at&&<small>{new Date(preview(kind)!.starts_at!).toLocaleString(lang==='bn'?'bn-BD':'en-GB')}</small>}<span>{t('View all →')}</span></button>)}</div>
  <button type="button" className="community-blood-banner" onClick={()=>p.onNavigate('blood')}><Droplet size={35}/><div><h3>{t('Blood Bank')}</h3><p>{t('Find a donor or help someone in need')}</p></div><ArrowRight size={24}/></button>
  <div className="community-two community-summary">
  <section className="home-card"><h3>{t('My progress')} <span>({monthLabel})</span></h3><div className="home-progress"><div className="home-progress-ring" style={{background:`conic-gradient(#167344 ${percent}%,#e5ece8 0)`}}><strong>{num(percent)}%</strong></div><div><div className="home-progress-label"><span>{t('Saved report days')}</span><strong>{num(recorded)} / {num(days)}</strong></div><progress aria-label="Saved report days this month" max={days} value={recorded}/><p>{current?t(({DRAFT:'Draft',SUBMITTED:'Submitted for review',RETURNED:'Returned for correction',REVIEWED:'Reviewed'} as Record<string,string>)[current.status]||current.status):t('No saved report this month')}</p></div></div><button className="home-text-link" type="button" onClick={()=>p.onNavigate('reports','daily')}>{t('Open daily report')} <ArrowRight size={14}/></button></section>
  <section className="home-card"><div className="home-card-heading"><h3>{t('This month’s targets')}</h3><button type="button" onClick={()=>p.onNavigate('targets')}>{t('View all')}</button></div>{goals.length?goals.map(g=>{const metric=reportMetrics.find(m=>m.key===g.metric),actual=current?.totals[g.metric]??0;return <div className="home-target" key={g.metric}><Target size={18}/><div><div><span>{t(metric?.label||g.metric)}</span><strong>{num(actual)} / {num(g.target)}</strong></div><progress aria-label={(metric?.label||g.metric)+' target progress'} value={Math.min(actual,g.target)} max={g.target}/></div></div>}):<p className="home-empty">{t('No targets assigned for this month.')}</p>}</section>
  </div>
  <section className="home-card community-explore"><div className="home-card-heading"><h3>{t('Explore services')}</h3>{canManage&&<button type="button" onClick={()=>setView('manage')}>{t('Manage content')}</button>}</div><div className="community-services">{services.map(({label,key,Icon})=><button type="button" key={key} data-service={key} onClick={()=>setView(key)}><Icon size={26}/><span>{t(label)}</span></button>)}</div></section>
 </>}
 </div>}
 <nav className="workspace-bottom-nav" aria-label="Main mobile navigation">
  <button type="button" aria-current={p.activeTab==='home'?'page':undefined} onClick={()=>{setView('');p.onNavigate('home');}}><House size={23}/><span>Home</span></button>
  <button type="button" aria-current={p.activeTab==='reports'?'page':undefined} onClick={()=>p.onNavigate('reports','daily')}><NotebookPen size={23}/><span>Reports</span></button>
  <button type="button" aria-current={p.activeTab==='library'?'page':undefined} onClick={()=>p.onNavigate('library')}><BookOpen size={23}/><span>Library</span></button>
  <button type="button" aria-current={p.activeTab==='profile'?'page':undefined} onClick={()=>p.onNavigate('profile')}><UserRound size={23}/><span>Profile</span></button>
  <button type="button" ref={p.menuTriggerRef} aria-label="Open workspace menu" aria-expanded={p.menuOpen} aria-controls="workspace-menu" onClick={p.onMenu}><Menu size={23}/><span>Menu</span></button>
 </nav>
 </>;
}
