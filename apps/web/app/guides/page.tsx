import type { Metadata } from 'next';
import GuideDirectory from './guide-directory';

export const metadata: Metadata = {
  title: 'Homebuyer and rental property guides | HouseWorthIt',
  description: 'Work through two Florida property decisions: compare the cash and five-year cost of two mortgages, or find the occupancy a rental needs to cover its costs.',
};

export default function GuidesPage() {
  return <GuideDirectory/>;
}
