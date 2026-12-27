export type CommunityItem={id:string;kind:'ANNOUNCEMENT'|'EVENT'|'NEWS'|'SERVICE'|'TASK';title:string;description?:string;category?:string;location?:string;link?:string;starts_at:string|null;expires_at:string|null;created_at:string;published:boolean;archived:boolean;completed:boolean;version:number};
export const dailyReadings=[
 {title:'Surah Ash-Sharh · 94:5–6',note:'কষ্টের মধ্যেও আল্লাহর অনুগ্রহ ও স্বস্তির আশা রাখুন।',url:'https://quran.com/94/5-6'},
 {title:'Surah Al-Baqarah · 2:286',note:'নিজের সাধ্যের মধ্যে দায়িত্ব পালন করুন এবং আল্লাহর সাহায্য চান।',url:'https://quran.com/2/286'},
 {title:'Surah Taha · 20:114',note:'উপকারী জ্ঞান বৃদ্ধির জন্য আল্লাহর কাছে প্রার্থনা করুন।',url:'https://quran.com/20/114'}
];
export const dailyDuas=[
 {title:'জ্ঞান বৃদ্ধির দোয়া',arabic:'رَبِّ زِدْنِي عِلْمًا',meaning:'হে আমার রব, আমার জ্ঞান বাড়িয়ে দিন।',source:'Quran 20:114',url:'https://quran.com/20/114'},
 {title:'দুনিয়া ও আখিরাতের কল্যাণ',arabic:'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',meaning:'হে আমাদের রব, দুনিয়া ও আখিরাতে কল্যাণ দিন এবং আগুনের শাস্তি থেকে রক্ষা করুন।',source:'Quran 2:201',url:'https://quran.com/2/201'}
];
export function dailyIndex(day:string,length:number){return Math.floor(Date.parse(day+'T12:00:00Z')/86400000)%length;}
export const EMERGENCY_SOURCE='https://www.gov.uk/foreign-travel-advice/bangladesh/getting-help';
