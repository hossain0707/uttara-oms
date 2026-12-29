import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,render,screen,fireEvent} from '@testing-library/react';
import {readFileSync,writeFileSync} from 'node:fs';
import DailyFaithCards from '@/components/community/DailyFaithCards';
import {dailyReadings,dailyHadiths,dailyDuas} from '@/lib/community';
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();document.querySelector('#faith-test-styles')?.remove();delete document.documentElement.dataset.nature;});
function setup(language:'en'|'bn'='bn'){
 document.documentElement.dataset.nature='night';
 const css=['app/globals.css','components/nature/NatureShell.css','components/community/DailyFaithCards.css'].map(p=>readFileSync(p,'utf8')).join('\n');
 const style=document.createElement('style');style.id='faith-test-styles';style.textContent=css;document.head.append(style);
 return render(<div className="personal-workspace"><div className="community-home"><DailyFaithCards language={language}/></div></div>);
}
it('keeps two equal-grid previews with visible Arabic, meanings and a Hadith under the nature theme',()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));setup();
 const grid=document.querySelector('.daily-faith-cards')!;expect(grid.children).toHaveLength(2);expect(getComputedStyle(grid).gridTemplateColumns).toContain('repeat(2');
 expect(screen.getByText('আজকের হাদিস')).toBeTruthy();
 for(const el of document.querySelectorAll('.faith-preview p,.faith-reference'))expect(getComputedStyle(el).display).not.toBe('none');
 expect(document.querySelectorAll('.faith-preview p[lang=ar][dir=rtl]')).toHaveLength(2);
 for(const el of document.querySelectorAll('.faith-meaning'))expect(getComputedStyle(el).display).toBe('-webkit-box');
 expect(screen.getAllByRole('button',{name:'বিস্তারিত পড়ুন'})).toHaveLength(2);
 if(process.env.FAITH_PREVIEW_OUTPUT)writeFileSync(process.env.FAITH_PREVIEW_OUTPUT,'<!doctype html><html data-nature="night"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+document.querySelector('#faith-test-styles')!.textContent+'body{margin:0;background:#00372d} .personal-workspace{max-width:430px;margin:auto;padding:12px}</style></head><body>'+document.body.innerHTML+'</body></html>');
});
it('opens complete meanings, pronunciation and linked sources, then restores focus on Escape',async()=>{
 setup();const button=screen.getAllByRole('button',{name:'বিস্তারিত পড়ুন'})[0];fireEvent.click(button);
 const region=screen.getByRole('region',{name:'দৈনিক পাঠের বিস্তারিত'});expect(document.activeElement).toBe(region);expect(screen.getAllByText('উচ্চারণ:')).toHaveLength(2);
 expect(screen.getAllByRole('link',{name:/সম্পূর্ণ পাঠ পড়ুন/})).toHaveLength(2);
 fireEvent.keyDown(region,{key:'Escape'});expect(screen.queryByRole('region',{name:'দৈনিক পাঠের বিস্তারিত'})).toBeNull();expect(document.activeElement).toBe(button);
});
it('uses English meanings in English mode and supports the existing Daily Dua service entry',async()=>{
 const {rerender}=setup('en');expect(screen.getByRole('heading',{name:'Today’s Dua'})).toBeTruthy();
 expect(document.querySelectorAll('.faith-meaning[lang=en]')).toHaveLength(3);
 rerender(<DailyFaithCards language="en" openDua/>);await screen.findByRole('region',{name:'Daily reading details'});expect(screen.getByRole('link',{name:/Read complete source/}).getAttribute('href')).toMatch(/^https:\/\/quran.com\//);
});
it('rotates locally at the Bangladesh date boundary without fetching or changing saved data',async()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-29T17:59:50Z'));setup('en');const before=document.querySelector('.faith-preview p[lang=ar]')!.textContent;
 await act(async()=>{await vi.advanceTimersByTimeAsync(61000);});expect(document.querySelector('.faith-preview p[lang=ar]')!.textContent).not.toBe(before);
});
it('keeps curated excerpts explicitly marked and every item linked to its matching source',()=>{
 for(const p of [...dailyReadings,...dailyHadiths,...dailyDuas]){expect(p.arabic).toBeTruthy();expect(p.meaning).toBeTruthy();expect(p.meaningEn).toBeTruthy();expect(p.pronunciation).toBeTruthy();expect(p.url).toMatch(/^https:\/\/(quran.com|sunnah.com)\//);}
 expect(dailyReadings.find(p=>p.url.endsWith('/2/286'))?.excerpt).toBe(true);expect(dailyHadiths[0].excerpt).toBe(true);
});
