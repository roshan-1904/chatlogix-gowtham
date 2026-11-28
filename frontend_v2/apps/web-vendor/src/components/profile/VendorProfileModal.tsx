import React, { useState, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@chatlogix/auth';
import { Badge, Button, Modal } from '@chatlogix/ui';
import toast from 'react-hot-toast';
import { useVendorConfig } from '../../hooks/useVendorConfig';
import { updateBusinessInfo } from '../../api/settings';
import { formatWalletAmount } from '../../utils/currency';
import { ProfileSuccessAnimation } from './ProfileSuccessAnimation';

interface VendorProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
}

function getInitials(businessName: string): string {
  const letters = businessName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return letters.join('').toUpperCase() || '?';
}

/**
 * Resizes, center-crops, and compresses an image file to a lightweight avatar data URL (160x160 JPEG, ~10KB)
 */
async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.onload = () => {
        const targetSize = 160;
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const cropSize = Math.min(width, height);
        const cropX = (width - cropSize) / 2;
        const cropY = (height - cropSize) / 2;

        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context is unavailable'));
          return;
        }

        ctx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, targetSize, targetSize);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);
        resolve(compressedDataUrl);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function formatInstagramUrl(handleOrUrl: string): string {
  if (!handleOrUrl) return '';
  if (handleOrUrl.startsWith('http://') || handleOrUrl.startsWith('https://')) {
    return handleOrUrl;
  }
  const clean = handleOrUrl.replace(/^@/, '').trim();
  return `https://instagram.com/${clean}`;
}

function formatFacebookUrl(nameOrUrl: string): string {
  if (!nameOrUrl) return '';
  if (nameOrUrl.startsWith('http://') || nameOrUrl.startsWith('https://')) {
    return nameOrUrl;
  }
  const clean = nameOrUrl.replace(/^@/, '').trim();
  return `https://facebook.com/${clean}`;
}

function formatWebsiteUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return `https://${url.trim()}`;
}

const CATEGORY_OPTIONS = [
  'Grocery & Supermarket',
  'Restaurant & Cafe',
  'Fashion & Apparel',
  'Electronics & Gadgets',
  'Bakery & Sweets',
  'Pharmacy & Health',
  'Home & Living',
  'Hardware & Electricals',
  'General Store',
  'Other',
];

