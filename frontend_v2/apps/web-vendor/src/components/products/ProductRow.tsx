/**
 * Product row component for table view
 */

import { useState } from 'react';
import { Badge } from '@chatlogix/ui';
import { ProductMediaImage } from './ProductMediaImage';
import { formatAmountWithSymbol } from '../../utils/currency';
import type { Product } from '../../types/product';

interface ProductRowProps {
  product: Product;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
  onFixOffer?: () => void;
  isSelected?: boolean;
  onSelect?: (selected: boolean) => void;
}

export function ProductRow({
  product,
  onEdit,
  onDelete,
  onToggleStatus,
  onFixOffer,
  isSelected = false,
  onSelect,
}: ProductRowProps) {
  const [showActions, setShowActions] = useState(false);

  return (
    <tr className={`border-b border-gray-200 hover:bg-gray-50 ${isSelected ? 'bg-gray-100' : ''}`}>
      {onSelect && (
        <td className="px-4 py-3">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={(e) => onSelect?.(e.target.checked)}
            className="rounded"
          />
        </td>
      )}
      
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-lg bg-gray-100 overflow-hidden shrink-0 border border-gray-200 shadow-xs">
            <ProductMediaImage
              src={product.media?.find((m) => m.kind === 'image' && m.isActive !== false)?.previewUrl || product.imageUrl}
              alt={product.name}
            />
            {product.media && product.media.filter((m) => m.kind === 'image' && m.isActive !== false).length > 1 && (
              <span className="absolute bottom-0 right-0 bg-black/70 text-white text-[9px] font-bold px-1 rounded-tl shadow-xs">
                +{product.media.filter((m) => m.kind === 'image' && m.isActive !== false).length}
              </span>
            )}
          </div>
          <div>
            <button
              type="button"
              onClick={onEdit}
              className="font-medium text-gray-900 hover:text-primary-500 text-left"
            >
              {product.name}
            </button>
            {product.description && (
              <p className="text-sm text-gray-500 line-clamp-1">{product.description}</p>
            )}
          </div>
        </div>
      </td>

      <td className="px-4 py-3 text-sm text-gray-700">
        {product.category || '-'}
      </td>

      <td className="px-4 py-3">
        {typeof product.discountPrice === 'number' && product.discountPrice > 0 && product.discountPrice < product.basePrice ? (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-base font-extrabold text-emerald-600 drop-shadow-sm">
                {formatAmountWithSymbol(product.discountPrice * 100)}
              </span>
              <span className="line-through text-xs font-medium text-gray-400">
                {formatAmountWithSymbol(product.basePrice * 100)}
              </span>
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-amber-500 via-rose-500 to-red-500 text-white shadow-[0_2px_8px_rgba(244,63,94,0.35),inset_0_1px_0_rgba(255,255,255,0.4)] border border-rose-300/40">
                🔥 {product.discountPercent ?? Math.round(((product.basePrice - product.discountPrice) / product.basePrice) * 100)}% OFF
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-gray-500">
                / {product.baseQuantity} {product.baseUnit}
              </span>
              {onFixOffer && (
                <button
                  type="button"
                  onClick={onFixOffer}
                  className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 transition-colors shadow-xs"
                >
                  ✏️ Edit Offer
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <div>
              <span className="font-semibold text-gray-900">
                {formatAmountWithSymbol(product.basePrice * 100)}
              </span>
              <span className="text-xs text-gray-500 ml-1">
                / {product.baseQuantity} {product.baseUnit}
              </span>
            </div>
            {onFixOffer && (
              <button
                type="button"
                onClick={onFixOffer}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-md border border-indigo-200 transition-colors shadow-xs"
              >
                🏷️ Fix the Offers
              </button>
            )}
          </div>
        )}
      </td>

      <td className="px-4 py-3">
        {product.stockQuantity !== undefined ? (
          <span className={`text-sm ${product.inStock ? 'text-green-600' : 'text-red-600'}`}>
            {product.stockQuantity} {product.baseUnit}
          </span>
        ) : (
          <span className="text-sm text-gray-400">Not tracked</span>
        )}
      </td>

      <td className="px-4 py-3">
        <Badge variant={product.isActive ? 'success' : 'secondary'}>
          {product.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </td>

      <td className="px-4 py-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowActions(!showActions)}
            className="text-gray-400 hover:text-gray-600 px-2"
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
      </td>
    </tr>
  );
}

