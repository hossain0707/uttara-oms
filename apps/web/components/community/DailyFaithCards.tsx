'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {BookOpen,Heart,ArrowRight,X} from 'lucide-react';
import {dailyReadings,dailyHadiths,dailyDuas,dailyIndex,type DailyPassage} from '@/lib/community';
import {reportToday} from '@/lib/report-book';
import type {HomeLanguage} from '@/lib/home-language';
import './DailyFaithCards.css';
export default function DailyFaithCards({language='en',openDua=false,onCloseDua,resetKey=0}:{language?:HomeLanguage;openDua?:boolean;onCloseDua?:()=>void;resetKey?:number}){
 const bn=language==='bn',label=(en:string,bangla:string)=>bn?bangla:en;
 const [day,setDay]=useState(reportToday),[expanded,setExpanded]=useState<'reading'|'dua'|null>(null);
 const id=useId(),details=useRef<HTMLElement>(null),readingButton=useRef<HTMLButtonElement>(null),duaButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const update=()=>setDay(reportToday());const timer=setInterval(update,60000);document.addEventListener('visibilitychange',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);};},[]);
 useEffect(()=>{setExpanded(openDua?'dua':null);},[openDua,resetKey]);
 useEffect(()=>{if(expanded){details.current?.focus({preventScroll:true});details.current?.scrollIntoView?.({block:'start',behavior:'auto'});}},[expanded]);
 const reading=dailyReadings[dailyIndex(day,dailyReadings.length)],hadith=dailyHadiths[dailyIndex(day,dailyHadiths.length)],dua=dailyDuas[dailyIndex(day,dailyDuas.length)];
 const source=(p:DailyPassage)=>(bn?p.sourceBn:p.source)+(p.excerpt?label(' · excerpt',' · অংশবিশেষ'):'');
 function close(){const previous=expanded;setExpanded(null);onCloseDua?.();(previous==='reading'?readingButton:duaButton).current?.focus();}
 function passage(p:DailyPassage,kind:string){return <section className="faith-full-passage"><h4>{kind} · {bn?p.title:p.titleEn}</h4><p className="faith-arabic" lang="ar" dir="rtl">{p.arabic}</p><p lang={language}>{bn?p.meaning:p.meaningEn}</p>{bn&&<p><strong>উচ্চারণ: </strong>{p.pronunciation}</p>}<a href={p.url} target="_blank" rel="noreferrer">{source(p)} · {label('Read complete source ↗','সম্পূর্ণ পাঠ পড়ুন ↗')}</a></section>;}
 return <>
 <div className="community-two daily-faith-cards">
  <article className="community-feature faith-card"><header><BookOpen size={23} aria-hidden="true"/><h3>{label('Daily Quran & Hadith','দৈনিক কুরআন ও হাদিস')}</h3></header>
   <div className="faith-preview"><span className="faith-label">{label('Today’s verse','আজকের আয়াত')}</span><p className="faith-arabic" lang="ar" dir="rtl">{reading.arabic}</p><p className="faith-meaning" lang={language}>{bn?reading.meaning:reading.meaningEn}</p><small className="faith-reference">{source(reading)}</small></div>
   <div className="faith-preview faith-hadith"><span className="faith-label">{label('Today’s Hadith','আজকের হাদিস')}</span><p className="faith-meaning" lang={language}>{bn?hadith.meaning:hadith.meaningEn}</p><small className="faith-reference">{source(hadith)}</small></div>
   <button ref={readingButton} type="button" className="faith-details-button" aria-expanded={expanded==='reading'} aria-controls={id} onClick={()=>expanded==='reading'?close():setExpanded('reading')}>{label('Read details','বিস্তারিত পড়ুন')}<ArrowRight size={14}/></button>
  </article>
  <article className="community-feature community-dua faith-card"><header><Heart size={23} aria-hidden="true"/><h3>{label('Today’s Dua','আজকের দোয়া')}</h3></header>
   <div className="faith-preview"><span className="faith-label">{bn?dua.title:dua.titleEn}</span><p className="faith-arabic" lang="ar" dir="rtl">{dua.previewArabic||dua.arabic}</p><p className="faith-meaning faith-dua-meaning" lang={language}>{bn?(dua.previewMeaning||dua.meaning):(dua.previewMeaningEn||dua.meaningEn)}</p><small className="faith-reference">{source(dua)}</small></div>
   <button ref={duaButton} type="button" className="faith-details-button" aria-expanded={expanded==='dua'} aria-controls={id} onClick={()=>expanded==='dua'?close():setExpanded('dua')}>{label('Read details','বিস্তারিত পড়ুন')}<ArrowRight size={14}/></button>
  </article>
 </div>
 {expanded&&<section id={id} ref={details} tabIndex={-1} className="home-card faith-details" aria-label={label('Daily reading details','দৈনিক পাঠের বিস্তারিত')} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close();}}}><header><h3>{expanded==='reading'?label('Daily Quran & Hadith','দৈনিক কুরআন ও হাদিস'):label('Today’s Dua','আজকের দোয়া')}</h3><button type="button" onClick={close} aria-label={label('Close reading details','পাঠের বিস্তারিত বন্ধ করুন')}><X size={20}/></button></header>{expanded==='reading'?<>{passage(reading,label('Quran','কুরআন'))}{passage(hadith,label('Hadith','হাদিস'))}</>:passage(dua,label('Dua','দোয়া'))}<p className="faith-explanation">{label('Concise meanings are shown here. Excerpts are labelled; the linked source contains the complete passage.','এখানে সংক্ষিপ্ত অর্থ দেওয়া হয়েছে। অংশবিশেষ আলাদা করে চিহ্নিত; সম্পূর্ণ পাঠ সূত্রের লিংকে পাওয়া যাবে।')}</p></section>}
 </>;
}
