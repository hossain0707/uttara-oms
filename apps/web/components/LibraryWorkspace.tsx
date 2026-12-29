'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,BookOpen,ChevronRight} from 'lucide-react';
import {api} from '@/lib/api';
import {catalogueTrackFor} from '@/lib/library-tracks';
import type {SyllabusState} from '@/lib/syllabus';
import Library,{type ReadingBook} from './Library';
import MySyllabus from './MySyllabus';
export default function LibraryWorkspace({books,category='',canAdd,onAdd,onManage,onSaved,resetKey=0}:{books:ReadingBook[];category?:string;canAdd:boolean;onAdd:(b:ReadingBook)=>void;onManage:()=>void;onSaved:()=>void;resetKey?:number}){
 const [learning,setLearning]=useState(false),[assignment,setAssignment]=useState<SyllabusState|null>(null);
 const toggle=useRef<HTMLButtonElement>(null),back=useRef<HTMLButtonElement>(null);
 useEffect(()=>{let live=true;setAssignment(null);void api<SyllabusState>('/self/syllabus').then(s=>{if(live)setAssignment(s);}).catch(()=>{});return()=>{live=false;};},[category]);
 useEffect(()=>{setLearning(false);},[resetKey]);
 useEffect(()=>{if(learning)back.current?.focus({preventScroll:true});},[learning]);
 function browse(){setLearning(false);requestAnimationFrame(()=>toggle.current?.focus({preventScroll:true}));}
 return <div className="library-entry">
  <div hidden={learning}>
   <button ref={toggle} type="button" className="library-learning-toggle" onClick={()=>setLearning(true)}><BookOpen size={24}/><span><strong>My syllabus &amp; progress</strong><small>Your personal learning plan and settings</small></span><ChevronRight size={20}/></button>
   <Library books={books} defaultTrack={catalogueTrackFor(assignment?.category||category,assignment?.plan)} canAdd={canAdd} onAdd={onAdd} onManage={onManage}/>
  </div>
  {learning&&<><button ref={back} type="button" className="library-back" onClick={browse}><ArrowLeft size={18}/>Back to library</button><MySyllabus books={books} onAdd={onAdd} onManage={onManage} onSaved={onSaved}/></>}
 </div>;
}
