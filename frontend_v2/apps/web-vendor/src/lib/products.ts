/**
 * Product API service
 * Handles all product-related API calls with price conversion
 */

import { tokenStorage } from '@chatlogix/auth';
import { apiClient, API_URL } from './api';
import { rupeesToPaise, paiseToRupees } from '../utils/price';
import type {
  Product,
  ProductFormData,
  ProductFilters,
  ProductStats,
  BulkOperationResult,
  ProductMedia,
  ProductMediaUploadUrlResponse,
  ProductMediaCommitInput,
} from '../types/product';

interface RawVariant {
  label?: string;
  attributes?: Record<string, string>;
  sku?: string;
  unit?: string;
  baseQuantity?: number | string;
  price?: number | string;
  isDivisible?: boolean;
  isActive?: boolean;
}

interface RawPricingObject {
  pricing?: Record<string, number>;
  isDivisible?: boolean;
}

interface RawProduct
  extends Omit<
    Product,
    | 'variants'
    | 'discountPercent'
    | 'discountPrice'
    | 'stockQuantity'
    | 'baseQuantity'
    | 'minOrderQuantity'
    | 'maxOrderQuantity'
  > {
  variants?: string | RawVariant[] | RawPricingObject | Record<string, RawVariant> | null;
  discountPercent?: number | string | null;
  discountPrice?: number | null;
  stockQuantity?: number | string | null;
  baseQuantity: number | string;
  minOrderQuantity?: number | string | null;
  maxOrderQuantity?: number | string | null;
}

type RawProductsResponse =
  | RawProduct[]
  | {
      products?: RawProduct[];
      total?: number;
      page?: number;
      pageSize?: number;
    };

/**
 * Convert Product from API (paise) to display format (rupees)
 */
