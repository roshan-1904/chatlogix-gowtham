/**
 * Product form component with all sections
 */

import { useState } from 'react';
import { ProductMediaGallery } from './ProductMediaGallery';
import { ProductImageUploader } from './ProductImageUploader';
import toast from 'react-hot-toast';
import { Button, Input } from '@chatlogix/ui';
import { EnhanceModal } from '../catalogEnhance/EnhanceModal';
import type { EnhancePreview } from '../../lib/catalogEnhance';
import { useProductForm } from '../../hooks/products/useProductForm';
import { VariantManager } from './VariantManager';
import { KeywordsInput } from './KeywordsInput';
import type { Product, ProductFormData } from '../../types/product';
import { UNIT_OPTIONS } from '../../lib/productUnits';
import { deleteProductMedia } from '../../lib/products';

interface ProductFormProps {
  product?: Product;
  onSubmit: (data: ProductFormData, pendingFiles?: File[]) => Promise<void>;
  onCancel: () => void;
  mode: 'create' | 'edit';
  isLoading?: boolean;
  /** Called after accept API persists; refresh parent state only (no second PUT). */
  onEnhanceSaved?: () => void | Promise<void>;
  /** Refresh product (e.g. embedded `media`) after gallery CRUD. */
  onMediaSaved?: () => void | Promise<void>;
}

function generateSuggestions(name: string, description?: string): string[] {
  const suggestions: string[] = [];
  if (name) {
    name.toLowerCase().split(/\s+/).forEach(word => {
      if (word.length > 2 && !suggestions.includes(word)) {
        suggestions.push(word);
      }
    });
  }
  if (description) {
    description.toLowerCase().split(/\s+/).forEach(word => {
      if (word.length > 3 && !suggestions.includes(word)) {
        suggestions.push(word);
      }
    });
  }
  return suggestions.slice(0, 10);
}

