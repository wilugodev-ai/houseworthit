import type { Metadata } from 'next';
import { connection } from 'next/server';
import { MobileSupport } from '../mobile-information';

export const metadata: Metadata = {
  title: 'Mobile app support | HouseWorthIt',
  description: 'Get help with the HouseWorthIt mobile app, saved home scenarios, and your website account.',
};

export default async function Page() {
  await connection();
  return <MobileSupport supportEmail={process.env.SUPPORT_EMAIL?.trim()}/>;
}
