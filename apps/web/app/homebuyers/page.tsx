import type { Metadata } from 'next';
import HomebuyerWorkspace from './homebuyer-workspace';

export const metadata: Metadata = { title: 'Florida homebuyers — HouseWorthIt', description: 'Estimate a Florida home budget, review ownership and closing costs, and plan your next steps with your agent and lender.' };

export default function HomebuyersPage() { return <HomebuyerWorkspace/>; }
