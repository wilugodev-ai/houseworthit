import type { Metadata } from 'next';
import RentalBreakEvenGuide from './rental-break-even-guide';

export const metadata: Metadata = {
  title: 'How much vacancy can a rental afford? | HouseWorthIt',
  description: 'Work through a Florida rental’s break-even occupancy, the rent needed to cover one empty month, and the cash cost of a second month without a tenant.',
};

export default function RentalBreakEvenPage() {
  return <RentalBreakEvenGuide/>;
}
