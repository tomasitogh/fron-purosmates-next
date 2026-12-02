import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import ProductPageClient from './ProductPageClient';
import { getBaseUrl } from '@/lib/site';
import { formatPrice, getPublicPrice, productHasStock } from '@/lib/stock';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';
const baseUrl = getBaseUrl();

import { findSampleProductBySlug, SAMPLE_PRODUCTS } from '@/lib/data/sampleProducts';

// React cache() dedupes the fetch between generateMetadata and the page render
const getProductBySlug = cache(async (slug: string) => {
  try {
    const res = await fetch(`${API_URL}/products/slug/${slug}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) {
      return findSampleProductBySlug(slug) || null;
    }
    const data = await res.json();
    return data || findSampleProductBySlug(slug) || null;
  } catch (error) {
    console.error('Error fetching product:', error);
    return findSampleProductBySlug(slug) || null;
  }
});

export const revalidate = 60;

export async function generateStaticParams() {
  try {
    const res = await fetch(`${API_URL}/products`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) {
      return SAMPLE_PRODUCTS.map((p) => ({ slug: p.slug }));
    }

    const data = await res.json();
    const products = Array.isArray(data)
      ? data
      : data && Array.isArray(data.content)
        ? data.content
        : [];

    const params = products
      .filter((product: any) => product?.slug)
      .map((product: any) => ({ slug: product.slug }));

    return params.length > 0 ? params : SAMPLE_PRODUCTS.map((p) => ({ slug: p.slug }));
  } catch (error) {
    console.error('Error fetching products for generateStaticParams:', error);
    return SAMPLE_PRODUCTS.map((p) => ({ slug: p.slug }));
  }
}

function cleanDescription(text: string, maxLength = 160): string {
  const stripped = text
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length <= maxLength) return stripped;
  return `${stripped.slice(0, maxLength).replace(/\s+\S*$/, '')}…`;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const product = await getProductBySlug(resolvedParams.slug);

  if (!product) {
    // The layout template appends "| Puros Mates" automatically
    return { title: 'Producto no encontrado' };
  }

  const imageUrl = product.images?.[0]?.url || '/logo-purosmates.png';
  const description = cleanDescription(
    product.description || `${product.name} - Comprá en Puros Mates con envíos a todo el país.`
  );

  return {
    // Template in layout.tsx renders: "{name} | Puros Mates"
    title: product.name,
    description,
    alternates: {
      // Relative URL: resolved against metadataBase (single source of truth)
      canonical: `/producto/${resolvedParams.slug}`,
    },
    openGraph: {
      title: product.name,
      description,
      url: `/producto/${resolvedParams.slug}`,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: product.name }],
      type: 'website',
      locale: 'es_AR',
      siteName: 'Puros Mates',
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description,
      images: [imageUrl],
    },
  };
}

function ProductJsonLd({ product, slug }: { product: any; slug: string }) {
  const images: string[] = (product.images ?? [])
    .map((img: any) => (img.url?.startsWith('http') ? img.url : `${baseUrl}${img.url}`))
    .filter(Boolean);

  const publicPrice = getPublicPrice(product);
  const description = cleanDescription(product.description || `${product.name} - Puros Mates`, 300);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description,
    image: images.length > 0 ? images : [`${baseUrl}/logo-purosmates.png`],
    sku: product.id != null ? String(product.id) : undefined,
    url: `${baseUrl}/producto/${slug}`,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'Puros Mates',
    },
    category: product.category?.description || 'Mates',
    // Sin stock no publicamos la oferta: Google mostraría un precio que puede estar viejo.
    offers:
      publicPrice === null
        ? undefined
        : {
            '@type': 'Offer',
            url: `${baseUrl}/producto/${slug}`,
            priceCurrency: 'ARS',
            price: String(publicPrice),
            itemCondition: 'https://schema.org/NewCondition',
            availability: 'https://schema.org/InStock',
            seller: {
              '@type': 'Organization',
              name: 'Puros Mates',
            },
          },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

function BreadcrumbJsonLd({ productName, slug }: { productName: string; slug: string }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Inicio',
        item: baseUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Tienda',
        item: `${baseUrl}/shop`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: productName,
        item: `${baseUrl}/producto/${slug}`,
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export default async function ProductPage({ params }: ProductPageProps) {
  const resolvedParams = await params;
  const product = await getProductBySlug(resolvedParams.slug);

  if (!product) {
    notFound();
  }

  const slug = resolvedParams.slug;
  // Sin stock no se muestra el precio: puede haber quedado viejo.
  const publicPrice = getPublicPrice(product);
  const mainImage = product.images?.[0];
  const mainImageAlt = `${product.name}${product.category?.description ? ` - ${product.category.description}` : ''} | Puros Mates`;

  return (
    <>
      <ProductJsonLd product={product} slug={slug} />
      <BreadcrumbJsonLd productName={product.name} slug={slug} />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb visible */}
        <nav className="mb-6 text-sm text-gray-500" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/" className="transition hover:text-[#254642]">
                Inicio
              </Link>
            </li>
            <li className="before:mx-2 before:text-gray-300 before:content-['/']">
              <Link href="/shop" className="transition hover:text-[#254642]">
                Tienda
              </Link>
            </li>
            {product.category?.description && (
              <li className="before:mx-2 before:text-gray-300 before:content-['/']">
                <Link
                  href={`/shop?category=${product.category.description.toLowerCase()}`}
                  className="transition hover:text-[#254642]"
                >
                  {product.category.description}
                </Link>
              </li>
            )}
            <li className="before:mx-2 before:text-gray-300 before:content-['/']">
              <span className="text-gray-900">{product.name}</span>
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Imagen */}
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-gray-100">
            {mainImage ? (
              <Image
                src={mainImage.url}
                alt={mainImageAlt}
                fill
                className="object-contain"
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority
              />
            ) : (
              <div className="flex h-full items-center justify-center text-gray-400">
                Sin imagen
              </div>
            )}
          </div>

          {/* Detalles */}
          <div className="flex flex-col">
            <h1 className="text-3xl font-bold text-gray-900 md:text-4xl">{product.name}</h1>

            {product.category?.description && (
              <p className="mt-2 text-sm font-medium tracking-wide text-[#254642] uppercase">
                {product.category.description}
              </p>
            )}

            {publicPrice !== null && (
              <div className="mt-6">
                <span className="text-4xl font-black text-[#254642]">
                  {formatPrice(publicPrice)}
                </span>
              </div>
            )}

            {productHasStock(product) ? (
              <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                En stock
              </span>
            ) : (
              <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-700">
                Sin stock
              </span>
            )}

            {product.description && (
              <div className="mt-8">
                <h2 className="mb-3 text-sm font-semibold tracking-wider text-gray-500 uppercase">
                  Descripción
                </h2>
                <p className="leading-relaxed text-gray-600">{product.description}</p>
              </div>
            )}

            {/* CTA */}
            <div className="mt-auto pt-8">
              <ProductPageClient params={Promise.resolve({ slug })} productName={product.name} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
