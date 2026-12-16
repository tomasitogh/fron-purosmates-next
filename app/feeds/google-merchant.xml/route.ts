import { buildMerchantFeed, type FeedProduct } from '@/lib/merchantFeed';
import { getBaseUrl } from '@/lib/site';

// Merchant Center lo lee una vez por día: con regenerarlo cada hora alcanza.
export const revalidate = 3600;

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';

async function getProducts(): Promise<FeedProduct[]> {
  try {
    const res = await fetch(`${API_URL}/products`, { next: { revalidate: 3600 } });
    if (!res.ok) {
      console.error('Feed de Merchant Center: el backend respondió', res.status);
      return [];
    }
    const data = (await res.json()) as unknown;
    if (Array.isArray(data)) return data as FeedProduct[];
    if (
      data &&
      typeof data === 'object' &&
      Array.isArray((data as { content?: unknown }).content)
    ) {
      return (data as { content: FeedProduct[] }).content;
    }
    return [];
  } catch (error) {
    // El build corre sin backend: devolvemos un feed vacío en lugar de fallar.
    console.error('Feed de Merchant Center: no se pudieron traer productos', error);
    return [];
  }
}

export async function GET() {
  const body = buildMerchantFeed(await getProducts(), getBaseUrl());
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
