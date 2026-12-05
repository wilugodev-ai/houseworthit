import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'HouseWorthIt', short_name: 'HouseWorthIt',
    description: 'Plan a Florida home purchase, compare rental investments, and estimate federal property deductions.',
    start_url: '/', scope: '/', display: 'standalone', orientation: 'any',
    background_color: '#203d36', theme_color: '#203d36',
    categories: ['finance', 'lifestyle'], prefer_related_applications: false,
    icons: [
      { src: '/app-icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app-icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Home calculator', url: '/homebuyers#calculator' },
      { name: 'Property investors', url: '/investors' },
      { name: 'My profile', url: '/account/profile' },
    ],
  };
}
