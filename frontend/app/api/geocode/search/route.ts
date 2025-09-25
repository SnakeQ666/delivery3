import { NextRequest } from 'next/server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  if (!q.trim()) {
    return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=5`;
  const res = await fetch(url, {
    headers: {
      'Accept-Language': 'en',
      'User-Agent': 'delivery-web3/1.0 (contact: dev@example.com)'
    },
    // Cache for a short time to reduce load
    next: { revalidate: 60 },
  });

  const data = await res.json();
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
}


