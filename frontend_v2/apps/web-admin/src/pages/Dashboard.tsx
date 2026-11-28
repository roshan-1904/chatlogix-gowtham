import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card } from '@chatlogix/ui';
import { formatPaiseAsRupees } from '../lib/money';
import { getDashboardSummary, listVendors } from '../lib/vendors';
import { AvailableShopsModal } from '../components/dashboard/AvailableShopsModal';

export function Dashboard() {
  const [isShopsModalOpen, setIsShopsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'all' | 'approved' | 'pending'>('all');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin-dashboard-summary'],
    queryFn: getDashboardSummary,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });

  const { data: vendors = [], isLoading: isVendorsLoading } = useQuery({
    queryKey: ['admin-vendors-list'],
    queryFn: listVendors,
    refetchInterval: 10000,
  });

  const totalProducts = data?.totalProducts ?? 0;
  const availableProducts = data?.availableProducts ?? totalProducts;
  const newProductsToday = data?.newProductsToday ?? 0;
  const newProducts7d = data?.newProducts7d ?? 0;
  const newProductsMonth = data?.newProductsMonth ?? 0;

  const handleOpenShopsModal = (mode: 'all' | 'approved' | 'pending' = 'all') => {
    setModalMode(mode);
    setIsShopsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold clx-gradient-heading sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Platform health, shop registration overview, live product counts, and monthly order revenue.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#019D57]/30 bg-[#68EEB1]/20 px-3 py-1 text-xs font-semibold text-[#019D57] shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="clx-halo-ping absolute inline-flex h-full w-full rounded-full bg-[#019D57]" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#019D57]" />
          </span>
          Live auto-updating
        </span>
      </header>

      {isLoading && (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">Loading shop counts…</p>
        </div>
      )}

      {isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Could not load shop counts.{' '}
          {error instanceof Error ? error.message : ''}
        </div>
      )}

      {!isLoading && !isError && data && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 clx-stagger">
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleOpenShopsModal('all')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenShopsModal('all');
                }
              }}
              className="group block text-left rounded-xl focus:outline-none focus:ring-2 focus:ring-[#019D57] cursor-pointer"
              aria-label={`Shops: ${data.totalVendors} all shops. Click to view list of shops.`}
            >
              <Card
                className="h-full p-5 relative overflow-hidden clx-card-hover bg-gradient-to-br from-white to-[#0A2540]/[0.03]"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Shops
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A2540] bg-[#0A2540]/[0.06] px-2.5 py-0.5 rounded-full group-hover:bg-[#0A2540] group-hover:text-white transition-colors">
                    <span>View list</span>
                    <span className="text-[10px]">&rarr;</span>
                  </span>
                </div>
                <p className="mt-2 text-3xl font-bold text-[#0A2540]">
                  {data.totalVendors.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs text-gray-500 flex items-center justify-between">
                  <span>all registered shops</span>
                  <span className="text-[11px] text-[#019D57] font-medium group-hover:underline">Click to view shops 🏪</span>
                </p>
              </Card>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => handleOpenShopsModal('approved')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenShopsModal('approved');
                }
              }}
              className="group block text-left rounded-xl focus:outline-none focus:ring-2 focus:ring-[#019D57] cursor-pointer"
              aria-label={`Approved: ${data.approvedVendors} approved shops. Click to view approved shops.`}
            >
              <Card
                className="h-full p-5 relative overflow-hidden clx-card-hover border-[#019D57]/20 bg-gradient-to-br from-white to-[#68EEB1]/[0.12]"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#019D57]">
                    Approved Shops
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#019D57] bg-[#68EEB1]/25 px-2.5 py-0.5 rounded-full group-hover:bg-[#019D57] group-hover:text-white transition-colors">
                    <span>View approved</span>
                    <span className="text-[10px]">&rarr;</span>
                  </span>
                </div>
                <p className="mt-2 text-3xl font-bold text-[#019D57]">
                  {data.approvedVendors.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs text-gray-500 flex items-center justify-between">
                  <span>approved & live</span>
                  <span className="text-[11px] text-[#019D57] font-medium group-hover:underline">Click to view shops ✅</span>
                </p>
              </Card>
            </div>

            <Card
              className="p-5 clx-card-hover bg-gradient-to-br from-white to-slate-50/70"
              aria-label={`Order revenue: ${formatPaiseAsRupees(data.orderRevenuePaiseMonth)} this month (IST)`}
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Order revenue
              </h3>
              <p className="mt-2 text-3xl font-bold text-[#0A2540]">
                {formatPaiseAsRupees(data.orderRevenuePaiseMonth)}
              </p>
              <p className="mt-1 text-xs text-gray-500">this month (IST)</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 clx-stagger">
            <Link
              to="/vendors"
              className="group block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#019D57]"
              aria-label={`Available products: ${availableProducts} in stock across all vendors`}
            >
              <Card className="h-full border-[#0A2540]/15 bg-gradient-to-br from-white to-[#0A2540]/[0.03] p-5 clx-card-hover">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0A2540]">
                    Vendor Products Available
                  </h3>
                  <span className="text-xs font-medium text-[#019D57] group-hover:underline">
                    View in vendors &rarr;
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-3xl font-bold text-[#0A2540]">
                    {availableProducts.toLocaleString('en-IN')}
                  </p>
                  <span className="text-xs font-medium text-gray-500">
                    in stock ({totalProducts.toLocaleString('en-IN')} total)
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Live count across all vendor catalogs
                </p>
              </Card>
            </Link>

            <Link
              to="/vendors"
              className="group block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#019D57]"
              aria-label={`New products added: ${newProductsToday} today, ${newProducts7d} this week`}
            >
              <Card className="h-full border-[#019D57]/20 bg-gradient-to-br from-white to-[#68EEB1]/[0.12] p-5 clx-card-hover">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#019D57]">
                    New Products Added
                  </h3>
                  {newProductsToday > 0 && (
                    <span className="rounded-full bg-[#68EEB1]/30 px-2 py-0.5 text-[11px] font-semibold text-[#019D57]">
                      +{newProductsToday} today
                    </span>
                  )}
                </div>
                <p className="mt-2 text-3xl font-bold text-[#019D57]">
                  +{newProducts7d.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  added in last 7 days &middot; +{newProductsMonth.toLocaleString('en-IN')} this month
                </p>
              </Card>
            </Link>

            <div
              role="button"
              tabIndex={0}
              onClick={() => handleOpenShopsModal('pending')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenShopsModal('pending');
                }
              }}
              className="group block text-left rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
              aria-label={`Waiting: ${data.pendingApproval} need decision. Click to view pending shops.`}
            >
              <Card className="h-full p-5 clx-card-hover group-hover:border-amber-400">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Waiting
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full group-hover:bg-amber-600 group-hover:text-white transition-colors">
                    <span>View pending</span>
                    <span className="text-[10px]">&rarr;</span>
                  </span>
                </div>
                <p className="mt-2 text-3xl font-bold text-[#0A2540]">
                  {data.pendingApproval.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs text-gray-500 flex items-center justify-between">
                  <span>need decision</span>
                  <span className="text-[11px] text-amber-600 font-medium group-hover:underline">Click to review ⏳</span>
                </p>
                <p className="mt-3 border-t border-gray-100 pt-2 text-[11px] leading-relaxed text-gray-400">
                  New shops are approved automatically until review is turned on.
                </p>
              </Card>
            </div>
          </div>
        </div>
      )}

      <AvailableShopsModal
        isOpen={isShopsModalOpen}
        onClose={() => setIsShopsModalOpen(false)}
        vendors={vendors}
        isLoading={isVendorsLoading}
        mode={modalMode}
      />
    </div>
  );
}


