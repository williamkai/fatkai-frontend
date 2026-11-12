import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  ProductCategoryRead,
  ProductPublicListRead,
  ProductPublicRead,
  ProductVariantCartRead,
} from '../types'

export function createCategory(overrides: Partial<ProductCategoryRead> = {}): ProductCategoryRead {
  return { id: 3, name: '配件', sort_order: 0, is_active: true, ...overrides }
}

export function createProductListItem(
  overrides: Partial<ProductPublicListRead> = {},
): ProductPublicListRead {
  return {
    id: 5,
    category_id: 3,
    category_name: '配件',
    name: '棒球帽',
    description: '純棉材質\n手洗晾乾',
    variants: createProduct().variants,
    cover_image_url: '/v1/files/public/cap.png',
    min_price: 1390,
    has_multiple_prices: true,
    ...overrides,
  }
}

export function createProduct(overrides: Partial<ProductPublicRead> = {}): ProductPublicRead {
  return {
    id: 5,
    category_id: 3,
    category_name: '配件',
    name: '棒球帽',
    description: '純棉材質\n手洗晾乾',
    variants: [
      { id: 10, name: '藍色', price: 1390, is_listed: true, sort_order: 0 },
      { id: 11, name: '紅色', price: 1490, is_listed: true, sort_order: 1 },
    ],
    images: [
      { file_id: 7, url: '/v1/files/public/cover.png', sort_order: 0 },
      { file_id: 8, url: 'https://example.com/second.png', sort_order: 1 },
    ],
    ...overrides,
  }
}

export function createResponse<T>(data: T): ApiResponse<T> {
  return { result: true, data }
}

export function createCartVariant(
  overrides: Partial<ProductVariantCartRead> = {},
): ProductVariantCartRead {
  return {
    id: 10,
    name: '藍色',
    price: 1390,
    product_id: 5,
    product_name: '棒球帽',
    cover_image_url: '/v1/files/public/cap.png',
    is_purchasable: true,
    ...overrides,
  }
}

export function createProductPage(
  items: ProductPublicListRead[] = [],
): ApiResponse<PaginatedData<ProductPublicListRead>> {
  return createResponse({ items, total: items.length, page: 1, per_page: 12, total_pages: 1 })
}

export function createDeferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
} {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise): void => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}
