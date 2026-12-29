'use client';
import {useEffect,useState} from 'react';
import SearchSelect from '@/components/SearchSelect';
import AddressFields from '@/components/AddressFields';
import LibraryWorkspace from '@/components/LibraryWorkspace';
import catalogs from '@/data/catalogs.json';
export default function Review(){
 const [phone,setPhone]=useState<boolean|null>(null),[tab,setTab]=useState('profile'),[value,setValue]=useState(''),[address,setAddress]=useState('Synthetic address');
 useEffect(()=>{const p=window.location.search.includes('phone=1');setPhone(p);if(p)document.documentElement.dataset.nature='night';return()=>{if(p)delete document.documentElement.dataset.nature;};},[]);
 if(phone===null)return null;
 if(!phone)return <div style={{padding:20,background:'#17372a',color:'white'}}><h1>Fixes 1 &amp; 2 · synthetic review</h1><div style={{display:'flex',gap:18,flexWrap:'wrap'}}>{[320,390,430].map(w=><iframe key={w} title={'Phone '+w} src="/ui-review-fixture/?phone=1" style={{width:w,height:844,border:'1px solid #d4bd6c'}}/>)}</div></div>;
 return <><div className="nature-backdrop" aria-hidden="true"><div className="nature-scene"/><div className="nature-light"/></div><div className="personal-shell"><main className="content"><div className="personal-workspace" style={{padding:'12px 14px 100px'}}><div className="workspace-mobile-toolbar"><strong>{tab==='profile'?'Profile settings':'Library & syllabus'}</strong></div><p style={{fontSize:12}}>Synthetic data only. Nothing is saved.</p><div style={{display:'flex',gap:10,margin:'14px 0'}}><button onClick={()=>setTab('profile')}>Profile preview</button><button onClick={()=>setTab('library')}>Library preview</button></div>{tab==='profile'?<section className="panel"><SearchSelect label="Occupation" value={value} onChange={setValue} items={catalogs.occupations}/><AddressFields label="Current address" value={address} onChange={setAddress}/></section>:<LibraryWorkspace category="SUPPORTER" books={[]} canAdd={false} onAdd={()=>{}} onManage={()=>{}} onSaved={()=>{}}/>}</div></main></div><style>{'body>aside[aria-label="Install mobile app"]{display:none!important}'}</style></>;
}