function convertProductFromAPI(product: RawProduct): Product {
  // Handle variants: ensure it's an array before mapping
  let variants: Product['variants'] = undefined;
  if (product.variants) {
    let variantsArray: RawVariant[] = [];

    if (Array.isArray(product.variants)) {
      // Variants is already an array - process normally
      variantsArray = product.variants;
    } else if (typeof product.variants === 'string') {
      // Variants is a JSON string - try to parse it
      try {
        const parsed: unknown = JSON.parse(product.variants);
        if (Array.isArray(parsed)) {
          variantsArray = parsed as RawVariant[];
        } else if (parsed && typeof parsed === 'object') {
          const parsedObj = parsed as Record<string, unknown>;
          // Check if it's the API format with pricing object
          if (parsedObj.pricing && typeof parsedObj.pricing === 'object') {
            const pricingObj = parsedObj.pricing as Record<string, number>;
            const parsedDivisible = Boolean(parsedObj.isDivisible);
            const pricingKeys = Object.keys(pricingObj);
            variantsArray = pricingKeys
              .map((key): RawVariant | null => {
                // Parse key like "1box" or "2box" to extract quantity and unit
                const match = key.match(/^(\d+)(.+)$/);
                if (match) {
                  const quantity = parseInt(match[1], 10);
                  const unit = match[2] || product.baseUnit || 'box';
                  return {
                    unit,
                    baseQuantity: quantity,
                    price: pricingObj[key],
                    isDivisible: parsedDivisible,
                  };
                }
                return null;
              })
              .filter((item): item is RawVariant => item !== null);
          } else {
            const recordObj = parsed as Record<string, RawVariant>;
            const keys = Object.keys(recordObj);
            if (keys.length > 0 && keys.every((k) => !isNaN(Number(k)))) {
              // It's an object with numeric keys, convert to array
              variantsArray = keys.map((k) => recordObj[k]);
            } else {
              // It's a single variant object, wrap it in an array
              variantsArray = [parsed as RawVariant];
            }
          }
        }
      } catch (e) {
        console.warn('Failed to parse variants JSON string:', e);
      }
    } else if (typeof product.variants === 'object') {
      const variantsObj = product.variants as RawPricingObject & Record<string, unknown>;
      // Check if it's the API format with pricing object
      if (variantsObj.pricing && typeof variantsObj.pricing === 'object') {
        const pricingObj = variantsObj.pricing;
        const pricingKeys = Object.keys(pricingObj);
        variantsArray = pricingKeys
          .map((key): RawVariant | null => {
            // Parse key like "1box" or "2box" to extract quantity and unit
            const match = key.match(/^(\d+)(.+)$/);
            if (match) {
              const quantity = parseInt(match[1], 10);
              const unit = match[2] || product.baseUnit || 'box';
              return {
                unit,
                baseQuantity: quantity,
                price: pricingObj[key], // Price is already in paise from API
                isDivisible: Boolean(variantsObj.isDivisible || product.isDivisible),
              };
            }
            return null;
          })
          .filter((item): item is RawVariant => item !== null);
      } else {
        const recordObj = product.variants as Record<string, RawVariant>;
        const keys = Object.keys(recordObj);
        if (keys.length > 0 && keys.every((k) => !isNaN(Number(k)))) {
          // It's an object with numeric keys, convert to array
          variantsArray = keys.map((k) => recordObj[k]);
        } else {
          // It's a single variant object, wrap it in an array
          variantsArray = [product.variants as RawVariant];
        }
      }
    }

    // Process the variants array if we have one
    if (variantsArray.length > 0) {
      variants = variantsArray.map((v) => {
        // Determine if price is in paise or rupees
        let priceInRupees = typeof v.price === 'number' ? v.price : Number(v.price || 0);
        const basePriceInPaise = product.basePrice || 0;

        // If variant price is much smaller than basePrice (less than 1/10th),
        // it's likely already in rupees. Otherwise, assume it's in paise.
        if (basePriceInPaise > 0 && priceInRupees > 0 && priceInRupees < basePriceInPaise / 10) {
          // Already in rupees, use as-is
        } else if (priceInRupees >= 1000) {
          // Large value, likely in paise - convert to rupees
          priceInRupees = paiseToRupees(priceInRupees);
        }

        return {
          label: v.label || undefined,
          attributes: v.attributes && typeof v.attributes === 'object' ? v.attributes : undefined,
          sku: v.sku || undefined,
          unit: v.unit || product.baseUnit || '',
          baseQuantity: Number(v.baseQuantity) || 1,
          price: priceInRupees,
          isDivisible: Boolean(v.isDivisible),
          isActive: v.isActive !== false,
        };
      });
    }
  }

  const media: ProductMedia[] | undefined = Array.isArray(product.media)
    ? product.media.map((m) => ({ ...m }))
    : undefined;

  return {
    ...product,
    basePrice: paiseToRupees(product.basePrice), // Convert to rupees for display
    discountPercent:
      product.discountPercent !== null && product.discountPercent !== undefined
        ? Number(product.discountPercent)
        : undefined,
    discountPrice:
      product.discountPrice !== null &&
      product.discountPrice !== undefined &&
      product.discountPrice > 0
        ? paiseToRupees(product.discountPrice)
        : undefined,
    variants,
    media,
    stockQuantity: product.stockQuantity ? Number(product.stockQuantity) : undefined,
    baseQuantity: Number(product.baseQuantity),
    minOrderQuantity: product.minOrderQuantity ? Number(product.minOrderQuantity) : undefined,
    maxOrderQuantity: product.maxOrderQuantity ? Number(product.maxOrderQuantity) : undefined,
  };
}

/**
 * Convert Product to API format (paise)
 */
