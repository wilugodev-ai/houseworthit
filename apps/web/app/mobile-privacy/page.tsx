import type { Metadata } from 'next';
import { connection } from 'next/server';
import { MobilePrivacy } from '../mobile-information';

export const metadata: Metadata = {
  title: 'Mobile app privacy policy | HouseWorthIt',
  description: 'How HouseWorthIt handles calculator inputs, saved estimates, sharing, and optional website accounts.',
};

export default async function Page() {
  await connection();
  return <MobilePrivacy supportEmail={process.env.SUPPORT_EMAIL?.trim()}/>;
}
