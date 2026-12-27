'use client';
import {useEffect,useState} from 'react';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
export default function PwaControls(){
 const [install,setInstall]=useState<InstallEvent|null>(null),[help,setHelp]=useState(false),[installed,setInstalled]=useState(false),[ready,setReady]=useState(false),[waiting,setWaiting]=useState<ServiceWorker|null>(null);
 useEffect(()=>{
  const mode=window.matchMedia('(display-mode: standalone)');
  const syncDisplayMode=()=>setInstalled(mode.matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone));
  syncDisplayMode();setReady(true);
  mode.addEventListener?.('change',syncDisplayMode);
  window.addEventListener('pageshow',syncDisplayMode);
  const prompt=(event:Event)=>{event.preventDefault();setInstall(event as InstallEvent);};
  const done=()=>{setInstalled(true);setInstall(null);};
  window.addEventListener('beforeinstallprompt',prompt);window.addEventListener('appinstalled',done);
  let registration:ServiceWorkerRegistration|undefined;
  const check=()=>{void registration?.update().catch(()=>{});};
  let active=true;
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
   if(!active)return;registration=reg;if(reg.waiting)setWaiting(reg.waiting);
   reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(active&&worker.state==='installed'&&navigator.serviceWorker.controller)setWaiting(worker);});});
  }).catch(()=>{});
  window.addEventListener('focus',check);
  return()=>{active=false;mode.removeEventListener?.('change',syncDisplayMode);window.removeEventListener('pageshow',syncDisplayMode);window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',done);window.removeEventListener('focus',check);};
 },[]);
 async function add(){if(install){await install.prompt();await install.userChoice;setInstall(null);}else setHelp(true);}
 function update(){if(!window.confirm('Save any unfinished report or profile changes before reloading. Reload now?'))return;if(waiting){navigator.serviceWorker.addEventListener('controllerchange',()=>window.location.reload(),{once:true});waiting.postMessage({type:'ACTIVATE_UPDATE'});}else window.location.reload();}
 return <>
 {ready&&!installed&&<aside aria-label="Install mobile app" style={{padding:'12px 20px',textAlign:'center',background:'#edf5ef',color:'#103c2f'}}>
 <button type="button" onClick={()=>void add()}>Install app · Android / iPhone</button>
 <button type="button" style={{marginLeft:12}} onClick={()=>setHelp(!help)}>Installation help</button>
 {help&&<div><p><strong>Android:</strong> Open this website in Chrome and choose Install app or Add to Home screen from its menu.</p><p><strong>iPhone / iPad:</strong> Open in Safari → Share → Add to Home Screen → Open as Web App (if shown) → Add.</p><p>Use the same account and permissions. Internet is required. Updates load on reopening; save unfinished work before reloading.</p></div>}
 </aside>}
 {waiting&&<aside aria-label="App update" style={{padding:'12px 20px',textAlign:'center',background:'#edf5ef',color:'#103c2f'}}><p role="status">App update available. <button type="button" onClick={update}>Reload after saving</button></p></aside>}
 </>;
}
