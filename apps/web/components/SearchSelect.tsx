"use client";
import {useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {suggestionLayout} from '@/lib/suggestion-layout';
import './SearchSelect.css';
export type Choice = {id:string; name:string; bn?:string; aliases?:string[]; group?:string};
export const searchText = (value:string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[\u200c\u200d]/g,'').replace(/\s+/g,' ').trim();
export function matchesChoice(item:Choice, query:string) {
 const text=searchText([item.name,item.bn,...(item.aliases||[]),item.group].filter(Boolean).join(' '));
 return searchText(query).split(' ').every(word=>text.includes(word));
}
export default function SearchSelect({label,value,onChange,onSelect,items,disabled=false,placeholder='',maxLength=250}:{label:string;value:string;onChange:(value:string)=>void;onSelect?:(item:Choice)=>void;items:Choice[];disabled?:boolean;placeholder?:string;maxLength?:number}) {
 const id=useId(),input=useRef<HTMLInputElement>(null),menu=useRef<HTMLDivElement>(null),suppressFocus=useRef(false);
 const [open,setOpen]=useState(false),[active,setActive]=useState(-1),[host,setHost]=useState<Element|null>(null),[position,setPosition]=useState<ReturnType<typeof suggestionLayout>>(null);
 const results=items.filter(x=>matchesChoice(x,value)).slice(0,30);
 const close=()=>{setOpen(false);setActive(-1);};
 const pick=(item:Choice)=>{onChange(item.bn||item.name);onSelect?.(item);close();};
 useLayoutEffect(()=>{
  if(!open||disabled){setPosition(null);return;}
  const element=input.current;if(!element)return;
  // A menu in a modal must stay in that dialog's top layer.
  setHost(element.closest('dialog[open]')||document.body);
  const update=()=>{const v=window.visualViewport;setPosition(suggestionLayout(element.getBoundingClientRect(),{left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||window.innerWidth,height:v?.height||window.innerHeight}));};
  update();window.addEventListener('resize',update);window.addEventListener('scroll',update,true);
  window.visualViewport?.addEventListener('resize',update);window.visualViewport?.addEventListener('scroll',update);
  return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);window.visualViewport?.removeEventListener('resize',update);window.visualViewport?.removeEventListener('scroll',update);};
 },[open,disabled]);
 useLayoutEffect(()=>{if(open&&active>=0)menu.current?.querySelector('[aria-selected=true]')?.scrollIntoView?.({block:'nearest'});},[open,active]);
 const expanded=open&&!disabled&&!!host&&!!position;
 return <div className="form-field suggestion-field"><label htmlFor={id}>{label}</label><input ref={input} id={id} className="input" role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded?id+'-list':undefined} aria-activedescendant={expanded&&active>=0&&results[active]?id+'-'+active:undefined} autoComplete="off" maxLength={maxLength} disabled={disabled} placeholder={placeholder} value={value} onFocus={()=>{if(!suppressFocus.current)setOpen(true);}} onBlur={close} onChange={e=>{onChange(e.target.value);setOpen(true);setActive(-1);}} onKeyDown={e=>{
  if(e.nativeEvent.isComposing)return;
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(i=>e.key==='ArrowDown'?Math.min(i+1,results.length-1):Math.max(i-1,0));}
  if(e.key==='Enter'&&expanded){e.preventDefault();if(active>=0&&results[active])pick(results[active]);else if(results.length===1)pick(results[0]);}
 }}/>{expanded&&createPortal(<div ref={menu} className="suggestion-menu" style={position!}><ul role="listbox" id={id+'-list'} aria-label={label+' suggestions'}>{results.map((x,i)=><li role="option" id={id+'-'+i} aria-selected={i===active} key={x.id} onPointerDown={e=>e.preventDefault()} onMouseDown={e=>e.preventDefault()} onClick={()=>pick(x)}><strong>{x.bn||x.name}</strong>{x.bn&&<span className="suggestion-option-detail">{x.name}</span>}{x.group&&<small className="suggestion-option-detail">{x.group.split(' / ')[0]}</small>}</li>)}</ul><p className="suggestion-help">{results.length?'Showing up to 30 matches. Type more to narrow the list.':'No listed match. You can keep your own wording.'}</p><button type="button" className="suggestion-close" onMouseDown={e=>e.preventDefault()} onClick={()=>{close();suppressFocus.current=true;input.current?.focus({preventScroll:true});suppressFocus.current=false;}}>Close suggestions</button></div>,host!)}</div>;
}
