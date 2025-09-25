import { NextRequest } from 'next/server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = searchParams.get('lat');
  const lon = searchParams.get('lon');
  if (!lat || !lon) {
    return new Response(JSON.stringify({ error: 'lat/lon required' }), { status: 400 });
  }

  const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=json&addressdetails=1`;
  const res = await fetch(url, {
    headers: {
      'Accept-Language': 'en',
      'User-Agent': 'delivery-web3/1.0 (contact: dev@example.com)'
    },
    next: { revalidate: 60 },
  });
  const data = await res.json();
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
}