export function ProductForm({
  product,
  onSubmit,
  onCancel,
  mode,
  isLoading = false,
  onEnhanceSaved,
  onMediaSaved,
}: ProductFormProps) {
  const [enhanceOpen, setEnhanceOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const {
    formData,
    updateField,
    touchedFields,
    setTouchedField,
    fieldErrors,
    validateForm,
  } = useProductForm({ product });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      // Mark all fields as touched to show errors
      Object.keys(formData).forEach(key => setTouchedField(key));
      // Show toast error for validation failures
      const errorMessages = Object.values(fieldErrors).filter(Boolean);
      if (errorMessages.length > 0) {
        toast.error(`Please fix the following errors: ${errorMessages.join(', ')}`);
      } else {
        toast.error('Please fill in all required fields');
      }
      return;
    }

    try {
      await onSubmit(formData, pendingFiles);
    } catch (error) {
      console.error('Form submission error:', error);
      // Error toast is handled in the parent component (ProductEdit/ProductCreate)
    }
  };

  const suggestions = generateSuggestions(formData.name, formData.description);

  const handleEnhanceAccepted = async (preview: EnhancePreview) => {
    if (preview.description) {
      updateField('description', preview.description);
    }
    if (preview.keywords?.length) {
      const merged = Array.from(new Set([...(formData.keywords ?? []), ...preview.keywords]));
      updateField('keywords', merged);
    }
    if (onEnhanceSaved) {
      await onEnhanceSaved();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(e);
      }}
      className="flex flex-col lg:flex-row gap-6"
    >
      {/* Left Column - Main Form */}
      <div className="flex-1 space-y-6 min-w-0">
        {/* Basic Information */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Basic Information <span className="text-red-500">*</span>
          </h3>
          
          <div className="space-y-4">
            <div>
              <label htmlFor="pf-name" className="block text-sm font-medium text-gray-700 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <Input
                id="pf-name"
                type="text"
                value={formData.name}
                onChange={(e) => {
                  updateField('name', e.target.value);
                  setTouchedField('name');
                }}
                onBlur={() => setTouchedField('name')}
                placeholder="e.g., Rose Concentrate"
                error={touchedFields.has('name') ? fieldErrors.name : undefined}
                className="w-full"
                maxLength={255}
              />
              <p className="mt-1 text-xs text-gray-500">Enter a clear, descriptive name for your product</p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="pf-description" className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={mode === 'create' || !product?.id}
                  onClick={() => setEnhanceOpen(true)}
                >
                  Enhance with AI
                </Button>
              </div>
              {mode === 'create' || !product?.id ? (
                <p className="text-xs text-gray-500 mb-2">Save the product first to use AI enhancement.</p>
              ) : null}
              <textarea
                id="pf-description"
                value={formData.description || ''}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Describe your product..."
                rows={4}
                maxLength={2000}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <p className="mt-1 text-xs text-gray-500">Optional: Help customers understand your product</p>
            </div>

            <div>
              <label htmlFor="pf-category" className="block text-sm font-medium text-gray-700 mb-1">
                Category
              </label>
              <Input
                id="pf-category"
                type="text"
                value={formData.category || ''}
                onChange={(e) => updateField('category', e.target.value)}
                placeholder="e.g., Beverages, Food, etc."
                className="w-full"
                maxLength={100}
              />
            </div>

          </div>
        </div>

        {/* Product Photos Section (Direct Laptop Upload & Unlimited Photos) */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <span>📸</span> Product Photos
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Upload photos directly from your laptop. You can add multiple photos for customer carousel slider view.
            </p>
          </div>

          <ProductImageUploader
            existingMedia={product?.media ?? []}
            initialImageUrl={formData.imageUrl}
            disabled={isLoading}
            onImagesChange={(staged, coverUrl) => {
              updateField('imageUrl', coverUrl);
              const filesToUpload = staged.filter((s) => Boolean(s.file)).map((s) => s.file!);
              setPendingFiles(filesToUpload);
            }}
            onDeleteExistingMedia={async (mediaId) => {
              if (product?.id) {
                await deleteProductMedia(product.id, mediaId);
                await onMediaSaved?.();
              }
            }}
          />

          {mode === 'edit' && product?.id && (
            <div className="mt-6 pt-6 border-t border-gray-100">
              <details className="text-sm text-gray-600">
                <summary className="cursor-pointer font-medium text-gray-700 hover:text-emerald-700">
                  Advanced WhatsApp media & videos manager
                </summary>
                <div className="mt-3">
                  <ProductMediaGallery
                    productId={product.id}
                    initialMedia={product.media ?? []}
                    disabled={isLoading}
                    onMediaChange={() => {
                      void onMediaSaved?.();
                    }}
                  />
                </div>
              </details>
            </div>
          )}
        </div>

      {/* Pricing & Units */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Pricing & Units <span className="text-red-500">*</span>
        </h3>
        
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="pf-base-unit" className="block text-sm font-medium text-gray-700 mb-1">
                Base Unit <span className="text-red-500">*</span>
              </label>
              <select
                id="pf-base-unit"
                value={formData.baseUnit}
                onChange={(e) => {
                  updateField('baseUnit', e.target.value);
                  setTouchedField('baseUnit');
                }}
                onBlur={() => setTouchedField('baseUnit')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="" className="text-gray-500">Select unit</option>
                {UNIT_OPTIONS.map(unit => (
                  <option key={unit} value={unit} className="text-gray-900">{unit}</option>
                ))}
              </select>
              {touchedFields.has('baseUnit') && fieldErrors.baseUnit && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.baseUnit}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">e.g., kg, piece, ml, bottle</p>
            </div>

            <div>
              <label htmlFor="pf-base-quantity" className="block text-sm font-medium text-gray-700 mb-1">
                Base Quantity <span className="text-red-500">*</span>
              </label>
              <Input
                id="pf-base-quantity"
                type="number"
                value={formData.baseQuantity}
                onChange={(e) => {
                  updateField('baseQuantity', parseFloat(e.target.value) || 0);
                  setTouchedField('baseQuantity');
                }}
                onBlur={() => setTouchedField('baseQuantity')}
                min={0.001}
                max={1000000}
                step={0.001}
                autoComplete="off"
                error={touchedFields.has('baseQuantity') ? fieldErrors.baseQuantity : undefined}
                className="w-full"
              />
              <p className="mt-1 text-xs text-gray-500">Quantity for base price</p>
            </div>

            <div>
              <label htmlFor="pf-base-price" className="block text-sm font-medium text-gray-700 mb-1">
                Base Price (₹) <span className="text-red-500">*</span>
              </label>
              <Input
                id="pf-base-price"
                type="number"
                value={formData.basePrice || ''}
                onChange={(e) => {
                  const value = e.target.value === '' ? 0 : Number.parseFloat(e.target.value);
                  const newBase = Number.isNaN(value) ? 0 : value;
                  updateField('basePrice', newBase);
                  setTouchedField('basePrice');
                  if (formData.discountPercent && formData.discountPercent > 0 && newBase > 0) {
                    const recalculatedOffer = Math.round(newBase * (1 - formData.discountPercent / 100) * 100) / 100;
                    updateField('discountPrice', recalculatedOffer);
                  }
                }}
                onBlur={() => setTouchedField('basePrice')}
                min={0.01}
                step={0.01}
                autoComplete="off"
                error={touchedFields.has('basePrice') ? fieldErrors.basePrice : undefined}
                className="w-full"
              />
              <p className="mt-1 text-xs text-gray-500">Price for base quantity (in rupees)</p>
            </div>
          </div>

          {/* Discount & Special Offer Section */}
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-emerald-900 flex items-center gap-1.5">
                  <span>🏷️</span> Discount & Special Offer <span className="text-xs font-normal text-gray-500">(Optional)</span>
                </h4>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Set a discount percentage or offer price. Changing either will auto-calculate the other.
                </p>
              </div>
              {(formData.discountPercent || formData.discountPrice) ? (
                <button
                  type="button"
                  onClick={() => {
                    updateField('discountPercent', null);
                    updateField('discountPrice', null);
                  }}
                  className="text-xs text-red-600 hover:text-red-700 font-medium hover:underline"
                >
                  Clear Offer
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pf-discount-percent" className="block text-xs font-medium text-gray-700 mb-1">
                  Discount (%)
                </label>
                <Input
                  id="pf-discount-percent"
                  type="number"
                  placeholder="e.g. 10"
                  value={formData.discountPercent ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setTouchedField('discountPercent');
                    if (raw === '') {
                      updateField('discountPercent', null);
                      updateField('discountPrice', null);
                      return;
                    }
                    const percent = Number.parseFloat(raw);
                    if (Number.isNaN(percent) || percent <= 0) {
                      updateField('discountPercent', 0);
                      updateField('discountPrice', null);
                      return;
                    }
                    const clamped = Math.min(percent, 99);
                    updateField('discountPercent', clamped);
                    if (formData.basePrice > 0) {
                      const calculatedOffer = Math.round(formData.basePrice * (1 - clamped / 100) * 100) / 100;
                      updateField('discountPrice', calculatedOffer);
                    }
                  }}
                  onBlur={() => setTouchedField('discountPercent')}
                  min={1}
                  max={99}
                  step={1}
                  autoComplete="off"
                  error={touchedFields.has('discountPercent') ? fieldErrors.discountPercent : undefined}
                  className="w-full bg-white"
                />
                <p className="mt-1 text-[11px] text-gray-500">Percentage off base price (1% - 99%)</p>
              </div>

              <div>
                <label htmlFor="pf-offer-price" className="block text-xs font-medium text-gray-700 mb-1">
                  Offer Price (₹)
                </label>
                <Input
                  id="pf-offer-price"
                  type="number"
                  placeholder={formData.basePrice > 0 ? `e.g. ${Math.round(formData.basePrice * 0.9)}` : 'e.g. 450'}
                  value={formData.discountPrice ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setTouchedField('discountPrice');
                    if (raw === '') {
                      updateField('discountPrice', null);
                      updateField('discountPercent', null);
                      return;
                    }
                    const offer = Number.parseFloat(raw);
                    if (Number.isNaN(offer) || offer <= 0) {
                      updateField('discountPrice', 0);
                      updateField('discountPercent', null);
                      return;
                    }
                    updateField('discountPrice', offer);
                    if (formData.basePrice > 0 && offer < formData.basePrice) {
                      const calculatedPercent = Math.round(((formData.basePrice - offer) / formData.basePrice) * 100);
                      updateField('discountPercent', Math.min(Math.max(calculatedPercent, 1), 99));
                    }
                  }}
                  onBlur={() => setTouchedField('discountPrice')}
                  min={0.01}
                  max={formData.basePrice > 0 ? formData.basePrice - 0.01 : undefined}
                  step={0.01}
                  autoComplete="off"
                  error={touchedFields.has('discountPrice') ? fieldErrors.discountPrice : undefined}
                  className="w-full bg-white"
                />
                <p className="mt-1 text-[11px] text-gray-500">
                  {formData.basePrice > 0
                    ? `Final price customer pays (must be < ₹${formData.basePrice})`
                    : 'Final price customer pays'}
                </p>
              </div>
            </div>

            {/* Live 3D Calculation Preview Banner */}
            {formData.basePrice > 0 && formData.discountPrice && formData.discountPrice > 0 && formData.discountPrice < formData.basePrice ? (
              <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-4 text-white shadow-[0_10px_25px_-5px_rgba(15,23,42,0.5),0_0_0_1px_rgba(255,255,255,0.1)_inset]">
                <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-emerald-500/20 blur-2xl pointer-events-none" />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 drop-shadow-[0_2px_10px_rgba(20,184,166,0.6)]">
                      ₹{formData.discountPrice.toFixed(2)}
                    </span>
                    <span className="line-through text-slate-400 font-semibold text-sm">
                      ₹{formData.basePrice.toFixed(2)}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-400 via-rose-500 to-pink-500 text-white font-black text-xs px-2.5 py-1 rounded-full shadow-[0_2px_8px_rgba(244,63,94,0.4)] border border-rose-300/40">
                      🔥 {formData.discountPercent ?? Math.round(((formData.basePrice - formData.discountPrice) / formData.basePrice) * 100)}% OFF
                    </span>
                  </div>
                  <div className="text-xs font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-400/30 px-3 py-1.5 rounded-lg shrink-0">
                    Customer saves ₹{(formData.basePrice - formData.discountPrice).toFixed(2)}!
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isDivisible"
              checked={formData.isDivisible}
              onChange={(e) => updateField('isDivisible', e.target.checked)}
              className="rounded"
            />
            <label htmlFor="isDivisible" className="text-sm text-gray-700">
              Allow fractional quantities
            </label>
          </div>
          <p className="text-xs text-gray-500 ml-6">Customers can order 0.5kg, 2.5 pieces, etc.</p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="pf-min-order-qty" className="block text-sm font-medium text-gray-700 mb-1">
                Minimum Order Quantity
              </label>
              <Input
                id="pf-min-order-qty"
                type="number"
                value={formData.minOrderQuantity || ''}
                onChange={(e) => updateField('minOrderQuantity', e.target.value ? parseFloat(e.target.value) : undefined)}
                min={0.001}
                step={0.001}
                error={touchedFields.has('minOrderQuantity') ? fieldErrors.minOrderQuantity : undefined}
                className="w-full"
              />
              <p className="mt-1 text-xs text-gray-500">Minimum quantity customers must order</p>
            </div>

            <div>
              <label htmlFor="pf-max-order-qty" className="block text-sm font-medium text-gray-700 mb-1">
                Maximum Order Quantity
              </label>
              <Input
                id="pf-max-order-qty"
                type="number"
                value={formData.maxOrderQuantity || ''}
                onChange={(e) => updateField('maxOrderQuantity', e.target.value ? parseFloat(e.target.value) : undefined)}
                min={0.001}
                step={0.001}
                error={touchedFields.has('maxOrderQuantity') ? fieldErrors.maxOrderQuantity : undefined}
                className="w-full"
              />
              <p className="mt-1 text-xs text-gray-500">Maximum quantity per order</p>
            </div>
          </div>
        </div>
      </div>

      {/* Variants */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Variants (Optional)</h3>
        <VariantManager
          variants={formData.variants || []}
          onChange={(variants) => updateField('variants', variants)}
          error={fieldErrors.variants}
          productId={mode === 'edit' && product?.id ? product.id : undefined}
          productMedia={product?.media ?? []}
          onVariantMediaChange={() => {
            void onMediaSaved?.();
          }}
        />
      </div>

      </div>

      {/* Right Sidebar - Secondary Sections */}
      <div className="w-full lg:w-80 space-y-6 flex-shrink-0">
        <div className="lg:sticky lg:top-6 space-y-6">
          {/* Product Status */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Status</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => updateField('isActive', e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="isActive" className="text-sm text-gray-700">
                  Product is Active
                </label>
              </div>
              <p className="text-xs text-gray-500">
                Active products are visible to customers. Inactive products are hidden from the catalog.
              </p>
            </div>
          </div>

          {/* Tags */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Tags</h3>
            <KeywordsInput
              keywords={formData.tags || []}
              onChange={(tags) => updateField('tags', tags)}
              suggestions={suggestions}
              maxKeywords={20}
              maxLength={50}
              error={touchedFields.has('tags') ? fieldErrors.tags : undefined}
            />
            <p className="mt-2 text-xs text-gray-500">
              Add tags to categorize your product (e.g., &ldquo;diwali&rdquo;, &ldquo;combo&rdquo;, &ldquo;traditional&rdquo;)
            </p>
          </div>

          {/* Inventory */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Inventory</h3>
            
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="trackStock"
                  checked={formData.stockQuantity !== null && formData.stockQuantity !== undefined}
                  onChange={(e) => updateField('stockQuantity', e.target.checked ? 0 : undefined)}
                  className="rounded"
                />
                <label htmlFor="trackStock" className="text-sm text-gray-700">
                  Track Stock Quantity
                </label>
              </div>
              <p className="text-xs text-gray-500">Enable to manage inventory levels</p>

              {formData.stockQuantity !== null && formData.stockQuantity !== undefined && (
                <>
                  <div>
                    <label htmlFor="pf-stock-qty" className="block text-sm font-medium text-gray-700 mb-1">
                      Stock Quantity
                    </label>
                    <Input
                      id="pf-stock-qty"
                      type="number"
                      value={formData.stockQuantity}
                      onChange={(e) => updateField('stockQuantity', parseFloat(e.target.value) || 0)}
                      min={0}
                      step={0.001}
                      error={touchedFields.has('stockQuantity') ? fieldErrors.stockQuantity : undefined}
                      className="w-full"
                    />
                    <p className="mt-1 text-xs text-gray-500">Current available quantity</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="inStock"
                      checked={formData.inStock}
                      onChange={(e) => updateField('inStock', e.target.checked)}
                      className="rounded"
                    />
                    <label htmlFor="inStock" className="text-sm text-gray-700">
                      In Stock
                    </label>
                  </div>
                  <p className="text-xs text-gray-500">Mark as out of stock to prevent orders</p>
                </>
              )}
            </div>
          </div>

          {/* AI Keywords */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">AI Keywords</h3>
            
            <KeywordsInput
              keywords={formData.keywords || []}
              onChange={(keywords) => updateField('keywords', keywords)}
              suggestions={suggestions}
              maxKeywords={20}
              maxLength={50}
              error={touchedFields.has('keywords') ? fieldErrors.keywords : undefined}
            />
            <p className="mt-2 text-xs text-gray-500">
              Add words customers might use when ordering. This helps AI match products correctly.
              Examples: &ldquo;rose&rdquo;, &ldquo;juice&rdquo;, &ldquo;beverage&rdquo;, &ldquo;drink&rdquo;
            </p>
          </div>

          {/* Form Actions */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex flex-col gap-3">
              <Button
                type="submit"
                disabled={isLoading}
                isLoading={isLoading}
                className="w-full"
              >
                {mode === 'create' ? 'Create Product' : 'Save Changes'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onCancel}
                disabled={isLoading}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </div>

      {product?.id ? (
        <EnhanceModal
          isOpen={enhanceOpen}
          onClose={() => setEnhanceOpen(false)}
          entityType="product"
          entityId={product.id}
          title={`Enhance — ${formData.name || product.name}`}
          onAccepted={async (preview) => {
            await handleEnhanceAccepted(preview);
          }}
        />
      ) : null}
    </form>
  );
}

