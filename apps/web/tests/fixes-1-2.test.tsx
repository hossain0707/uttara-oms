import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {useState} from 'react';
import {suggestionLayout} from '@/lib/suggestion-layout';
import {catalogueTrackFor,catalogueTracks} from '@/lib/library-tracks';
import SearchSelect from '@/components/SearchSelect';
import LibraryWorkspace from '@/components/LibraryWorkspace';
import {api} from '@/lib/api';
vi.mock('@/lib/api',()=>({api:vi.fn()}));
beforeEach(()=>{vi.spyOn(HTMLInputElement.prototype,'getBoundingClientRect').mockReturnValue({left:16,top:120,bottom:164,width:280,right:296,height:44,x:16,y:120,toJSON:()=>({})});});
afterEach(()=>{cleanup();vi.clearAllMocks();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('keeps suggestions within the visual viewport when a keyboard reduces screen height',()=>{
 const r={left:20,top:420,bottom:464,width:350},v={left:0,top:0,width:390,height:500};
 const p=suggestionLayout(r,v)!;
 expect(p.transform).toBe('translateY(-100%)');expect(p.top-p.maxHeight).toBeGreaterThanOrEqual(8);expect(p.top).toBeLessThan(r.top);
 const narrow=suggestionLayout({...r,left:-30,width:500},{left:10,top:300,width:320,height:300})!;
 expect(narrow.left).toBeGreaterThanOrEqual(18);expect(narrow.left+narrow.width).toBeLessThanOrEqual(322);
 expect(suggestionLayout({...r,top:800,bottom:844},v)).toBeNull();
});
it('portals outside clipped forms, responds to viewport changes and preserves touch selection',()=>{
 const viewport=Object.assign(new EventTarget(),{offsetLeft:0,offsetTop:0,width:390,height:700});vi.stubGlobal('visualViewport',viewport);
 const selected=vi.fn();function Form(){const [value,setValue]=useState('');return <div style={{overflow:'hidden'}}><SearchSelect label="Occupation" value={value} onChange={setValue} onSelect={selected} items={[{id:'engineer',name:'Engineer',bn:'প্রকৌশলী'}]}/></div>;}
 const {container}=render(<Form/>);const input=screen.getByRole('combobox');
 vi.spyOn(input,'getBoundingClientRect').mockReturnValue({left:20,top:300,bottom:344,width:350,right:370,height:44,x:20,y:300,toJSON:()=>({})});
 fireEvent.focus(input);const list=screen.getByRole('listbox');expect(container.contains(list)).toBe(false);
 const menu=list.parentElement!;expect(menu.style.top).toBe('350px');
 act(()=>{viewport.height=420;viewport.dispatchEvent(new Event('resize'));});expect(menu.style.transform).toBe('translateY(-100%)');
 fireEvent.pointerDown(screen.getByRole('option'));fireEvent.click(screen.getByRole('option'));
 expect(selected).toHaveBeenCalledWith(expect.objectContaining({id:'engineer'}));expect((input as HTMLInputElement).value).toBe('প্রকৌশলী');expect(screen.queryByRole('listbox')).toBeNull();
 fireEvent.focus(input);fireEvent.keyDown(input,{key:'Escape'});expect(screen.queryByRole('listbox')).toBeNull();
});
it('keeps suggestion menus in an open modal top layer',()=>{
 const {container}=render(<dialog open><SearchSelect label="Area" value="" onChange={vi.fn()} items={[{id:'one',name:'Uttara'}]}/></dialog>);
 fireEvent.focus(screen.getByRole('combobox'));expect(screen.getByRole('listbox').closest('dialog')).toBe(container.querySelector('dialog'));
});
const state={version:1,category:'RUKON',category_source:'official',settings:{},stage:'EXISTING',plan:'annual-a',missing:[],local_approved:false,managed:false,progress:{},year:2026,higher_study:false,note:''};
const props=()=>({books:[],category:'SUPPORTER',canAdd:true,onAdd:vi.fn(),onManage:vi.fn(),onSaved:vi.fn()});
it('opens the catalogue without a learning form, applies the official plan, and retains filters on return',async()=>{
 vi.mocked(api).mockImplementation(async path=>path.endsWith('/catalog')?{tracks:[],version:'test'}:state);
 render(<LibraryWorkspace {...props()}/>);
 expect(screen.getByLabelText('Find a book')).toBeTruthy();expect(screen.queryByLabelText('Education level')).toBeNull();
 await waitFor(()=>expect((screen.getByLabelText('Syllabus') as HTMLSelectElement).value).toBe('annual-a'));
 fireEvent.change(screen.getByLabelText('Syllabus'),{target:{value:'worker'}});fireEvent.change(screen.getByLabelText('Find a book'),{target:{value:'namaz'}});
 fireEvent.click(screen.getByRole('button',{name:/My syllabus & progress/}));expect(screen.queryByRole('textbox',{name:'Find a book'})).toBeNull();
 await screen.findByRole('button',{name:'Learning details'});fireEvent.click(screen.getByRole('button',{name:'Back to library'}));
 expect((screen.getByLabelText('Find a book') as HTMLInputElement).value).toBe('namaz');expect((screen.getByLabelText('Syllabus') as HTMLSelectElement).value).toBe('worker');
 expect(vi.mocked(api).mock.calls.some(([,opts])=>opts?.method==='PUT')).toBe(false);
});
it('allows immediate browsing when assignment lookup fails and labels curated suggestions honestly',async()=>{
 vi.mocked(api).mockRejectedValue(new Error('Unavailable'));render(<LibraryWorkspace {...props()}/>);
 expect((screen.getByLabelText('Syllabus') as HTMLSelectElement).value).toBe('supporter');expect(screen.getByText(/Optional app-curated suggestions/)).toBeTruthy();
 expect(screen.getAllByRole('link',{name:'Read on BJILibrary'}).length).toBeGreaterThan(0);expect(screen.queryByText(/Section includes reading alternatives/)).toBeNull();
 await act(async()=>{});expect(screen.queryByText('Unavailable')).toBeNull();
});
it('does not guess Rukon education and deduplicates catalogues without changing membership',()=>{
 expect(catalogueTrackFor('RUKON')).toBe('all');expect(catalogueTrackFor('WORKER')).toBe('worker');expect(catalogueTrackFor('WORKER','rukon-b')).toBe('rukon-b');
 for(const track of catalogueTracks)expect(new Set(track.entries.map(e=>e.url)).size).toBe(track.entries.length);
});
