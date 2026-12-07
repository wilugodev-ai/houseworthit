import type { Metadata } from 'next';
import LoanEstimateGuide from './loan-estimate-guide';

export const metadata: Metadata = {
  title: 'How to compare two Loan Estimates | HouseWorthIt',
  description: 'Follow two offers for the same home to compare monthly payments, cash to close and five-year borrowing costs. Then compare your own Loan Estimates.',
};

export default function Page() {
  return <LoanEstimateGuide/>;
}
