import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@chatlogix/auth';
import { Badge, BrandLogo, Button, Modal } from '@chatlogix/ui';
import { getComputedAlerts } from '../../lib/controls';
import { getVendorConfig } from '../../lib/vendors';
import { getAdminUnreadVendorChatCount, type AdminUnreadChatStatus } from '../../lib/vendorChat';
import { formatWalletAmount } from '../../lib/money';

function getInitials(name?: string): string {
  if (!name) return 'A';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function Header() {
  const navigate = useNavigate();
  const location = useLocation() as { pathname: string };
  const { user, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [liveVendorAlert, setLiveVendorAlert] = useState<AdminUnreadChatStatus['latestMessage']>(null);
  const lastNotifiedVendorMsgIdRef = useRef<string | null>(null);
  const hasInitializedVendorPollRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: alertsData, isLoading: alertsLoading } = useQuery({
    queryKey: ['controls-alerts-count'],
    queryFn: getComputedAlerts,
    refetchInterval: 30000,
  });

  const { data: vendorChatStatus } = useQuery({
    queryKey: ['admin-unread-vendor-chat-count'],
    queryFn: getAdminUnreadVendorChatCount,
    refetchInterval: 3500,
  });

  const vendorUnreadCount = vendorChatStatus?.unreadCount ?? 0;
  const latestVendorMsg = vendorChatStatus?.latestMessage ?? null;
  const isOnVendorChatsPage = location.pathname.startsWith('/vendor-chats');

  // Show animated slide-in alert when any vendor sends a new message
  useEffect(() => {
    if (!vendorChatStatus) return;

    if (!hasInitializedVendorPollRef.current) {
      hasInitializedVendorPollRef.current = true;
      if (latestVendorMsg) {
        lastNotifiedVendorMsgIdRef.current = latestVendorMsg.id;
        if (!isOnVendorChatsPage) {
          setLiveVendorAlert(latestVendorMsg);
        }
      }
      return;
    }

    if (
      latestVendorMsg &&
      latestVendorMsg.id !== lastNotifiedVendorMsgIdRef.current &&
      !isOnVendorChatsPage
    ) {
      lastNotifiedVendorMsgIdRef.current = latestVendorMsg.id;
      setLiveVendorAlert(latestVendorMsg);
    }
  }, [vendorChatStatus, latestVendorMsg, isOnVendorChatsPage]);

  useEffect(() => {
    if (!liveVendorAlert) return;
    const timer = setTimeout(() => setLiveVendorAlert(null), 9000);
    return () => clearTimeout(timer);
  }, [liveVendorAlert]);

  const { data: vendorConfig } = useQuery({
    queryKey: ['admin-current-vendor', user?.vendorId],
    queryFn: () => (user?.vendorId ? getVendorConfig(user.vendorId) : null),
    enabled: Boolean(user?.vendorId),
  });

  const alertCount = alertsData?.count ?? 0;

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const handleLogout = () => {
    setIsMenuOpen(false);
    void logout().then(() => {
      void navigate('/login');
    });
  };

  const displayName = vendorConfig?.businessName || (user?.phoneNumber ? `Vendor (${user.phoneNumber})` : 'Administrator');
  const initials = vendorConfig?.businessName ? getInitials(vendorConfig.businessName) : 'A';

  return (
    <>
      <header className="sticky top-0 z-30 clx-glass-header">
      <div className="px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="clx-logo-hover">
            <BrandLogo className="h-8 w-auto" />
          </div>
          <span className="text-xs font-semibold text-[#0A2540] bg-[#68EEB1]/25 border border-[#019D57]/25 px-2.5 py-0.5 rounded-full">
            Admin Portal
          </span>
        </div>

        <div className="flex items-center space-x-3 sm:space-x-4">
          <Link
            to="/vendor-chats"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold clx-btn-interactive border ${
              vendorUnreadCount > 0
                ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 shadow-2xs'
                : 'border-[#019D57]/30 bg-[#019D57]/[0.07] text-[#0A2540] hover:bg-[#019D57]/[0.14]'
            }`}
            title="Vendor Chat & Inquiries"
          >
            <span className={vendorUnreadCount > 0 ? 'animate-bounce' : ''}>💬</span>
            <span className="hidden sm:inline">Vendor Chats</span>
            {vendorUnreadCount > 0 && (
              <span className="relative flex items-center justify-center">
                <span className="clx-halo-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {vendorUnreadCount > 99 ? '99+' : vendorUnreadCount}
                </span>
              </span>
            )}
          </Link>

          <Link
            to="/controls?tab=alerts"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0A2540] hover:bg-[#0A2540]/5 transition-colors"
          >
            <span>🔔</span>
            <span>Alerts</span>
            {!alertsLoading && alertCount > 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-[18px] text-center shadow-2xs">
                {alertCount}
              </span>
            )}
          </Link>

          {/* Profile Logo Button & Dropdown Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 rounded-full p-1 hover:bg-[#0A2540]/5 transition-all focus:outline-none"
              title="Click to view Vendor & Profile details"
              aria-label="Profile and account menu"
              aria-expanded={isMenuOpen}
            >
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#072349] to-[#019D57] text-white flex items-center justify-center text-xs font-bold shadow-xs">
                {initials}
              </div>
              <span className="hidden md:inline-block text-xs font-medium text-[#0A2540] max-w-[140px] truncate text-left">
                {displayName}
              </span>
              <span className="text-gray-400 text-xs">▼</span>
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className="clx-dropdown-enter absolute right-0 mt-2 w-64 rounded-xl border border-slate-200/90 bg-white py-2 shadow-xl z-50"
              >
                <div className="border-b border-gray-100 px-4 py-3 bg-gray-50/70 rounded-t-xl">
                  <p className="truncate text-sm font-semibold text-gray-900">{displayName}</p>
                  {user?.phoneNumber && (
                    <p className="mt-0.5 text-xs text-gray-500 font-mono">{user.phoneNumber}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {user?.roles?.map((r) => (
                      <Badge key={r} variant="info" className="text-[10px] uppercase font-bold py-0.5 px-2">
                        {r}
                      </Badge>
                    ))}
                    {user?.registrationStatus && (
                      <Badge variant="success" className="text-[10px] capitalize py-0.5 px-2">
                        {user.registrationStatus}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsProfileModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 text-left"
                  >
                    <span>👤</span>
                    <span>View Vendor Full Details</span>
                  </button>

                  <Link
                    to="/vendors"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <span>🏪</span>
                    <span>All Vendors List</span>
                  </Link>

                  {user?.vendorId && (
                    <Link
                      to={`/vendors/${user.vendorId}/shop`}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <span>🛍️</span>
                      <span>Shop Inspection & Catalog</span>
                    </Link>
                  )}
                </div>

                <div className="border-t border-gray-100 pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 text-left transition-colors"
                  >
                    <span>🚪</span>
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Logout button next to Profile */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="text-xs text-gray-600 hover:text-rose-600 hover:bg-rose-50 border border-gray-200"
            title="Log out of Admin Portal"
          >
            Logout
          </Button>
        </div>
      </div>
    </header>

      {/* Full Vendor & Profile Details Modal */}
      <Modal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title="Vendor & Account Details"
        size="md"
      >
        <div className="space-y-4 py-2">
          {/* Header Banner */}
          <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-gradient-to-r from-[#072349]/[0.06] via-[#019D57]/[0.08] to-[#68EEB1]/[0.16] border border-[#019D57]/20">
            <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-[#072349] to-[#019D57] text-white flex items-center justify-center text-lg font-bold shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-gray-900 truncate">{displayName}</h3>
              <p className="text-xs text-gray-600 font-mono">{user?.phoneNumber || 'No phone set'}</p>
            </div>
            <div className="ml-auto">
              <Badge variant="success">Active</Badge>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200/80">
              <span className="text-gray-400 font-semibold uppercase text-[10px] tracking-wider block">Role</span>
              <span className="font-bold text-gray-800 text-sm mt-0.5 capitalize block">
                {user?.roles?.join(', ') || 'Admin'}
              </span>
            </div>

            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200/80">
              <span className="text-gray-400 font-semibold uppercase text-[10px] tracking-wider block">Registration Status</span>
              <span className="font-bold text-gray-800 text-sm mt-0.5 capitalize block">
                {user?.registrationStatus || vendorConfig?.status || 'Approved'}
              </span>
            </div>

            {user?.vendorId && (
              <div className="col-span-2 p-3 bg-gray-50 rounded-lg border border-gray-200/80">
                <span className="text-gray-400 font-semibold uppercase text-[10px] tracking-wider block">Vendor ID</span>
                <span className="font-mono text-gray-700 text-xs mt-0.5 block break-all">
                  {user.vendorId}
                </span>
              </div>
            )}

            {typeof vendorConfig?.walletBalanceMilli === 'number' && (
              <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                <span className="text-emerald-700 font-semibold uppercase text-[10px] tracking-wider block">AI Wallet Balance</span>
                <span className="font-bold text-emerald-800 text-base mt-0.5 block">
                  {formatWalletAmount(vendorConfig.walletBalanceMilli)}
                </span>
              </div>
            )}

            {typeof vendorConfig?.markupPercent === 'number' && (
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <span className="text-blue-700 font-semibold uppercase text-[10px] tracking-wider block">Markup Rate</span>
                <span className="font-bold text-blue-800 text-base mt-0.5 block">
                  {vendorConfig.markupPercent}%
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-gray-200 flex items-center justify-between gap-3">
            <Link
              to="/vendors"
              onClick={() => setIsProfileModalOpen(false)}
              className="text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline"
            >
              Browse All Vendors &rarr;
            </Link>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsProfileModalOpen(false)}
                className="text-xs border border-gray-300"
              >
                Close
              </Button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center font-medium rounded-lg text-xs px-3 py-1 bg-rose-600 text-white hover:bg-rose-700 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </Modal>

    {/* Animated Live Vendor Message Notification Banner */}
    {liveVendorAlert && !isOnVendorChatsPage && (
      <div
        className="clx-toast-enter fixed top-16 right-5 z-50 w-80 sm:w-96 rounded-2xl border border-[#019D57]/35 bg-white/95 p-3.5 shadow-2xl backdrop-blur-md"
        role="alert"
      >
        <div className="flex items-start gap-3">
          <div className="relative shrink-0 mt-0.5">
            <span className="clx-halo-ping absolute -inset-1 rounded-xl bg-[#68EEB1]/55" />
            <div className="relative h-10 w-10 rounded-xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center text-sm font-bold shadow-sm">
              {getInitials(liveVendorAlert.senderName)}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#019D57] uppercase tracking-wide flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#25D366] animate-pulse" />
                <span className="truncate">Message from {liveVendorAlert.senderName}</span>
              </span>
              <button
                type="button"
                onClick={() => setLiveVendorAlert(null)}
                className="text-gray-400 hover:text-gray-600 text-xs px-1"
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
            <p className="text-xs font-medium text-gray-800 mt-1 line-clamp-2">
              {liveVendorAlert.message}
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const vId = liveVendorAlert.vendorId;
                  setLiveVendorAlert(null);
                  void navigate(`/vendor-chats?vendorId=${encodeURIComponent(vId)}`);
                }}
                className="clx-brand-pill-gradient clx-btn-interactive clx-btn-shine px-3 py-1 rounded-lg text-white text-[11px] font-semibold shadow-xs"
              >
                Open Vendor Chat ➤
              </button>
              <button
                type="button"
                onClick={() => setLiveVendorAlert(null)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-gray-500 hover:bg-gray-100"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