export function VendorProfileModal({
  isOpen,
  onClose,
  onLogout,
}: VendorProfileModalProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: vendor } = useVendorConfig();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedAddress, setCopiedAddress] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    businessName: '',
    shopAddress: '',
    phone: '',
    email: '',
    category: '',
    profilePictureUrl: null as string | null,
    instagram: '',
    facebook: '',
    website: '',
    bio: '',
  });

  const prevIsOpenRef = useRef(false);

  // Sync form data ONLY when modal transitions from closed -> open
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setFormData({
        businessName: vendor?.businessName ?? '',
        shopAddress: vendor?.shopAddress ?? '',
        phone: vendor?.phone ?? user?.phoneNumber ?? '',
        email: vendor?.email ?? '',
        category: vendor?.category ?? '',
        profilePictureUrl: vendor?.profilePictureUrl ?? null,
        instagram: vendor?.instagram ?? '',
        facebook: vendor?.facebook ?? '',
        website: vendor?.website ?? '',
        bio: vendor?.bio ?? '',
      });
      setIsEditing(false);
      setShowSuccessAnimation(false);
      setError(null);
      setSuccessMsg(null);
      setCopiedAddress(false);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, vendor, user?.phoneNumber]);

  // Keep form data in sync when vendor data loads initially (only when NOT editing and NOT in success screen)
  useEffect(() => {
    if (isOpen && !isEditing && !showSuccessAnimation && vendor) {
      setFormData((prev) => ({
        businessName: vendor.businessName ?? prev.businessName,
        shopAddress: vendor.shopAddress ?? prev.shopAddress,
        phone: vendor.phone ?? user?.phoneNumber ?? prev.phone,
        email: vendor.email ?? prev.email,
        category: vendor.category ?? prev.category,
        profilePictureUrl: vendor.profilePictureUrl ?? prev.profilePictureUrl,
        instagram: vendor.instagram ?? prev.instagram,
        facebook: vendor.facebook ?? prev.facebook,
        website: vendor.website ?? prev.website,
        bio: vendor.bio ?? prev.bio,
      }));
    }
  }, [vendor, isOpen, isEditing, showSuccessAnimation, user?.phoneNumber]);

  // Auto-switch from success screen back to view mode after animation plays
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (showSuccessAnimation) {
      timer = setTimeout(() => {
        setShowSuccessAnimation(false);
        setIsEditing(false);
      }, 4500);
    }
    return () => clearTimeout(timer);
  }, [showSuccessAnimation]);

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, or WEBP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image file size must be less than 5MB.');
      return;
    }

    try {
      setError(null);
      const dataUrl = await compressImageToDataUrl(file);
      setFormData((prev) => ({ ...prev, profilePictureUrl: dataUrl }));
    } catch {
      setError('Could not process the selected image. Please try another image.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemovePhoto = () => {
    setFormData((prev) => ({ ...prev, profilePictureUrl: null }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCopyAddress = () => {
    const addr = vendor?.shopAddress || formData.shopAddress;
    if (!addr) return;
    void navigator.clipboard.writeText(addr);
    setCopiedAddress(true);
    toast.success('Address copied to clipboard!');
    setTimeout(() => setCopiedAddress(false), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.vendorId) return;

    const trimmedName = formData.businessName.trim();
    if (!trimmedName) {
      setError('Shop / Business name is required.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await updateBusinessInfo(user.vendorId, {
        businessName: trimmedName,
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        category: formData.category.trim() || null,
        shopAddress: formData.shopAddress.trim() || null,
        profilePictureUrl: formData.profilePictureUrl || null,
        instagram: formData.instagram.trim() || null,
        facebook: formData.facebook.trim() || null,
        website: formData.website.trim() || null,
        bio: formData.bio.trim() || null,
      });

      // Invalidate vendor queries so all components update immediately
      await queryClient.invalidateQueries({ queryKey: ['vendor', user.vendorId, 'config'] });
      await queryClient.invalidateQueries({ queryKey: ['vendor', user.vendorId, 'business-info'] });

      setShowSuccessAnimation(true);
      setSuccessMsg('Successfully updated your profile details');

      toast.success('Successfully updated your profile details!', {
        icon: '✅',
        duration: 4000,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update shop details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const walletMilli = vendor?.walletBalanceMilli;
  const rawPhone = user?.phoneNumber || vendor?.phone || '';
  const cleanPhone = rawPhone.replace(/\D/g, '');

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isSaving) {
          setShowSuccessAnimation(false);
          setIsEditing(false);
          onClose();
        }
      }}
      title={
        showSuccessAnimation
          ? 'Profile Updated'
          : isEditing
          ? 'Edit Shop Profile & Details'
          : 'Vendor Storefront Profile'
      }
      size="lg"
    >
      <div className="space-y-4 py-1">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 animate-in fade-in">
            {error}
          </div>
        )}

        {successMsg && !showSuccessAnimation && !isEditing && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 animate-in fade-in flex items-center gap-2">
            <span>✅</span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* ================= SUCCESS ANIMATION VIEW ================= */}
        {showSuccessAnimation && (
          <ProfileSuccessAnimation
            businessName={formData.businessName}
            shopAddress={formData.shopAddress}
            profilePictureUrl={formData.profilePictureUrl}
            category={formData.category}
            phone={formData.phone}
            instagram={formData.instagram}
            facebook={formData.facebook}
            website={formData.website}
            bio={formData.bio}
            onViewProfile={() => {
              setShowSuccessAnimation(false);
              setIsEditing(false);
            }}
            onClose={() => {
              setShowSuccessAnimation(false);
              setIsEditing(false);
              onClose();
            }}
          />
        )}

        {/* ================= VIEW MODE (INSTAGRAM / FACEBOOK STOREFRONT STYLE) ================= */}
        {!showSuccessAnimation && !isEditing && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Top Cover Banner */}
            <div className="relative h-28 sm:h-32 w-full rounded-2xl overflow-hidden clx-brand-aurora p-3.5 shadow-md">
              {/* Subtle mesh background glows */}
              <div className="absolute -right-6 -top-6 h-36 w-36 rounded-full bg-[#68EEB1]/25 blur-xl pointer-events-none" />
              <div className="absolute left-1/4 -bottom-8 h-28 w-28 rounded-full bg-[#019D57]/30 blur-lg pointer-events-none" />

              <div className="relative flex justify-between items-start">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[11px] font-semibold border border-white/20 shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Official Business Profile</span>
                </div>
                <Badge variant="success" className="shadow-sm">
                  Active Store
                </Badge>
              </div>
            </div>

            {/* Overlapping Avatar & Primary Business Header */}
            <div className="relative px-3 sm:px-4 pb-2 -mt-14 sm:-mt-16 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left">
                {/* Profile Picture with Status Ring */}
                <div className="relative flex-shrink-0">
                  {vendor?.profilePictureUrl ? (
                    <img
                      src={vendor.profilePictureUrl}
                      alt={vendor.businessName}
                      className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl object-cover ring-4 ring-white shadow-xl bg-white"
                    />
                  ) : (
                    <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center text-3xl font-extrabold ring-4 ring-white shadow-xl">
                      {vendor ? getInitials(vendor.businessName) : 'V'}
                    </div>
                  )}
                  {/* Verified Badge Icon on avatar corner */}
                  <span
                    className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-white shadow-md text-xs font-bold"
                    title="Verified Storefront"
                  >
                    ✓
                  </span>
                </div>

                {/* Shop Name & Details */}
                <div className="pt-1 sm:pt-0">
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                    <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                      {vendor?.businessName ?? 'Your Store'}
                    </h2>
                    <span className="text-blue-500 inline-flex" title="Verified Business">
                      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.8 14.5l-4.2-4.2 1.4-1.4 2.8 2.8 6.8-6.8 1.4 1.4-8.2 8.2z" />
                      </svg>
                    </span>
                  </div>

                  <div className="flex items-center justify-center sm:justify-start gap-2 mt-1 flex-wrap">
                    {vendor?.category && (
                      <span className="text-xs font-semibold text-primary-700 bg-primary-50 border border-primary-200/70 px-2.5 py-0.5 rounded-lg shadow-2xs">
                        🏷️ {vendor.category}
                      </span>
                    )}
                    <span className="text-xs text-gray-500 font-mono font-medium">
                      📞 {user?.phoneNumber || vendor?.phone || 'No phone set'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 sm:pt-0 flex items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="text-xs font-semibold px-4 py-2 rounded-xl shadow-md flex items-center gap-1.5 bg-gradient-to-r from-[#072349] to-[#019D57] hover:opacity-95 border-none text-white"
                >
                  <span>✏️</span>
                  <span>Edit Profile</span>
                </Button>
              </div>
            </div>

            {/* Store Bio / Tagline */}
            {vendor?.bio && (
              <div className="px-1">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-gray-700 leading-relaxed italic">
                  &ldquo;{vendor.bio}&rdquo;
                </div>
              </div>
            )}

            {/* Social Media & Channels Section (Instagram & Facebook) */}
            <div className="px-1">
              <div className="rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                    <span>📱</span>
                    <span>Social Media & Contact Channels</span>
                  </span>
                  <span className="text-[10px] text-gray-400 font-medium">Customer Links</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Instagram Card */}
                  {vendor?.instagram ? (
                    <a
                      href={formatInstagramUrl(vendor.instagram)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between p-3 rounded-xl border border-pink-200/90 bg-gradient-to-r from-pink-50/90 via-purple-50/60 to-pink-50/90 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Instagram Gradient Logo */}
                        <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center text-base shadow-sm flex-shrink-0">
                          📷
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-pink-700 font-bold block uppercase tracking-wider">
                            Instagram
                          </span>
                          <span className="text-xs font-bold text-gray-900 block truncate group-hover:text-pink-600 transition-colors">
                            {vendor.instagram.startsWith('@')
                              ? vendor.instagram
                              : `@${vendor.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '')}`}
                          </span>
                        </div>
                      </div>
                      <span className="text-pink-500 group-hover:translate-x-0.5 transition-transform text-xs font-bold">
                        ↗
                      </span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="w-full text-left cursor-pointer flex items-center gap-3 p-3 rounded-xl border border-dashed border-gray-300 bg-gray-50/80 hover:bg-gray-100 text-gray-500 text-xs transition-colors"
                    >
                      <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-gray-200 to-gray-300 text-gray-600 flex items-center justify-center text-sm flex-shrink-0">
                        📷
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-gray-400 font-bold block uppercase">Instagram</span>
                        <span className="font-semibold text-gray-600">+ Add Instagram Profile</span>
                      </div>
                    </button>
                  )}

                  {/* Facebook Card */}
                  {vendor?.facebook ? (
                    <a
                      href={formatFacebookUrl(vendor.facebook)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between p-3 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50/90 to-indigo-50/70 hover:shadow-md transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Facebook Blue Logo */}
                        <div className="h-9 w-9 rounded-xl bg-[#1877F2] text-white flex items-center justify-center text-base shadow-sm flex-shrink-0 font-black">
                          f
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-blue-700 font-bold block uppercase tracking-wider">
                            Facebook Page
                          </span>
                          <span className="text-xs font-bold text-gray-900 block truncate group-hover:text-blue-600 transition-colors">
                            {vendor.facebook.replace(/^https?:\/\/(www\.)?facebook\.com\//, '').replace(/\/$/, '') ||
                              'Facebook Profile'}
                          </span>
                        </div>
                      </div>
                      <span className="text-blue-500 group-hover:translate-x-0.5 transition-transform text-xs font-bold">
                        ↗
                      </span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="w-full text-left cursor-pointer flex items-center gap-3 p-3 rounded-xl border border-dashed border-gray-300 bg-gray-50/80 hover:bg-gray-100 text-gray-500 text-xs transition-colors"
                    >
                      <div className="h-9 w-9 rounded-xl bg-gray-200 text-gray-500 flex items-center justify-center text-sm flex-shrink-0 font-bold">
                        f
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-gray-400 font-bold block uppercase">Facebook</span>
                        <span className="font-semibold text-gray-600">+ Add Facebook Page</span>
                      </div>
                    </button>
                  )}
                </div>

                {/* WhatsApp & Website Quick Actions */}
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  {cleanPhone && (
                    <a
                      href={`https://wa.me/${cleanPhone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 transition-colors shadow-2xs"
                    >
                      <span>💬</span>
                      <span>Chat on WhatsApp</span>
                      <span className="text-[10px]">↗</span>
                    </a>
                  )}

                  {vendor?.website ? (
                    <a
                      href={formatWebsiteUrl(vendor.website)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition-colors shadow-2xs"
                    >
                      <span>🌐</span>
                      <span>
                        {vendor.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                      </span>
                      <span className="text-[10px]">↗</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-gray-300 text-gray-500 text-xs hover:bg-gray-50"
                    >
                      <span>🌐</span>
                      <span>+ Add Website</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Metrics & Highlights Row (Instagram Style) */}
            <div className="px-1 grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">
                  AI Assistant
                </span>
                <span className="text-sm font-extrabold text-gray-900 block mt-0.5">
                  24/7 Active
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <span className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider block">
                  AI Wallet
                </span>
                <span className="text-sm font-extrabold text-emerald-800 block mt-0.5">
                  {typeof walletMilli === 'number' ? formatWalletAmount(walletMilli) : '—'}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200">
                <span className="text-[10px] text-blue-700 font-bold uppercase tracking-wider block">
                  Storefront
                </span>
                <span className="text-sm font-extrabold text-blue-800 block mt-0.5">
                  Verified ✓
                </span>
              </div>
            </div>

            {/* Shop Address & Location Tile */}
            <div className="px-1">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 via-indigo-50/40 to-slate-50 border border-blue-100 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                    <span>📍</span>
                    <span>Store Location & Address</span>
                  </span>

                  <div className="flex items-center gap-2">
                    {vendor?.shopAddress && (
                      <>
                        <button
                          type="button"
                          onClick={handleCopyAddress}
                          className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 bg-white/80 px-2 py-0.5 rounded-md border border-blue-200"
                        >
                          {copiedAddress ? '✓ Copied' : 'Copy'}
                        </button>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            vendor.shopAddress
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 bg-white/80 px-2 py-0.5 rounded-md border border-blue-200 flex items-center gap-1"
                        >
                          <span>Maps</span>
                          <span>↗</span>
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {vendor?.shopAddress ? (
                  <p className="text-xs font-medium text-gray-800 leading-relaxed whitespace-pre-line">
                    {vendor.shopAddress}
                  </p>
                ) : (
                  <p className="text-xs text-gray-400 italic">
                    No shop address set yet. Click Edit Profile to add your pickup & delivery location.
                  </p>
                )}
              </div>
            </div>

            {/* Contact Details Grid */}
            <div className="px-1 grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
                  Contact Phone
                </span>
                <span className="font-bold text-gray-900 font-mono mt-0.5 block truncate">
                  {user?.phoneNumber || vendor?.phone || '—'}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
                  Contact Email
                </span>
                <span className="font-medium text-gray-900 mt-0.5 block truncate">
                  {vendor?.email || '—'}
                </span>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-gray-200 flex items-center justify-between gap-2 px-1">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="text-xs flex items-center gap-1.5"
              >
                <span>✏️</span>
                <span>Edit Profile & Links</span>
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-xs border border-gray-300"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onLogout}
                  className="text-xs text-rose-600 border border-rose-200 hover:bg-rose-50"
                >
                  Logout
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ================= EDIT MODE (PROFESSIONAL MULTI-SECTION FORM) ================= */}
        {!showSuccessAnimation && isEditing && (
          <form
            onSubmit={(e) => {
              void handleSave(e);
            }}
            className="space-y-4 animate-in fade-in duration-200"
          >
            {/* Section 1: Logo & Storefront Picture */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-gray-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-800 uppercase tracking-wider block">
                  🖼️ Shop Profile Picture / Logo
                </span>
                <span className="text-[11px] text-gray-400">Square Avatar (160×160)</span>
              </div>

              <div className="flex items-center gap-4">
                {/* Image Preview */}
                <div className="relative group flex-shrink-0">
                  {formData.profilePictureUrl ? (
                    <img
                      src={formData.profilePictureUrl}
                      alt="Shop Preview"
                      className="h-20 w-20 rounded-2xl object-cover ring-2 ring-primary-500 shadow-md bg-white"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-2xl bg-gradient-to-tr from-[#072349] to-primary-600 text-white flex items-center justify-center text-2xl font-bold shadow-md">
                      {formData.businessName ? getInitials(formData.businessName) : 'V'}
                    </div>
                  )}
                </div>

                {/* Upload Buttons */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={(e) => {
                        void handleImageFileChange(e);
                      }}
                      className="hidden"
                      id="profile-pic-upload"
                    />
                    <label
                      htmlFor="profile-pic-upload"
                      className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-primary-700 bg-white border border-primary-300 rounded-xl hover:bg-primary-50 transition-colors shadow-sm"
                    >
                      <span>📷</span>
                      <span>{formData.profilePictureUrl ? 'Change Photo' : 'Upload Photo'}</span>
                    </label>

                    {formData.profilePictureUrl && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl border border-rose-200 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Supports PNG, JPG, or WEBP. Automatically center-cropped & optimized.
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: Basic Business Information */}
            <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-3 shadow-2xs">
              <span className="text-xs font-bold text-gray-800 uppercase tracking-wider block">
                🏪 Storefront Information
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="vp-business-name" className="text-xs font-semibold text-gray-700 block">
                    Shop / Business Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="vp-business-name"
                    type="text"
                    required
                    value={formData.businessName}
                    onChange={(e) => setFormData((prev) => ({ ...prev, businessName: e.target.value }))}
                    placeholder="e.g. Max Supermarket"
                    className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="vp-category" className="text-xs font-semibold text-gray-700 block">
                    Shop Category
                  </label>
                  <select
                    id="vp-category"
                    value={formData.category}
                    onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                  >
                    <option value="">Select a Category</option>
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bio / Tagline */}
              <div className="space-y-1">
                <label htmlFor="vp-bio" className="text-xs font-semibold text-gray-700 flex items-center justify-between">
                  <span>Store Bio / Tagline</span>
                  <span className="text-[10px] text-gray-400 font-normal">Shown on profile</span>
                </label>
                <input
                  id="vp-bio"
                  type="text"
                  value={formData.bio}
                  onChange={(e) => setFormData((prev) => ({ ...prev, bio: e.target.value }))}
                  placeholder="e.g. Fresh organic groceries and daily household essentials delivered to you."
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* Section 3: Social Media Links (Instagram & Facebook) */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-50/50 via-purple-50/30 to-blue-50/50 border border-purple-200/80 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🔗</span>
                  <span>Social Profiles (Instagram & Facebook)</span>
                </span>
                <span className="text-[10px] text-purple-700 font-semibold">Customer Links</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Instagram Handle / Link */}
                <div className="space-y-1">
                  <label htmlFor="vp-instagram" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                    <span className="text-pink-600">📷</span>
                    <span>Instagram Username / Link</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 text-xs">
                      @
                    </span>
                    <input
                      id="vp-instagram"
                      type="text"
                      value={formData.instagram}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, instagram: e.target.value.replace(/^@/, '') }))
                      }
                      placeholder="yourbrand"
                      className="w-full pl-7 pr-3 py-2 text-sm bg-white border border-pink-200 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all placeholder:text-gray-400"
                    />
                  </div>
                  <p className="text-[10px] text-gray-400">e.g. freshmart or instagram.com/freshmart</p>
                </div>

                {/* Facebook Page */}
                <div className="space-y-1">
                  <label htmlFor="vp-facebook" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                    <span className="text-blue-600 font-bold">f</span>
                    <span>Facebook Page / Link</span>
                  </label>
                  <input
                    id="vp-facebook"
                    type="text"
                    value={formData.facebook}
                    onChange={(e) => setFormData((prev) => ({ ...prev, facebook: e.target.value }))}
                    placeholder="facebook.com/yourpage"
                    className="w-full px-3 py-2 text-sm bg-white border border-blue-200 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all placeholder:text-gray-400"
                  />
                  <p className="text-[10px] text-gray-400">e.g. facebook.com/freshmart</p>
                </div>
              </div>

              {/* Website */}
              <div className="space-y-1">
                <label htmlFor="vp-website" className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                  <span>🌐</span>
                  <span>Website URL (Optional)</span>
                </label>
                <input
                  id="vp-website"
                  type="text"
                  value={formData.website}
                  onChange={(e) => setFormData((prev) => ({ ...prev, website: e.target.value }))}
                  placeholder="https://yourstore.com"
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* Section 4: Shop Address */}
            <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-2 shadow-2xs">
              <label htmlFor="vp-shop-address" className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center justify-between">
                <span>📍 Shop Location & Address</span>
                <span className="text-[10px] text-gray-400 font-normal">Customer pickup & delivery location</span>
              </label>
              <textarea
                id="vp-shop-address"
                rows={3}
                value={formData.shopAddress}
                onChange={(e) => setFormData((prev) => ({ ...prev, shopAddress: e.target.value }))}
                placeholder="Enter complete address: Door No, Building, Street / Area, Landmark, City, State, Pincode"
                className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all placeholder:text-gray-400"
              />
            </div>

            {/* Section 5: Contact Phone & Email */}
            <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-3 shadow-2xs">
              <span className="text-xs font-bold text-gray-800 uppercase tracking-wider block">
                📞 Contact Information
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="vp-phone" className="text-xs font-semibold text-gray-700 block">
                    Contact Phone
                  </label>
                  <input
                    id="vp-phone"
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+91..."
                    className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="vp-email" className="text-xs font-semibold text-gray-700 block">
                    Contact Email
                  </label>
                  <input
                    id="vp-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="contact@shop.com"
                    className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons in Edit Mode */}
            <div className="pt-2 border-t border-gray-200 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={() => {
                  setIsEditing(false);
                  setError(null);
                }}
                className="text-xs border border-gray-300 rounded-xl"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSaving}
                className="text-xs font-semibold rounded-xl px-5 py-2 flex items-center gap-1.5 shadow-md bg-gradient-to-r from-[#072349] to-[#019D57] hover:opacity-95 border-none text-white"
              >
                {isSaving ? (
                  <>
                    <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-r-transparent" />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <>
                    <span>💾</span>
                    <span>Save Changes</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
