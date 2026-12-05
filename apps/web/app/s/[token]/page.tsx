import type { Metadata } from 'next';
import Recipient from '../../shortlists/recipient';
export const metadata:Metadata={title:'Your private home shortlist — HouseWorthIt',description:'A personal property shortlist. Recipient verification is required.',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function SharedShortlist({params}:{params:Promise<{token:string}>}){const {token}=await params;return <Recipient token={/^[a-f0-9]{64}$/.test(token)?token:''}/>;}