function convertProductToAPI(product: Partial<ProductFormData>): Record<string, unknown> {
  // Handle variants: convert to array format expected by backend schema
  let variants: Array<Record<string, unknown>> | undefined = undefined;
  if (product.variants && Array.isArray(product.variants) && product.variants.length > 0) {
    // Backend expects variants as an array of VariantSchema objects
    // Each variant should have: unit, baseQuantity, price (in paise as integer), isDivisible
    variants = product.variants.map((variant) => {
      const v: Record<string, unknown> = {
        unit: variant.unit,
        baseQuantity: variant.baseQuantity,
        price: rupeesToPaise(variant.price),
        isDivisible: variant.isDivisible ?? false,
        isActive: variant.isActive !== false,
      };
      if (variant.label) v.label = variant.label;
      if (variant.sku) v.sku = variant.sku;
      if (variant.attributes && Object.keys(variant.attributes).length > 0) {
        v.attributes = variant.attributes;
      }
      return v;
    });
  }

  // Prepare the API payload - only include fields that should be sent
  const apiData: Record<string, unknown> = {};

  // Basic Information
  if (product.name !== undefined) apiData.name = product.name;
  if (product.description !== undefined) {
    apiData.description = product.description === '' ? undefined : product.description;
  }
  if (product.category !== undefined) {
    apiData.category = product.category === '' ? undefined : product.category;
  }
  if (product.imageUrl !== undefined) {
    apiData.imageUrl = product.imageUrl === '' ? undefined : product.imageUrl;
  }
  if (product.tags !== undefined) {
    apiData.tags = Array.isArray(product.tags) ? product.tags : [];
  }

  // Pricing & Units
  if (product.baseUnit !== undefined) apiData.baseUnit = product.baseUnit;
  if (product.baseQuantity !== undefined) apiData.baseQuantity = product.baseQuantity;
  if (product.basePrice !== undefined && product.basePrice > 0) {
    apiData.basePrice = rupeesToPaise(product.basePrice); // Convert to paise (integer)
  }
  if (product.discountPercent !== undefined) {
    apiData.discountPercent =
      product.discountPercent === null || product.discountPercent === 0
        ? null
        : Math.round(product.discountPercent);
  }
  if (product.discountPrice !== undefined) {
    apiData.discountPrice =
      product.discountPrice === null || product.discountPrice === 0
        ? null
        : rupeesToPaise(product.discountPrice);
  }
  if (product.isDivisible !== undefined) apiData.isDivisible = product.isDivisible;
  if (product.minOrderQuantity !== undefined) apiData.minOrderQuantity = product.minOrderQuantity;
  if (product.maxOrderQuantity !== undefined) apiData.maxOrderQuantity = product.maxOrderQuantity;

  // Variants - only include if we have variants
  if (variants !== undefined && Array.isArray(variants) && variants.length > 0) {
    apiData.variants = variants;
  }

  // Inventory
  if (product.stockQuantity !== undefined && product.stockQuantity !== null) {
    apiData.stockQuantity = product.stockQuantity;
  }
  if (product.inStock !== undefined) apiData.inStock = product.inStock;

  // AI Keywords
  if (product.keywords !== undefined) {
    apiData.keywords = Array.isArray(product.keywords) ? product.keywords : [];
  }

  // Status
  if (product.isActive !== undefined) apiData.isActive = product.isActive;

  return apiData;
}

/**
 * Get products with filtering and pagination
 */
export async function getProducts(
  filters?: ProductFilters
): Promise<{ products: Product[]; total: number; page: number; pageSize: number }> {
  const params = new URLSearchParams();

  if (filters?.category) params.append('category', filters.category);
  if (filters?.isActive !== undefined) params.append('isActive', String(filters.isActive));
  if (filters?.search) params.append('search', filters.search);
  if (filters?.inStock !== undefined) params.append('inStock', String(filters.inStock));
  if (filters?.page) params.append('page', String(filters.page));
  if (filters?.pageSize) params.append('pageSize', String(filters.pageSize));

  const response = await apiClient.get<RawProductsResponse>(`/products?${params.toString()}`);

  // Handle both paginated response and array response (for backward compatibility)
  if (!Array.isArray(response) && response.products && typeof response.total === 'number') {
    // Paginated response format
    return {
      products: response.products.map(convertProductFromAPI),
      total: response.total,
      page: response.page || filters?.page || 1,
      pageSize: response.pageSize || filters?.pageSize || 20,
    };
  } else if (Array.isArray(response)) {
    // Array response format (backward compatibility)
    return {
      products: response.map(convertProductFromAPI),
      total: response.length,
      page: filters?.page || 1,
      pageSize: filters?.pageSize || 20,
    };
  } else {
    // Fallback
    return {
      products: [],
      total: 0,
      page: filters?.page || 1,
      pageSize: filters?.pageSize || 20,
    };
  }
}

