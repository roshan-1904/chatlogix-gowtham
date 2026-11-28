import { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Badge, type BadgeVariant } from '@chatlogix/ui';
import type { AdminVendorListRow } from '../../lib/vendors';

export type ShopModalMode = 'all' | 'approved' | 'pending';

interface AvailableShopsModalProps {
  isOpen: boolean;
  onClose: () => void;
  vendors: AdminVendorListRow[];
  isLoading?: boolean;
  mode?: ShopModalMode;
}

function getRegistrationBadge(status: string | null | undefined): {
  label: string;
  variant: BadgeVariant;
  className?: string;
} {
  switch (status) {
    case 'approved':
      return { label: 'Approved', variant: 'success' };
    case 'pending_approval':
      return { label: 'Pending Approval', variant: 'warning' };
    case 'rejected':
      return {
        label: 'Rejected',
        variant: 'default',
        className: 'bg-rose-50 text-rose-700 border border-rose-200',
      };
    case 'onboarding':
      return { label: 'Onboarding', variant: 'info' };
    default:
      return { label: status?.trim() ? status : 'Pending', variant: 'default' };
  }
}

export function AvailableShopsModal({
  isOpen,
  onClose,
  vendors,
  isLoading = false,
  mode = 'all',
}: AvailableShopsModalProps) {
  const [search, setSearch] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);

  // Clear search on open / close
  useEffect(() => {
    if (isOpen) {
      setSearch('');
    }
  }, [isOpen, mode]);

  // Handle ESC key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when modal is active
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Filter vendors based on mode
  const baseVendors = useMemo(() => {
    if (mode === 'approved') {
      return vendors.filter((v) => v.registrationStatus === 'approved');
    }
    if (mode === 'pending') {
      return vendors.filter((v) => v.registrationStatus === 'pending_approval');
    }
    return vendors; // 'all' registered shops
  }, [vendors, mode]);

  // Search filter
  const displayedVendors = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return baseVendors;

    return baseVendors.filter((vendor) => {
      const nameMatch = vendor.businessName?.toLowerCase().includes(query);
      const phoneMatch = vendor.phone?.toLowerCase().includes(query);
      const emailMatch = vendor.email?.toLowerCase().includes(query);
      return Boolean(nameMatch || phoneMatch || emailMatch);
    });
  }, [baseVendors, search]);

  if (!isOpen) return null;

  // Header content based on mode
  const headerInfo = {
    all: {
      icon: '🏪',
      title: 'Total Registered Shops',
      subtitle: `Complete directory of all registered shops on ChatLogix`,
      badgeText: `${baseVendors.length} Total Shops`,
      badgeColor: 'bg-blue-500/20 text-blue-200 border-blue-400/30',
    },
    approved: {
      icon: '✅',
      title: 'Approved Shops',
      subtitle: `Verified and active shops currently live on ChatLogix`,
      badgeText: `${baseVendors.length} Approved Shops`,
      badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
    },
    pending: {
      icon: '⏳',
      title: 'Pending Approval Shops',
      subtitle: `Shops awaiting registration decision or documentation verification`,
      badgeText: `${baseVendors.length} Pending Decision`,
      badgeColor: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    },
  }[mode];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shops-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      {/* Backdrop with smooth blur */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm animate-modal-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Container */}
      <div
        ref={modalRef}
        className="relative z-10 flex flex-col w-full max-w-3xl max-h-[85vh] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-modal-content"
      >
        {/* Header - Clean, Focused, No Clutter */}
        <div className="relative px-6 py-5 bg-gradient-to-r from-slate-900 via-[#072349] to-slate-800 text-white border-b border-slate-700/60">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md text-2xl border border-white/15 shadow-inner">
                {headerInfo.icon}
              </span>
              <div>
                <div className="flex items-center gap-2.5">
                  <h2
                    id="shops-modal-title"
                    className="text-xl sm:text-2xl font-bold tracking-tight text-white"
                  >
                    {headerInfo.title}
                  </h2>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${headerInfo.badgeColor}`}
                  >
                    {headerInfo.badgeText}
                  </span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                  {headerInfo.subtitle}
                </p>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-white/40"
              aria-label="Close dialog"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Search Bar - Clean & Direct */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-gray-200">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              type="text"
              placeholder={`Search ${mode === 'approved' ? 'approved' : ''} shops by name, phone, or email...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-gray-600"
                aria-label="Clear search"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Shop List - ONLY Shop Details */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-gray-50/60">
          {isLoading && (
            <div className="py-12 text-center text-gray-500">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent align-[-0.125em]" />
              <p className="mt-3 text-sm font-medium">Loading shop details…</p>
            </div>
          )}

          {!isLoading && displayedVendors.length === 0 && (
            <div className="py-12 text-center bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <span className="text-3xl block mb-2">🏪</span>
              <h3 className="text-sm font-semibold text-gray-900">
                {search ? 'No matching shops found' : 'No shops available in this section'}
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                {search
                  ? `No shops match "${search}". Try clearing the search query.`
                  : 'Currently no shops have been registered in this status.'}
              </p>
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="mt-3 px-3.5 py-1 text-xs font-semibold text-primary-600 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors"
                >
                  Clear search
                </button>
              )}
            </div>
          )}

          {!isLoading &&
            displayedVendors.map((vendor, index) => {
              const regBadge = getRegistrationBadge(vendor.registrationStatus);
              const availableCount = vendor.availableProductCount ?? vendor.productCount ?? 0;
              const totalCount = vendor.productCount ?? availableCount;
              const newToday = vendor.newProductsToday ?? 0;

              return (
                <div
                  key={vendor.id}
                  style={{ animationDelay: `${Math.min(index * 35, 280)}ms` }}
                  className="group relative bg-white rounded-xl border border-gray-200/90 p-4 sm:p-4.5 shadow-sm hover:shadow-md hover:border-primary-400 hover:-translate-y-0.5 transition-all duration-200 animate-item-slide"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    {/* Left: Shop Avatar & Business Details */}
                    <div className="flex items-start gap-3 min-w-0">
                      {vendor.profilePictureUrl ? (
                        <img
                          src={vendor.profilePictureUrl}
                          alt={vendor.businessName}
                          className="flex-shrink-0 w-10 h-10 rounded-xl object-cover border border-gray-200 shadow-sm"
                        />
                      ) : (
                        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-tr from-[#072349] to-primary-600 text-white font-bold text-base flex items-center justify-center shadow-sm">
                          {vendor.businessName ? vendor.businessName.charAt(0).toUpperCase() : 'S'}
                        </div>
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-[#072349] truncate group-hover:text-primary-600 transition-colors">
                            {vendor.businessName || 'Unnamed Shop'}
                          </h4>
                          <Badge variant={regBadge.variant} className={regBadge.className}>
                            {regBadge.label}
                          </Badge>
                        </div>

                        {/* Contacts & Joined Date */}
                        <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-gray-500">
                          {vendor.phone && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <span>📞</span> {vendor.phone}
                            </span>
                          )}
                          {vendor.email && (
                            <span className="inline-flex items-center gap-1">
                              <span>✉️</span> {vendor.email}
                            </span>
                          )}
                          <span className="text-gray-400">
                            Joined {new Date(vendor.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>

                        {vendor.shopAddress && (
                          <p className="text-[11px] text-gray-600 truncate flex items-center gap-1 max-w-md">
                            <span>📍</span>
                            <span className="truncate">{vendor.shopAddress}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Products Badge & Inspection Action */}
                    <div className="flex items-center gap-2.5 justify-between sm:justify-end border-t sm:border-t-0 pt-2.5 sm:pt-0 border-gray-100">
                      {/* Products Badge */}
                      <div className="text-right">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            availableCount > 0
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-gray-100 text-gray-600 border border-gray-200'
                          }`}
                        >
                          <span>📦</span>
                          <span>{availableCount} in stock</span>
                          {totalCount > availableCount && (
                            <span className="text-[10px] text-gray-400">
                              ({totalCount} total)
                            </span>
                          )}
                        </span>

                        {newToday > 0 && (
                          <div className="mt-0.5 text-right">
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-100/80 px-1.5 py-0.2 rounded-full">
                              +{newToday} new today
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Inspect Shop Button */}
                      <Link
                        to={`/vendors/${vendor.id}/shop`}
                        onClick={onClose}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#072349] hover:bg-primary-700 rounded-lg shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-primary-500"
                        title="Inspect Shop Catalog & Products"
                      >
                        <span>🛍️</span>
                        <span>Inspect Shop</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Footer - Minimal & Clean */}
        <div className="px-5 py-3 bg-white border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
          <span>
            Showing <strong>{displayedVendors.length}</strong> of <strong>{baseVendors.length}</strong> {mode === 'approved' ? 'approved' : ''} shops
          </span>

          <div className="flex items-center gap-3">
            <Link
              to="/vendors"
              onClick={onClose}
              className="font-semibold text-primary-600 hover:text-primary-700 hover:underline"
            >
              All Vendors page &rarr;
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
