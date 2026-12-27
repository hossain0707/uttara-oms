'use client';
import {useEffect,useRef,useState} from 'react';
import {api} from './api';
import {dailyReportFields,reportToday,type PersonalReport,type ReportEntry} from './report-book';
type Props={active:boolean;editable:boolean;consent:boolean;profileConsented:boolean;dirty:boolean;day:string;values:Record<string,string>;notes:string;report:PersonalReport|undefined;onSaved:(r:PersonalReport)=>void;onClean:()=>void};
export function dailyEntry(day:string,values:Record<string,string>,notes:string){return {day,notes,...Object.fromEntries(dailyReportFields.map(m=>[m.key,values[m.key]===undefined||values[m.key]===''?null:m.kind==='check'?values[m.key]==='true':Number(values[m.key])]))} as ReportEntry;}
export function validateDaily(values:Record<string,string>){for(const m of dailyReportFields){const raw=values[m.key];if(m.kind==='number'&&raw!==undefined&&raw!==''){const n=Number(raw);if(!Number.isFinite(n)||n<0||n>m.max||(m.step===1?!Number.isInteger(n):Math.abs(n*100-Math.round(n*100))>1e-7))return `${m.label}: enter a valid amount from 0 to ${m.max}.`;}}if(values.congregational_prayers&&(!values.prayers||Number(values.congregational_prayers)>Number(values.prayers)))return 'মোট সালাত আগে লিখুন; জামাতে সালাত মোট সালাতের বেশি হতে পারবে না।';return '';}
export function useDailyAutosave(p:Props){
 const latest=useRef(p);latest.current=p;
 const versions=useRef<Record<string,number>>({});if(p.report)versions.current[p.report.month]=Math.max(versions.current[p.report.month]||0,p.report.version);
 const [state,setState]=useState('idle'),[message,setMessage]=useState(''),[lastSaved,setLastSaved]=useState('');
 const chain=useRef(Promise.resolve()),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 function save(completed=false){
  const snapshot=latest.current;if(snapshot.day!==reportToday()||!snapshot.editable)return Promise.resolve();
  if(!snapshot.consent||!snapshot.profileConsented){setState('consent');return Promise.resolve();}
  const error=validateDaily(snapshot.values);if(error){setMessage(error);setState('error');return Promise.resolve();}
  if(!Object.values(snapshot.values).some(v=>v!=='')&&!snapshot.notes.trim()&&!snapshot.report?.entries.some(e=>e.day===snapshot.day)){if(completed){setMessage('Enter at least one daily value or note.');setState('error');}return Promise.resolve();}
  const entry=dailyEntry(snapshot.day,snapshot.values,snapshot.notes),identity=JSON.stringify(entry),month=snapshot.day.slice(0,7)+'-01';
  chain.current=chain.current.catch(()=>{}).then(async()=>{if(!alive.current)return;setState('saving');setMessage('');try{const r=await api<PersonalReport>('/self/reports/daily',{method:'PUT',keepalive:true,body:JSON.stringify({entry,expected_version:versions.current[month]||0,completed,consent:true})});versions.current[month]=r.version;if(!alive.current)return;snapshot.onSaved(r);if(latest.current.day===entry.day&&JSON.stringify(dailyEntry(latest.current.day,latest.current.values,latest.current.notes))===identity)snapshot.onClean();setLastSaved(r.daily_states?.[entry.day]?.saved_at||new Date().toISOString());setState('saved');}catch(e){if(alive.current){setState('error');setMessage((e as Error).message);}}});
  return chain.current;
 }
 const saveRef=useRef(save);saveRef.current=save;
 useEffect(()=>{if(!p.active||!p.dirty||!p.editable||!p.consent||!p.profileConsented)return;setState('pending');const t=setTimeout(()=>void saveRef.current(false),900);return()=>clearTimeout(t);},[p.active,p.dirty,p.editable,p.consent,p.profileConsented,p.day,p.values,p.notes]);
 useEffect(()=>{const flush=()=>{if(latest.current.active&&latest.current.dirty)void saveRef.current(false);};const hide=()=>{if(document.hidden)flush();};window.addEventListener('online',flush);document.addEventListener('visibilitychange',hide);return()=>{window.removeEventListener('online',flush);document.removeEventListener('visibilitychange',hide);};},[]);
 return {save,state,message,lastSaved};
}