/**
 * Get single product by ID
 */
export async function getProduct(id: string): Promise<Product> {
  const product = await apiClient.get<RawProduct>(`/products/${id}`);
  return convertProductFromAPI(product);
}

/**
 * Create a new product
 */
export async function createProduct(
  product: Omit<ProductFormData, 'isActive'> & { isActive?: boolean }
): Promise<Product> {
  const apiData = convertProductToAPI(product);
  const created = await apiClient.post<RawProduct>('/products', apiData);
  return convertProductFromAPI(created);
}

/**
 * Update an existing product
 */
export async function updateProduct(id: string, product: Partial<ProductFormData>): Promise<Product> {
  const apiData = convertProductToAPI(product);

  try {
    const updated = await apiClient.put<RawProduct>(`/products/${id}`, apiData);
    return convertProductFromAPI(updated);
  } catch (error: unknown) {
    // Log the full error for debugging
    console.error('Update product error:', error);
    if (error instanceof Error && error.message) {
      console.error('Error message:', error.message);
    }
    throw error;
  }
}

/**
 * Delete a product (soft delete)
 */
export async function deleteProduct(id: string): Promise<void> {
  return apiClient.delete(`/products/${id}`);
}

/**
 * Bulk update products
 */
export async function bulkUpdateProducts(
  action: 'activate' | 'deactivate' | 'delete',
  ids: string[]
): Promise<BulkOperationResult> {
  return apiClient.post('/products/bulk', { action, ids });
}

/**
 * Get all unique categories for the vendor
 */
export async function getCategories(): Promise<string[]> {
  const response = await apiClient.get<{ categories: string[] }>('/products/categories');
  return response.categories || [];
}

/**
 * Get product statistics
 */
// -- Product media (docs/PRODUCT_MEDIA.md §10) --------------------------------

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 16 * 1024 * 1024;
const MAX_MEDIA_PER_PRODUCT = 50;

const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PRODUCT_VIDEO_TYPES = ['video/mp4', 'video/3gpp'];

function compactS3ErrorBody(text: string, max = 320): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  return normalized.length <= max ? normalized : `${normalized.slice(0, max)}...`;
}

function buildProductMediaS3Error(xhr: XMLHttpRequest): Error {
  const status = xhr.status || 0;
  const statusText = xhr.statusText || 'unknown';
  const body = xhr.responseText?.trim();
  const snippet = body ? compactS3ErrorBody(body) : null;
  return new Error(
    `Upload failed (${status} ${statusText})${snippet ? `: ${snippet}` : ''}.`,
  );
}

/** Map API header names to what XMLHttpRequest expects for S3 presigned PUTs. */
function normalizeS3HeaderName(key: string): string {
  const lower = key.toLowerCase();
  if (lower === 'contenttype' || lower === 'content-type') return 'Content-Type';
  if (lower === 'contentlength' || lower === 'content-length') return 'Content-Length';
  if (lower === 'tagging') return 'x-amz-tagging';
  return key;
}

