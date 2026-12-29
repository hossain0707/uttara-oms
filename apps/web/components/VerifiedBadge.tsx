import {BadgeCheck} from 'lucide-react';
export default function VerifiedBadge({verified=false}:{verified?:boolean}){return verified?<BadgeCheck size={19} color="#159455" aria-label="Administrator-verified account" role="img" style={{display:'inline-block',verticalAlign:'middle',marginLeft:6}}/>:null;}
