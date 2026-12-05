import { createMarketLoader } from '../../lib/market';

export const dynamic = 'force-dynamic';

const loadMarket = createMarketLoader();

export async function GET() {
  const series = await loadMarket();
  return Response.json({ series }, { headers: { 'Cache-Control': 'no-store' } });
}