/** Same-origin PUT through the API (avoids S3 bucket CORS). */
export function uploadProductMediaViaApi(
  uploadUrl: string,
  file: File,
  requiredHeaders: Record<string, string>,
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  const token = tokenStorage.getToken();
  const url = uploadUrl.startsWith('http')
    ? uploadUrl
    : `${API_URL}${uploadUrl.startsWith('/') ? uploadUrl : `/${uploadUrl}`}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    for (const [rawKey, value] of Object.entries(requiredHeaders)) {
      const name = normalizeS3HeaderName(rawKey);
      xhr.setRequestHeader(name, value);
    }
    if (!Object.keys(requiredHeaders).some((k) => normalizeS3HeaderName(k).toLowerCase() === 'content-type')) {
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    }

    if (onProgress) {
      xhr.upload.addEventListener('progress', (evt) => {
        if (evt.lengthComputable) onProgress(evt.loaded, evt.total);
      });
    }

    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(buildProductMediaS3Error(xhr));
    xhr.onerror = () => reject(new Error('Upload network error. Check API connectivity.'));
    xhr.send(file);
  });
}

export function uploadProductMediaToS3(
  presignedUrl: string,
  file: File,
  requiredHeaders: Record<string, string>,
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presignedUrl);

    const applied = new Set<string>();
    for (const [rawKey, value] of Object.entries(requiredHeaders)) {
      const name = normalizeS3HeaderName(rawKey);
      if (!applied.has(name.toLowerCase())) {
        xhr.setRequestHeader(name, value);
        applied.add(name.toLowerCase());
      }
    }
    if (!applied.has('content-length')) {
      xhr.setRequestHeader('Content-Length', String(file.size));
    }
    if (!applied.has('x-amz-tagging')) {
      xhr.setRequestHeader('x-amz-tagging', 'ChatLogixMediaClass=catalog');
    }

    if (onProgress) {
      xhr.upload.addEventListener('progress', (evt) => {
        if (evt.lengthComputable) onProgress(evt.loaded, evt.total);
      });
    }

    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(buildProductMediaS3Error(xhr));
    xhr.onerror = () =>
      reject(new Error('Upload network error. Check CORS or connectivity.'));
    xhr.send(file);
  });
}

export async function requestProductMediaUploadUrl(
  productId: string,
  params: { filename: string; contentType: string; sizeBytes: number; variantSku?: string },
): Promise<ProductMediaUploadUrlResponse> {
  return apiClient.post<ProductMediaUploadUrlResponse>(
    `/products/${productId}/media/upload-url`,
    params,
  );
}

export async function commitProductMedia(
  productId: string,
  body: ProductMediaCommitInput,
): Promise<ProductMedia> {
  return apiClient.post<ProductMedia>(`/products/${productId}/media/commit`, body);
}

export async function listProductMedia(
  productId: string,
  options?: { includeInactive?: boolean },
): Promise<ProductMedia[]> {
  const qs = options?.includeInactive ? '?includeInactive=true' : '';
  const res = await apiClient.get<{ media: ProductMedia[] }>(
    `/products/${productId}/media${qs}`,
  );
  return res.media ?? [];
}

export async function updateProductMedia(
  productId: string,
  mediaId: string,
  patch: { label?: string | null; sortOrder?: number; isActive?: boolean },
): Promise<ProductMedia> {
  return apiClient.request<ProductMedia>(`/products/${productId}/media/${mediaId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function reorderProductMedia(
  productId: string,
  orderedIds: string[],
): Promise<ProductMedia[]> {
  const res = await apiClient.post<{ media: ProductMedia[] }>(
    `/products/${productId}/media/reorder`,
    { orderedIds },
  );
  return res.media ?? [];
}

export async function deleteProductMedia(productId: string, mediaId: string): Promise<void> {
  await apiClient.delete(`/products/${productId}/media/${mediaId}`);
}

export {
  MAX_IMAGE_BYTES as PRODUCT_MEDIA_MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES as PRODUCT_MEDIA_MAX_VIDEO_BYTES,
  MAX_MEDIA_PER_PRODUCT,
  PRODUCT_IMAGE_TYPES,
  PRODUCT_VIDEO_TYPES,
};

export async function getProductStats(id: string): Promise<ProductStats> {
  const stats = await apiClient.get<{
    totalOrders: number;
    totalRevenue: number; // Already in rupees from backend
    averageOrderQuantity: number;
    lastOrderedAt: string | null;
  }>(`/products/${id}/stats`);
  
  return {
    ...stats,
    totalRevenue: stats.totalRevenue // Already converted to rupees by backend
  };
}

