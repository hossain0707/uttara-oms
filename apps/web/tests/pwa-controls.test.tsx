import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import PwaControls from '@/components/PwaControls';
afterEach(()=>{cleanup();vi.unstubAllGlobals();delete (navigator as Navigator&{standalone?:boolean}).standalone;});
function mode(installed:boolean){vi.stubGlobal('matchMedia',vi.fn(()=>({matches:installed,addEventListener:vi.fn(),removeEventListener:vi.fn()})));}
it('keeps installation and platform help available in a browser',()=>{
 mode(false);render(<PwaControls/>);
 expect(screen.getByRole('button',{name:'Install app · Android / iPhone'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Installation help'}));
 expect(screen.getByText(/Open in Safari/)).toBeTruthy();
});
it('removes the entire install section in Android standalone mode',()=>{
 mode(true);render(<PwaControls/>);
 expect(screen.queryByLabelText('Install mobile app')).toBeNull();
 expect(screen.queryByRole('button',{name:'Installation help'})).toBeNull();
});
it('removes the install section for iOS Home Screen mode',()=>{
 mode(false);Object.defineProperty(navigator,'standalone',{value:true,configurable:true});
 render(<PwaControls/>);expect(screen.queryByLabelText('Install mobile app')).toBeNull();
});
