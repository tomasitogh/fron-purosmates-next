'use client';

import { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '@/redux/store';
import { addToCart } from '@/redux/cartSlice';
import { fetchFavorites } from '@/redux/favoritesSlice';
import { useAuth } from '@/context/AuthContext';
import toast from 'react-hot-toast';
import AuthModal from '@/components/AuthModal';
import ProductImagePreview from '@/components/ProductImagePreview';
import FavoriteButton from '@/components/FavoriteButton';
import { slugify } from '@/lib/slugify';
import ProductModal, { Product } from '@/components/ProductModal';
import ShopFilters from '@/components/ShopFilters';
import { Filter } from 'lucide-react';
import { normalizeProduct } from '@/redux/productSlice';
import { formatPrice, getPublicPrice, productHasStock } from '@/lib/stock';

interface ShopContentProps {
  initialProducts: Product[];
  initialCategories: any[];
}

type SortOption = 'relevance' | 'newest' | 'price-asc' | 'price-desc';

export default function ShopContent({ initialProducts, initialCategories }: ShopContentProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, getToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 100000]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [customizationStates] = useState<Record<number, boolean>>({});
  const [sortBy, setSortBy] = useState<SortOption>('relevance');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [sidebarCategoryIds, setSidebarCategoryIds] = useState<number[]>([]);

  const normalizeText = (text: string) => {
    return (text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  };

  const activeCategories = useMemo(() => {
    // Si existen 'Accesorios' y 'Accesorio', eliminamos 'Accesorio' (singular) que está duplicado y vacío
    const hasPluralAccesorios = (initialCategories || []).some(
      (c: any) => normalizeText(c.description) === 'accesorios'
    );

    const list = (initialCategories || [])
      .filter((c: any) => {
        if (c.active === false) return false;
        const desc = normalizeText(c.description);
        if (hasPluralAccesorios && desc === 'accesorio') return false;
        return true;
      })
      .map((c: any) => ({
        id: Number(c.id),
        // Si solo existiera 'Accesorio' en singular, mostrar 'Accesorios' en plural
        description: normalizeText(c.description) === 'accesorio' ? 'Accesorios' : c.description,
        active: true,
      }));

    // Orden estándar: Mates, Bombillas, Yerbas y Accesorios.
    // 'yerba' va antes que 'mate' en el chequeo para que "Yerba mate" no caiga en Mates.
    const priority = ['yerba', 'mate', 'bombilla', 'accesorio'];
    const order = ['mate', 'bombilla', 'yerba', 'accesorio'];
    const rank = (description: string) => {
      const desc = normalizeText(description);
      const match = priority.find((p) => desc.includes(p));
      return match ? order.indexOf(match) : -1;
    };
    return list.sort((a, b) => {
      const aIdx = rank(a.description);
      const bIdx = rank(b.description);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.id - b.id;
    });
  }, [initialCategories]);

  const categoriesParam = useMemo(() => {
    return (searchParams.get('categories') || '').trim();
  }, [searchParams]);

  const categoryParam = useMemo(() => {
    return (searchParams.get('category') || '').trim();
  }, [searchParams]);

  const findCategoryBySlug = (slug: string) => {
    const cleanSlug = normalizeText(slug);
    if (!cleanSlug) return undefined;

    return activeCategories.find((c: any) => {
      // Coincidencia por ID numérico (ej: ?category=2)
      if (String(c.id) === cleanSlug) return true;

      const catDesc = normalizeText(c.description || '');
      // Coincidencia exacta o slugificada
      if (catDesc === cleanSlug || slugify(catDesc) === cleanSlug) return true;

      // Coincidencia singular/plural en español (ej: "mate" vs "mates", "bombilla" vs "bombillas", "accesorio" vs "accesorios")
      if (cleanSlug + 's' === catDesc || catDesc + 's' === cleanSlug) return true;
      if (cleanSlug + 'es' === catDesc || catDesc + 'es' === cleanSlug) return true;

      return false;
    });
  };

  const urlCategoryIds = useMemo(() => {
    const rawParam = categoriesParam || categoryParam;
    if (rawParam) {
      const slugs = rawParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const ids: number[] = [];
      for (const slug of slugs) {
        const matched = findCategoryBySlug(slug);
        if (matched && !ids.includes(matched.id)) ids.push(matched.id);
      }
      return ids;
    }
    return [];
  }, [categoriesParam, categoryParam, activeCategories]);

  // Sync sidebar state from URL on mount and when URL changes (back/forward nav)
  useEffect(() => {
    setSidebarCategoryIds(urlCategoryIds);
  }, [urlCategoryIds]);

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchFavorites(getToken));
    }
  }, [isAuthenticated, dispatch, getToken]);

  const selectedCategoryIds = sidebarCategoryIds;

  const searchText = useMemo(() => {
    return (searchParams.get('q') || '').trim().toLowerCase();
  }, [searchParams]);

  const productSlugFromUrl = useMemo(() => {
    return searchParams.get('producto') || null;
  }, [searchParams]);

  const products = useMemo(() => {
    return (initialProducts || []).map(normalizeProduct);
  }, [initialProducts]);

  const priceRangeMemo = useMemo(() => {
    // Solo precios visibles: los productos sin stock no muestran precio (ni en el filtro).
    const prices = products.map(getPublicPrice).filter((p): p is number => p !== null);
    if (prices.length > 0) {
      return [Math.floor(Math.min(...prices)), Math.ceil(Math.max(...prices))] as [number, number];
    }
    return [0, 100000] as [number, number];
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedCategoryIds.length > 0) {
      list = list.filter((p) => {
        if (p.category?.id == null) return false;
        const pCatId = Number(p.category.id);
        if (selectedCategoryIds.includes(pCatId)) return true;

        // Si se seleccionó la categoría Accesorios, incluir también productos
        // asociados por descripción de accesorio o ID legado (3)
        const isAccesoriosSelected = selectedCategoryIds.some((id) => {
          const cat = activeCategories.find((c) => c.id === id);
          return cat && normalizeText(cat.description).includes('accesorio');
        });
        if (isAccesoriosSelected) {
          const pDesc = normalizeText(p.category.description || '');
          if (pDesc.includes('accesorio') || pCatId === 3) return true;
        }

        return false;
      });
    }

    if (searchText) {
      list = list.filter((p) => p.name.toLowerCase().includes(searchText));
    }

    // Los productos sin stock no tienen precio público: no se filtran ni ordenan por precio.
    list = list.filter((p) => {
      const price = getPublicPrice(p);
      return price === null || (price >= priceRange[0] && price <= priceRange[1]);
    });

    const sortFn = (() => {
      switch (sortBy) {
        case 'price-asc':
          return (a: Product, b: Product) => (getPublicPrice(a) ?? 0) - (getPublicPrice(b) ?? 0);
        case 'price-desc':
          return (a: Product, b: Product) => (getPublicPrice(b) ?? 0) - (getPublicPrice(a) ?? 0);
        default:
          return (a: Product, b: Product) => (b.id || 0) - (a.id || 0);
      }
    })();

    // H3: el stock total del product es la suma del stock de las variants.
    // D1 normalizer popula `product.stock` desde `totalStock` para backward
    // compat, pero usamos `totalStock ?? stock` para que el código sea
    // forward-compatible si en el futuro se elimina el campo deprecated.
    const inStock = list.filter((p) => (p.totalStock ?? p.stock) > 0);
    const outOfStock = list.filter((p) => {
      const s = p.totalStock ?? p.stock;
      return !s || s <= 0;
    });
    inStock.sort(sortFn);
    outOfStock.sort(sortFn);

    return [...inStock, ...outOfStock];
  }, [products, selectedCategoryIds, searchText, priceRange, sortBy]);

  const selectedProduct = useMemo(() => {
    if (!productSlugFromUrl) return null;
    return products.find((p) => (p.slug || slugify(p.name)) === productSlugFromUrl) || null;
  }, [productSlugFromUrl, products]);

  const handleCategoryFilterChange = (ids: number[]) => {
    setSidebarCategoryIds(ids);
  };

  const currentTitle = useMemo(() => {
    if (searchText) return `Resultados para "${searchText}"`;
    if (selectedCategoryIds.length === 1) {
      const cat = activeCategories.find((c: any) => c.id === selectedCategoryIds[0]);
      if (cat) return cat.description;
    }
    if (selectedCategoryIds.length > 1) {
      return 'Productos filtrados';
    }
    return 'Todos los Productos';
  }, [searchText, selectedCategoryIds, activeCategories]);

  const handleApplyFilters = (categoryIds: number[]) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('category'); // eliminar param viejo para evitar duplicados
    if (categoryIds.length > 0) {
      const catSlugs = categoryIds
        .map((id) => {
          const cat = activeCategories.find((c: any) => c.id === id);
          return cat?.description ? slugify(cat.description) : null;
        })
        .filter(Boolean);
      params.set('categories', catSlugs.join(','));
    } else {
      params.delete('categories');
    }
    const newUrl = params.toString() ? `/shop?${params.toString()}` : '/shop';
    router.replace(newUrl, { scroll: false });
  };

  const openProductModal = (product: Product) => {
    const slug = product.slug || slugify(product.name);
    router.push(`/shop?producto=${slug}`, { scroll: false });
  };

  const closeProductModal = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('producto');
    const newUrl = params.toString() ? `/shop?${params.toString()}` : '/shop';
    router.replace(newUrl, { scroll: false });
  };

  const handleAddToCart = async (product: Product, withCustomization: boolean = false) => {
    // G1: si el product tiene múltiples variants, no se puede agregar
    // directo — el usuario debe abrir el modal y elegir la variant.
    const hasMultipleVariants = (product.variants?.length ?? 0) > 1;
    if (hasMultipleVariants) {
      openProductModal(product);
      return;
    }
    // Single-variant (Bombilla) o legacy sin variants: agregar directo con la
    // única variant (o con placeholder variantId=0 si el backend no devuelve
    // ninguna, lo cual es edge case pre-A4).
    const onlyVariant = product.variants?.[0];
    const result = await dispatch(
      addToCart({
        ...product,
        hasCustomization: withCustomization,
        variantId: onlyVariant?.id ?? 0,
        variantSku: onlyVariant?.sku ?? '',
        variantName: onlyVariant?.name ?? '',
        variantStock: onlyVariant?.stock ?? 0,
        variantImageUrl: onlyVariant?.imageUrl,
      })
    );
    if (addToCart.fulfilled.match(result)) {
      toast.success(`Agregado: ${product.name}${withCustomization ? ' (Personalizado)' : ''}`);
    } else {
      toast.error('Este producto no tiene stock disponible');
    }
  };

  return (
    <>
      <div className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row">
          {/* Sidebar - desktop only */}
          <aside className="hidden flex-shrink-0 lg:block lg:w-72">
            <div className="sticky top-24">
              <ShopFilters
                categories={activeCategories}
                selectedCategories={selectedCategoryIds}
                onFilterChange={handleCategoryFilterChange}
                priceRange={priceRangeMemo}
                onPriceChange={setPriceRange}
                onApply={handleApplyFilters}
              />
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1">
            {/* Header with sort - desktop */}
            <div className="mb-6 hidden justify-between gap-4 sm:flex sm:items-center">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{currentTitle}</h1>
                <p className="mt-1 text-gray-600">{filteredProducts.length} productos</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">Ordenar por:</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="relevance">Relevancia</option>
                  <option value="newest">Recién agregados</option>
                  <option value="price-asc">Menor precio</option>
                  <option value="price-desc">Mayor precio</option>
                </select>
              </div>
            </div>

            {/* Mobile filter button - sticky with more spacing */}
            <div className="sticky top-20 right-0 left-0 z-30 -mx-4 px-4 sm:-mx-6 sm:hidden sm:px-6 lg:-mx-8">
              <button
                onClick={() => setIsMobileFiltersOpen(true)}
                className="my-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#254642] py-3 font-medium text-white"
              >
                <Filter size={20} />
                <span>Filtrar y Ordenar</span>
              </button>
            </div>

            {/* Mobile header */}
            <div className="mb-4 sm:hidden">
              <p className="text-xl font-bold text-gray-900">{currentTitle}</p>
              <p className="text-sm text-gray-600">{filteredProducts.length} productos</p>
            </div>

            {/* Products Grid */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
              {filteredProducts.map((product, index) => {
                // E7: "out of stock" = no hay NINGUNA variant con stock > 0.
                // Las variants con stock 0 están ocultas en el shop.
                const variants = product.variants ?? [];
                const outOfStock = !productHasStock(product);
                // Sin stock no se muestra el precio: puede haber quedado viejo.
                const publicPrice = getPublicPrice(product);
                return (
                  <div
                    key={product.id}
                    className={`flex cursor-pointer flex-col overflow-hidden rounded-lg bg-white shadow-sm transition-shadow hover:shadow-md ${outOfStock ? 'border border-gray-300 opacity-60' : ''}`}
                    onClick={() => openProductModal(product)}
                  >
                    <div className="relative aspect-square w-full bg-gray-100">
                      {outOfStock && (
                        <div className="absolute top-2 left-2 z-10 rounded-md bg-red-600 px-2 py-1 text-xs font-bold text-white">
                          Sin Stock
                        </div>
                      )}
                      <FavoriteButton productId={product.id} />
                      {product.images?.[0] ? (
                        <ProductImagePreview
                          src={product.images[0].url}
                          alt={product.name}
                          transform={{
                            scale: product.images[0].scale || 1,
                            x: product.images[0].x || 0,
                            y: product.images[0].y || 0,
                          }}
                          fill
                          priority={index < 4}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-gray-400">
                          Sin Imagen
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <h3 className="truncate text-sm font-semibold text-gray-900">
                        {product.name}
                      </h3>
                      <p className="text-xs text-gray-500 capitalize">
                        {product.category?.description}
                      </p>
                      <div className="mt-auto pt-2">
                        {publicPrice !== null && (
                          <span className="text-lg font-bold text-[#254642]">
                            {formatPrice(publicPrice)}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(product, !!customizationStates[product.id]);
                        }}
                        disabled={outOfStock}
                        className={`mt-2 w-full rounded-lg py-2 text-sm font-medium ${outOfStock ? 'cursor-not-allowed bg-gray-400 text-gray-200' : 'bg-[#254642] text-white'}`}
                      >
                        {outOfStock
                          ? 'Sin Stock'
                          : variants.length > 1
                            ? 'Elegir opciones'
                            : 'Agregar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredProducts.length === 0 && (
              <div className="py-12 text-center">
                <p className="text-lg text-gray-500">No se encontraron productos</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {isMobileFiltersOpen && (
        <ShopFilters
          categories={activeCategories}
          selectedCategories={selectedCategoryIds}
          onFilterChange={handleCategoryFilterChange}
          priceRange={priceRangeMemo}
          onPriceChange={setPriceRange}
          onApply={handleApplyFilters}
          isMobile
          onCloseMobile={() => setIsMobileFiltersOpen(false)}
          sortBy={sortBy}
          onSortChange={(value) => setSortBy(value as SortOption)}
        />
      )}

      {selectedProduct && <ProductModal product={selectedProduct} onClose={closeProductModal} />}

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </>
  );
}
