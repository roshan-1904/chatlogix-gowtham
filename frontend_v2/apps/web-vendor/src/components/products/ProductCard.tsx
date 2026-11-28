/**
 * Product card component for grid view
 */

import { useState } from 'react';
import { Badge } from '@chatlogix/ui';
import { ProductImageSlider } from './ProductImageSlider';
import { formatAmountWithSymbol } from '../../utils/currency';
import type { Product } from '../../types/product';

interface ProductCardProps {
  product: Product;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
  onFixOffer?: () => void;
}

export function ProductCard({
  product,
  onEdit,
  onDelete,
  onToggleStatus,
  onFixOffer,
}: ProductCardProps) {
  const [showActions, setShowActions] = useState(false);
  const hasDiscount = typeof product.discountPrice === 'number' && product.discountPrice > 0 && product.discountPrice < product.basePrice;

  // Collect all available images for the interactive slider
  const images: string[] = [];
  if (product.media && Array.isArray(product.media)) {
    product.media
      .filter((m) => m.kind === 'image' && m.isActive !== false)
      .forEach((m) => {
        if (m.previewUrl) images.push(m.previewUrl);
      });
  }
  if (product.imageUrl && !images.includes(product.imageUrl)) {
    images.push(product.imageUrl);
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow group">
      {/* Image Area with 3D Ribbon & Multi-Image Slider */}
      <div className="relative aspect-square">
        {hasDiscount && (
          <span className="absolute top-2.5 left-2.5 z-30 bg-gradient-to-r from-amber-400 via-rose-500 to-pink-500 text-white text-[11px] font-black px-2.5 py-1 rounded-lg shadow-[0_4px_12px_rgba(244,63,94,0.45),inset_0_1px_0_rgba(255,255,255,0.4)] border border-white/40 tracking-wide flex items-center gap-1 transform -rotate-2 hover:rotate-0 transition-transform pointer-events-none">
            🔥 {product.discountPercent ?? Math.round(((product.basePrice - product.discountPrice!) / product.basePrice) * 100)}% OFF
          </span>
        )}
        <ProductImageSlider images={images} alt={product.name} />
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-medium text-gray-900 line-clamp-2 flex-1">{product.name}</h3>
          <div className="relative ml-2">
            <button
              type="button"
              onClick={() => setShowActions(!showActions)}
              className="text-gray-400 hover:text-gray-600"
            >
              ⋮
            </button>
            {showActions && (
              <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                {onFixOffer && (
                  <button
                    type="button"
                    onClick={() => {
                      onFixOffer();
                      setShowActions(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-1.5 border-b border-gray-100"
                  >
                    🏷️ Fix the Offers
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onEdit();
                    setShowActions(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleStatus();
                    setShowActions(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  {product.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete();
                    setShowActions(false);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>

        {product.description && (
          <p className="text-sm text-gray-600 line-clamp-2 mb-2">{product.description}</p>
        )}

        <div className="flex items-center justify-between mb-2">
          {hasDiscount ? (
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xl font-black text-emerald-600 drop-shadow-sm">
                {formatAmountWithSymbol(product.discountPrice! * 100)}
              </span>
              <span className="line-through text-xs text-gray-400 font-medium">
                {formatAmountWithSymbol(product.basePrice * 100)}
              </span>
            </div>
          ) : (
            <span className="text-lg font-bold text-gray-900">
              {formatAmountWithSymbol(product.basePrice * 100)}
            </span>
          )}
          <Badge variant={product.isActive ? 'success' : 'secondary'}>
            {product.isActive ? 'Active' : 'Inactive'}
          </Badge>
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>{product.baseQuantity} {product.baseUnit}</span>
          {product.stockQuantity !== undefined && (
            <>
              <span>•</span>
              <span className={product.inStock ? 'text-green-600' : 'text-red-600'}>
                Stock: {product.stockQuantity}
              </span>
            </>
          )}
        </div>

        {product.variants && product.variants.length > 0 && (
          <div className="mt-2 text-xs text-gray-500">
            {product.variants.length} variant{product.variants.length > 1 ? 's' : ''}
          </div>
        )}

        {/* 3D "Fix the Offers" Button */}
        {onFixOffer && (
          <button
            type="button"
            onClick={onFixOffer}
            className="w-full mt-3 py-2 px-3 rounded-xl text-xs font-black text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 hover:from-emerald-500 hover:to-teal-500 shadow-[0_4px_14px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.4)] active:translate-y-0.5 transition-all flex items-center justify-center gap-1.5"
          >
            🏷️ Fix the Offers {hasDiscount ? '(Edit)' : ''}
          </button>
        )}
      </div>
    </div>
  );
}

