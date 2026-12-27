export type CalendarMode='islamic'|'bangla'|'english';
export const banglaMonths=['বৈশাখ','জ্যৈষ্ঠ','আষাঢ়','শ্রাবণ','ভাদ্র','আশ্বিন','কার্তিক','অগ্রহায়ণ','পৌষ','মাঘ','ফাল্গুন','চৈত্র'];
const DAY=86400000;
export const dateKey=(d:Date)=>d.toISOString().slice(0,10);
export function banglaDate(d:Date){
 const y=d.getUTCFullYear(),startYear=d.getTime()<Date.UTC(y,3,14)?y-1:y;
 let n=Math.floor((Date.UTC(y,d.getUTCMonth(),d.getUTCDate())-Date.UTC(startYear,3,14))/DAY),month=0;
 const febYear=startYear+1,leap=febYear%4===0&&(febYear%100!==0||febYear%400===0);
 const lengths=[31,31,31,31,31,31,30,30,30,30,leap?30:29,30];
 while(n>=lengths[month]&&month<11){n-=lengths[month];month++;}
 return {year:startYear-593,month:month+1,day:n+1,name:banglaMonths[month]};
}
export function hijriDate(d:Date,adjustment=0){const shifted=new Date(d.getTime()+adjustment*DAY);const parts=new Intl.DateTimeFormat('en-u-ca-islamic-civil-nu-latn',{timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(shifted);const n=(type:string)=>Number(parts.find(p=>p.type===type)?.value);return {year:n('year'),month:n('month'),day:n('day'),name:new Intl.DateTimeFormat('en-u-ca-islamic-civil',{timeZone:'UTC',month:'long'}).format(shifted)};}
export function calendarParts(d:Date,mode:CalendarMode,adjustment=0){return mode==='bangla'?banglaDate(d):mode==='islamic'?hijriDate(d,adjustment):{year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),name:d.toLocaleString('en',{month:'long',timeZone:'UTC'})};}
export function calendarMonth(anchor:Date,mode:CalendarMode,adjustment=0){let first=new Date(anchor);const p=calendarParts(first,mode,adjustment);first=new Date(first.getTime()-(p.day-1)*DAY);let end=new Date(first.getTime()+28*DAY);while(calendarParts(end,mode,adjustment).month===p.month)end=new Date(end.getTime()+DAY);const gridStart=new Date(first.getTime()-first.getUTCDay()*DAY),cells=[];for(let d=gridStart;d<end||cells.length%7!==0;d=new Date(d.getTime()+DAY))cells.push(new Date(d));return {first,end,cells,parts:p};}
export type Holiday={date:string;name:string;bn:string;lunar?:boolean;regional?:boolean;bank?:boolean};
export const holidaySource='https://www.bb.org.bd/mediaroom/circulars/sdad/nov292026sdadl25e.pdf';
// Official 2027 Bangladesh Bank schedule, reflecting MOPA notification of 5 November 2026.
// Published lunar holidays remain conditional on moon sighting, not confirmed sightings.
export const holidays2027:Holiday[]=[
 ['01-24','Shab-e-Barat','শবে বরাত',true],['02-21','Language Martyrs’ Day','শহীদ দিবস'],['03-05','Jumat-ul-Wida','জুমাতুল বিদা'],['03-07','Shab-e-Qadr','শবে কদর',true],
 ...['03-08','03-09','03-10','03-11','03-12'].map(d=>[d,'Eid-ul-Fitr holiday','ঈদুল ফিতরের ছুটি',true]),
 ['03-26','Independence Day','স্বাধীনতা দিবস'],['04-13','Chaitra Sankranti (hill districts only)','চৈত্র সংক্রান্তি (শুধু পার্বত্য জেলা)',false,true],['04-14','Bengali New Year','বাংলা নববর্ষ'],['05-01','May Day','মে দিবস'],
 ...['05-15','05-16','05-17','05-18','05-19','05-20'].map(d=>[d,'Eid-ul-Azha holiday','ঈদুল আজহার ছুটি',true]),['05-20','Buddha Purnima','বুদ্ধ পূর্ণিমা',true],['06-16','Ashura','আশুরা',true],['07-01','Bank holiday','ব্যাংক ছুটি',false,false,true],['08-05','July Mass Uprising Day','জুলাই গণঅভ্যুত্থান দিবস'],['08-15','Eid-e-Milad-un-Nabi','ঈদে মিলাদুন্নবী',true],['08-25','Janmashtami','জন্মাষ্টমী'],['10-09','Durga Puja','দুর্গাপূজা'],['10-10','Durga Puja','দুর্গাপূজা'],['11-07','National Revolution and Solidarity Day','জাতীয় বিপ্লব ও সংহতি দিবস'],['12-16','Victory Day','বিজয় দিবস'],['12-25','Christmas','বড়দিন'],['12-31','Bank holiday','ব্যাংক ছুটি',false,false,true]
].map(([d,name,bn,lunar,regional,bank])=>({date:'2027-'+d,name:String(name),bn:String(bn),lunar:!!lunar,regional:!!regional,bank:!!bank}));
export function occasions(d:Date,adjustment=0){const p=hijriDate(d,adjustment),key=p.month+'-'+p.day;const names:Record<string,string>={'1-1':'Islamic New Year','1-10':'Ashura','3-12':'Mawlid','7-27':'Isra and Mi’raj','8-15':'Shab-e-Barat','9-1':'Start of Ramadan','9-27':'Laylat al-Qadr','10-1':'Eid-ul-Fitr','12-9':'Day of Arafah','12-10':'Eid-ul-Azha'};return names[key]||'';}
