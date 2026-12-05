import type { Metadata } from 'next';
import ShortlistWorkspace from './workspace';
export const metadata: Metadata = {title:'Private home shortlists — HouseWorthIt',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function ShortlistsPage(){return <ShortlistWorkspace/>;}
