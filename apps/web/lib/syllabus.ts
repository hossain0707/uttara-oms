export type SyllabusSettings={education:''|'SECONDARY_OR_BELOW'|'HIGHER_SECONDARY_OR_ABOVE';stage:''|'CANDIDATE'|'EXISTING';higher_study:boolean};
export type SyllabusState={version:number;category:string;category_source:string;settings:Partial<SyllabusSettings>;stage:string;plan:string;missing:string[];local_approved:boolean;managed:boolean;assignment_mode?:string;progress:Record<string,{count:number;choice:string;saved_at?:string}>;year:number;higher_study:boolean;note:string};
export type SyllabusBook={title:string;label:string;url:string};
export type SyllabusTask={id:string;title:string;kind:string;target:number;scope:string;books:SyllabusBook[]};
export type SyllabusTrack={id:string;name:string;url:string;published:boolean;annual:boolean;requirements:SyllabusTask[]};
export type SyllabusCatalog={version:string;checked_on:string;tracks:SyllabusTrack[]};
export const defaultSyllabusSettings:SyllabusSettings={education:'',stage:'',higher_study:false};
