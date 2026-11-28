/**
 * Fix the Offers Modal component with interactive live calculations
 * and an ultra-modern 3D UI preview design.
 */

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Modal, Button, Input } from '@chatlogix/ui';
import { updateProduct } from '../../lib/products';
import { formatAmountWithSymbol } from '../../utils/currency';
import type { Product } from '../../types/product';

interface FixOfferModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onOfferSaved: () => void | Promise<void>;
}

export function FixOfferModal({
  isOpen,
  onClose,
  product,
  onOfferSaved,
}: FixOfferModalProps) {
  const [discountPercent, setDiscountPercent] = useState<number | ''>('');
  const [discountPrice, setDiscountPrice] = useState<number | ''>('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize or reset when modal opens or product changes
  useEffect(() => {
    if (!product || !isOpen) {
      setDiscountPercent('');
      setDiscountPrice('');
      setError(null);
      return;
    }

    if (product.discountPercent && product.discountPercent > 0) {
      setDiscountPercent(product.discountPercent);
    } else {
      setDiscountPercent('');
    }

    if (product.discountPrice && product.discountPrice > 0) {
      setDiscountPrice(product.discountPrice);
    } else {
      setDiscountPrice('');
    }

    setError(null);
  }, [product, isOpen]);

  if (!product) return null;

  const basePrice = product.basePrice;

  // Handle Discount % Change -> Auto-calculate Offer Price
  const handlePercentChange = (valStr: string) => {
    setError(null);
    if (valStr === '') {
      setDiscountPercent('');
      setDiscountPrice('');
      return;
    }

    const percent = Number.parseFloat(valStr);
    if (Number.isNaN(percent) || percent <= 0) {
      setDiscountPercent(0);
      setDiscountPrice('');
      return;
    }

    const clampedPercent = Math.min(Math.max(percent, 1), 99);
    setDiscountPercent(clampedPercent);

    if (basePrice > 0) {
      const calculatedOffer = Math.round(basePrice * (1 - clampedPercent / 100) * 100) / 100;
      setDiscountPrice(calculatedOffer);
    }
  };

  // Handle Offer Price Change -> Auto-calculate Discount %
  const handleOfferPriceChange = (valStr: string) => {
    setError(null);
    if (valStr === '') {
      setDiscountPrice('');
      setDiscountPercent('');
      return;
    }

    const offer = Number.parseFloat(valStr);
    if (Number.isNaN(offer) || offer <= 0) {
      setDiscountPrice(0);
      setDiscountPercent('');
      return;
    }

    setDiscountPrice(offer);

    if (basePrice > 0) {
      if (offer >= basePrice) {
        setError(`Offer price must be less than regular price (${formatAmountWithSymbol(basePrice * 100)})`);
        setDiscountPercent('');
        return;
      }
      const calculatedPercent = Math.round(((basePrice - offer) / basePrice) * 100);
      setDiscountPercent(Math.min(Math.max(calculatedPercent, 1), 99));
    }
  };

  // Preset percentage shortcuts
  const applyPreset = (presetPercent: number) => {
    handlePercentChange(presetPercent.toString());
  };

  // Calculate live numbers for the 3D preview
  const numOffer = typeof discountPrice === 'number' && discountPrice > 0 && discountPrice < basePrice
    ? discountPrice
    : null;
  const numPercent = typeof discountPercent === 'number' && discountPercent > 0 && discountPercent < 100
    ? discountPercent
    : (numOffer ? Math.round(((basePrice - numOffer) / basePrice) * 100) : null);
  const savings = numOffer ? Math.round((basePrice - numOffer) * 100) / 100 : null;

  // Submit / Apply Offer
  const handleApplyOffer = async () => {
    if (numOffer === null || numPercent === null) {
      setError('Please specify a valid discount percentage or offer price');
      return;
    }

    if (numOffer >= basePrice) {
      setError(`Offer price must be less than base price (${formatAmountWithSymbol(basePrice * 100)})`);
      return;
    }

    try {
      setIsSaving(true);
      setError(null);

      await updateProduct(product.id, {
        discountPercent: numPercent,
        discountPrice: numOffer,
      });

      toast.success(`🎉 ${numPercent}% OFF Offer applied to ${product.name}!`);
      await onOfferSaved();
      onClose();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to update offer. Please try again.';
      setError(errMsg);
    } finally {
      setIsSaving(false);
    }
  };

  // Remove / Clear Offer
  const handleRemoveOffer = async () => {
    try {
      setIsSaving(true);
      setError(null);

      await updateProduct(product.id, {
        discountPercent: null,
        discountPrice: null,
      });

      toast.success(`Offer removed from ${product.name}`);
      await onOfferSaved();
      onClose();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to remove offer. Please try again.';
      setError(errMsg);
    } finally {
      setIsSaving(false);
    }
  };

  const hasExistingOffer = typeof product.discountPrice === 'number' && product.discountPrice > 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Fix the Offers 🏷️"
      size="lg"
    >
      <div className="space-y-6">
        {/* Product Summary Header */}
        <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
              {product.imageUrl ? (
                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl">📦</span>
              )}
            </div>
            <div>
              <h4 className="font-bold text-gray-900 text-sm line-clamp-1">{product.name}</h4>
              <p className="text-xs text-gray-500">
                Unit: <span className="font-medium text-gray-700">{product.baseQuantity} {product.baseUnit}</span>
                {product.category && <> • Category: <span className="font-medium text-gray-700">{product.category}</span></>}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-xs text-gray-500 block">Regular Price</span>
            <span className="text-base font-bold text-gray-900">
              {formatAmountWithSymbol(basePrice * 100)}
            </span>
          </div>
        </div>

        {/* 3D UI Live Offer Preview Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white shadow-[0_20px_45px_-12px_rgba(15,23,42,0.65),0_0_0_1px_rgba(255,255,255,0.1)_inset]">
          {/* 3D Atmospheric Glowing Orbs in Background */}
          <div className="absolute -top-16 -right-16 w-44 h-44 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-44 h-44 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

          {/* Header Bar */}
          <div className="relative z-10 flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-[11px] font-black uppercase tracking-widest text-emerald-400 drop-shadow-[0_1px_3px_rgba(16,185,129,0.5)]">
                3D Customer Live Preview
              </span>
            </div>
            {numPercent ? (
              <span className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-400 via-rose-500 to-pink-500 text-white font-black text-xs px-3 py-1 rounded-full shadow-[0_4px_12px_rgba(244,63,94,0.5),inset_0_1px_1px_rgba(255,255,255,0.6)] border border-rose-300/40 transform hover:scale-105 transition-transform">
                🔥 {numPercent}% OFF SPECIAL
              </span>
            ) : (
              <span className="text-xs text-slate-400 font-medium">Enter offer below to see 3D design</span>
            )}
          </div>

          {/* 3D Price Showcase */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
            <div>
              <span className="text-xs text-slate-400 block mb-1 font-medium">Customer Deal Price:</span>
              <div className="flex items-baseline gap-3 flex-wrap">
                {numOffer ? (
                  <>
                    <span className="text-4xl sm:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 drop-shadow-[0_4px_16px_rgba(20,184,166,0.65)]">
                      {formatAmountWithSymbol(numOffer * 100)}
                    </span>
                    <span className="text-lg line-through text-slate-400 font-semibold drop-shadow-sm">
                      {formatAmountWithSymbol(basePrice * 100)}
                    </span>
                  </>
                ) : (
                  <span className="text-3xl font-extrabold text-slate-400">
                    {formatAmountWithSymbol(basePrice * 100)}
                  </span>
                )}
                <span className="text-xs text-slate-400">
                  / {product.baseQuantity} {product.baseUnit}
                </span>
              </div>
            </div>

            {/* Savings Pill */}
            {savings && savings > 0 ? (
              <div className="sm:text-right shrink-0">
                <div className="inline-block bg-emerald-500/20 border border-emerald-400/40 rounded-xl px-3.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                  <span className="text-[10px] text-emerald-300 block uppercase font-bold tracking-wider">You Save</span>
                  <span className="text-base font-black text-emerald-300">
                    {formatAmountWithSymbol(savings * 100)}
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          {/* Conversion Callout */}
          {numPercent ? (
            <div className="relative z-10 mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-emerald-300 font-semibold">
              <span>✨ Boosts customer orders with prominent 3D offer styling</span>
              <span className="bg-white/10 px-2 py-0.5 rounded text-[11px] text-white">Save {numPercent}%</span>
            </div>
          ) : null}
        </div>

        {/* Inputs Section */}
        <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <span className="block text-xs font-bold text-gray-700 uppercase tracking-wide">
            Quick Discount Presets
          </span>
          <div className="flex flex-wrap gap-2">
            {[10, 15, 20, 25, 30, 40, 50, 60, 70].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm ${
                  discountPercent === preset
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_3px_10px_rgba(16,185,129,0.35)] scale-105'
                    : 'bg-white text-gray-700 border border-gray-300 hover:border-emerald-500 hover:text-emerald-700'
                }`}
              >
                {preset}% OFF
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Discount (%) Input */}
            <div>
              <label htmlFor="offer-discount-percent" className="block text-xs font-bold text-gray-700 mb-1">
                Discount Offer (%) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Input
                  id="offer-discount-percent"
                  type="number"
                  placeholder="e.g. 40"
                  value={discountPercent}
                  onChange={(e) => handlePercentChange(e.target.value)}
                  min={1}
                  max={99}
                  step={1}
                  autoComplete="off"
                  className="w-full bg-white pr-8 font-semibold text-gray-900"
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-gray-400 pointer-events-none">
                  %
                </span>
              </div>
              <p className="mt-1 text-[11px] text-gray-500">
                Example: Type 40 for 40% discount
              </p>
            </div>

            {/* Offer Price (₹) Input */}
            <div>
              <label htmlFor="offer-discount-price" className="block text-xs font-bold text-gray-700 mb-1">
                Calculated Offer Price (₹) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Input
                  id="offer-discount-price"
                  type="number"
                  placeholder="e.g. 600"
                  value={discountPrice}
                  onChange={(e) => handleOfferPriceChange(e.target.value)}
                  min={0.01}
                  max={basePrice > 0 ? basePrice - 0.01 : undefined}
                  step={0.01}
                  autoComplete="off"
                  className="w-full bg-white pl-7 font-semibold text-gray-900"
                />
                <span className="absolute left-3 top-2.5 text-xs font-bold text-gray-400 pointer-events-none">
                  ₹
                </span>
              </div>
              <p className="mt-1 text-[11px] text-gray-500">
                Auto-calculates from %, or type an exact price
              </p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700">
              ⚠️ {error}
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
          {hasExistingOffer ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                void handleRemoveOffer();
              }}
              className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors disabled:opacity-50"
            >
              Remove Current Offer
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSaving}
              className="w-full sm:w-auto text-xs sm:text-sm"
            >
              Cancel
            </Button>
            <button
              type="button"
              onClick={() => {
                void handleApplyOffer();
              }}
              disabled={isSaving || !numOffer}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 shadow-[0_6px_20px_rgba(16,185,129,0.38),inset_0_1px_0_rgba(255,255,255,0.4)] active:translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              {isSaving ? 'Applying...' : '🚀 Submit & Apply Offer'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
