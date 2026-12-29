import library from '@/data/library.json';
type Entry=(typeof library.tracks)[number]['entries'][number];
export type CatalogueTrack={id:string;name:string;url:string;curated?:boolean;entries:Entry[]};
const byUrl=new Map<string,Entry>();
for(const entry of library.tracks.flatMap(t=>t.entries))if(!byUrl.has(entry.url))byUrl.set(entry.url,entry);
const unique=[...byUrl.values()];
const suggestions=(ids:string[])=>unique.filter(e=>ids.includes(e.url.split('/').pop()!));
export const catalogueTracks:CatalogueTrack[]=[
 {id:'all',name:'All books',url:'https://bjilibrary.com',entries:unique},
 {id:'supporter',name:'Supporter · suggested reading',url:'',curated:true,entries:suggestions(['94','500','70','196','6671'])},
 {id:'associate',name:'Associate · suggested reading',url:'',curated:true,entries:suggestions(['94','500','70','196','6671','4514','5310','5663'])},
 ...library.tracks,
];
export function catalogueTrackFor(category:string,plan?:string){
 if(plan&&catalogueTracks.some(t=>t.id===plan))return plan;
 return ({SUPPORTER:'supporter',ASSOCIATE:'associate',WORKER:'worker'} as Record<string,string>)[category]||'all';
}
