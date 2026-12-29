import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {useState} from 'react';
import {api} from '@/lib/api';
import BloodBank from '@/components/BloodBank';
import AddressFields from '@/components/AddressFields';
import AccountVerification from '@/components/AccountVerification';
import VerificationNotice,{useVerification} from '@/components/VerificationNotice';
import VerifiedBadge from '@/components/VerifiedBadge';
vi.mock('@/lib/api',()=>({api:vi.fn()}));
afterEach(()=>{cleanup();vi.clearAllMocks();vi.restoreAllMocks();});
it('uses a division-only search without requiring a private street address',()=>{
 vi.spyOn(HTMLInputElement.prototype,'getBoundingClientRect').mockReturnValue({left:16,top:100,bottom:144,width:280,right:296,height:44,x:16,y:100,toJSON:()=>({})});
 function Form(){const [area,setArea]=useState('Legacy public area');return <AddressFields blood label="Donor area" value={area} onChange={setArea}/>;}
 render(<Form/>);
 const details=screen.getByRole('textbox',{name:'Area / optional public location details'}) as HTMLTextAreaElement;
 expect(details.value).toBe('Legacy public area');
 fireEvent.focus(screen.getByRole('combobox',{name:'Division'}));fireEvent.change(screen.getByRole('combobox',{name:'Division'}),{target:{value:'ঢাকা'}});fireEvent.click(screen.getByRole('option',{name:/ঢাকা/}));
 expect(screen.getByRole('combobox',{name:'District'}).matches(':disabled')).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'Use selected donor area'}));expect(details.value).toBe('Dhaka');expect(details.maxLength).toBe(160);
 fireEvent.change(screen.getByRole('combobox',{name:'Division'}),{target:{value:'Sylhet'}});expect(screen.getByRole('combobox',{name:'District'}).matches(':disabled')).toBe(true);
});
it('shows pending approval independently of profile editing and only badges verified accounts',async()=>{
 vi.mocked(api).mockResolvedValue({verified:false,verification_status:'PENDING',notices:[]});
 function Status(){const {value}=useVerification();return <><VerificationNotice value={value} onRead={vi.fn()}/><VerifiedBadge verified={value?.verified}/></>;}
 const {unmount}=render(<Status/>);await screen.findByText('Waiting for Admin Approval');expect(screen.queryByRole('img',{name:'Administrator-verified account'})).toBeNull();unmount();
 render(<VerifiedBadge verified/>);expect(screen.getByRole('img',{name:'Administrator-verified account'})).toBeTruthy();
});
it('reviews an account with its expected revision, without granting roles',async()=>{
 const item={id:'synthetic',name:'New User',email:'new@example.invalid',active:true,category:'SUPPORTER',verified:false,verification_status:'PENDING',review_id:'review-1',created_at:''};
 vi.mocked(api).mockImplementation(async(path,opts)=>opts?.method==='POST'?{verified:true}:{items:[item],total:1,counts:{PENDING:1}});
 render(<AccountVerification/>);await screen.findByText('New User');fireEvent.click(screen.getByRole('button',{name:'Review account'}));fireEvent.change(screen.getByRole('textbox',{name:'Message to user (optional)'}),{target:{value:'Welcome'}});fireEvent.click(screen.getByRole('button',{name:'Confirm review'}));
 await waitFor(()=>expect(vi.mocked(api).mock.calls.some(([path,opts])=>path==='/verification/accounts/synthetic/review'&&opts?.method==='POST'&&JSON.parse(String(opts.body)).expected_review_id==='review-1')).toBe(true));
 expect(vi.mocked(api).mock.calls.some(([path])=>path.includes('/roles'))).toBe(false);
});

it('requires a hospital area before a blood request can advance',()=>{
 render(<BloodBank initialView="create" onProfile={vi.fn()}/>);fireEvent.change(screen.getByRole('combobox',{name:'Blood group'}),{target:{value:'A+'}});fireEvent.click(screen.getByRole('button',{name:'Continue'}));
 expect((screen.getByRole('textbox',{name:'Area / optional public location details'}) as HTMLTextAreaElement).required).toBe(true);
});
