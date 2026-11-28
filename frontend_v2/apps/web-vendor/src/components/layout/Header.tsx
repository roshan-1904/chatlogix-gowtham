import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth, useLogout } from '@chatlogix/auth';
import { BrandLogo } from '@chatlogix/ui';
import { useVendorConfig } from '../../hooks/useVendorConfig';
import { getAdminChatUnreadCount, type UnreadChatStatus } from '../../api/vendorAdminChat';
import { formatWalletAmount } from '../../utils/currency';
import { VendorProfileModal } from '../profile/VendorProfileModal';
import { VendorAdminChatModal } from '../support/VendorAdminChatModal';
import {
  IconChevronDown,
  IconLogout,
  IconMenu,
  IconSettings,
  IconSupport,
  IconWallet
} from '../icons';
import { getPageTitle } from './pageTitles';

/** Same threshold the dashboard wallet card uses for its low-balance warning. */
const LOW_BALANCE_MILLI = 20000;

function getInitials(businessName: string): string {
  const letters = businessName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return letters.join('').toUpperCase() || '?';
}

interface HeaderProps {
  readonly onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const logout = useLogout();
  const { data: vendor } = useVendorConfig();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isAdminChatOpen, setIsAdminChatOpen] = useState(false);
  const [liveAlert, setLiveAlert] = useState<UnreadChatStatus['latestMessage']>(null);
  const lastNotifiedMsgIdRef = useRef<string | null>(null);
  const hasInitializedPollRef = useRef(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const pageTitle = getPageTitle(location.pathname);
  const walletMilli = vendor?.walletBalanceMilli;
  const isLowBalance = typeof walletMilli === 'number' && walletMilli < LOW_BALANCE_MILLI;
  const isOnSupportPage = location.pathname.startsWith('/support');

  // Poll unread messages from Admin every 3.5s
  const { data: adminChatUnread } = useQuery({
    queryKey: ['vendor-admin-chat-unread'],
    queryFn: getAdminChatUnreadCount,
    refetchInterval: 3500,
    enabled: Boolean(user?.vendorId),
  });

  const adminUnreadCount = adminChatUnread?.unreadCount || 0;
  const latestUnreadMsg = adminChatUnread?.latestMessage || null;

  // Trigger animated notification banner whenever a new unread message from Admin arrives
  useEffect(() => {
    if (!adminChatUnread) return;

    if (!hasInitializedPollRef.current) {
      hasInitializedPollRef.current = true;
      if (latestUnreadMsg) {
        lastNotifiedMsgIdRef.current = latestUnreadMsg.id;
        // Also gently notify on initial load if vendor hasn't opened chat yet
        if (!isAdminChatOpen && !isOnSupportPage) {
          setLiveAlert(latestUnreadMsg);
        }
      }
      return;
    }

    if (
      latestUnreadMsg &&
      latestUnreadMsg.id !== lastNotifiedMsgIdRef.current &&
      !isAdminChatOpen &&
      !isOnSupportPage
    ) {
      lastNotifiedMsgIdRef.current = latestUnreadMsg.id;
      setLiveAlert(latestUnreadMsg);
    }
  }, [adminChatUnread, latestUnreadMsg, isAdminChatOpen, isOnSupportPage]);

  // Auto-dismiss the popup notification card after 9 seconds
  useEffect(() => {
    if (!liveAlert) return;
    const timer = setTimeout(() => setLiveAlert(null), 9000);
    return () => clearTimeout(timer);
  }, [liveAlert]);

  // Close user menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!isUserMenuOpen) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserMenuOpen]);

  const handleLogout = () => {
    void logout();
    void navigate('/login');
    setIsUserMenuOpen(false);
  };

  const openAdminChat = () => {
    setLiveAlert(null);
    setIsUserMenuOpen(false);
    setIsAdminChatOpen(true);
  };

  return (
    <>
      <header className="sticky top-0 z-30 clx-glass-header">
        <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6">
          <button
            onClick={onMenuClick}
            className="-ml-1 rounded-lg p-2 text-gray-600 transition-colors hover:bg-[#0A2540]/5 hover:text-[#0A2540] lg:hidden"
            aria-label="Toggle menu"
          >
            <IconMenu className="h-5 w-5" />
          </button>

          <Link to="/dashboard" className="flex shrink-0 items-center clx-logo-hover" aria-label="ChatLogix home">
            <BrandLogo className="h-8 w-auto lg:h-9" />
          </Link>

          {pageTitle && (
            <div className="hidden min-w-0 items-center gap-3 sm:flex">
              <span className="h-5 w-px bg-slate-200" aria-hidden />
              <span className="truncate text-sm font-medium text-[#0A2540]/80">{pageTitle}</span>
            </div>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Prominent Admin Support Chat Button in Header */}
            <button
              type="button"
              onClick={openAdminChat}
              className={`relative inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold clx-btn-interactive sm:text-sm ${
                adminUnreadCount > 0
                  ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 shadow-xs'
                  : 'border-[#019D57]/30 bg-[#019D57]/[0.07] text-[#0A2540] hover:bg-[#019D57]/[0.14] hover:border-[#019D57]/50'
              }`}
              title="Chat with Admin Support"
            >
              <span className={adminUnreadCount > 0 ? 'animate-bounce' : ''}>🎧</span>
              <span className="hidden md:inline">Admin Chat</span>
              {adminUnreadCount > 0 && (
                <span className="relative flex items-center justify-center">
                  <span className="clx-halo-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {adminUnreadCount > 99 ? '99+' : adminUnreadCount}
                  </span>
                </span>
              )}
            </button>

            {typeof walletMilli === 'number' && (
              <Link
                to="/wallet"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-all sm:text-sm ${
                  isLowBalance
                    ? 'border-yellow-300 bg-yellow-50 text-yellow-800 hover:bg-yellow-100'
                    : 'border-slate-200/90 text-[#0A2540] hover:border-[#019D57]/40 hover:bg-[#68EEB1]/10'
                }`}
                aria-label={
                  isLowBalance
                    ? `Wallet balance ${formatWalletAmount(walletMilli)} is low. Add money.`
                    : `Wallet balance ${formatWalletAmount(walletMilli)}`
                }
              >
                <IconWallet className="h-4 w-4 text-[#019D57]" />
                <span>{formatWalletAmount(walletMilli)}</span>
              </Link>
            )}

            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setIsUserMenuOpen((open) => !open)}
                className="flex items-center gap-1 rounded-full p-1 transition-all hover:bg-[#0A2540]/5"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={isUserMenuOpen}
              >
                {vendor?.profilePictureUrl ? (
                  <img
                    src={vendor.profilePictureUrl}
                    alt={vendor.businessName}
                    className="h-8 w-8 shrink-0 rounded-full object-cover border border-[#019D57]/30"
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#072349] to-[#019D57] text-xs font-semibold text-white shadow-xs">
                    {vendor ? getInitials(vendor.businessName) : ''}
                  </span>
                )}
                <IconChevronDown
                  className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isUserMenuOpen && (
                <div
                  role="menu"
                  className="clx-dropdown-enter absolute right-0 mt-2 w-60 rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-xl"
                >
                  <div className="border-b border-gray-200 px-4 py-3">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {vendor?.businessName ?? 'Your business'}
                    </p>
                    {user?.phoneNumber && (
                      <p className="mt-0.5 text-xs text-gray-500">{user.phoneNumber}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setIsProfileModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50 text-left"
                  >
                    <span className="text-sm">👤</span>
                    <span>View Vendor Details</span>
                  </button>
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <IconSettings className="h-4 w-4 text-gray-400" />
                    <span>Settings</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={openAdminChat}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-blue-50 text-left"
                  >
                    <IconSupport className="h-4 w-4 text-blue-600" />
                    <span>Admin Support Chat</span>
                    {adminUnreadCount > 0 && (
                      <span className="ml-auto rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white animate-pulse">
                        {adminUnreadCount}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={handleLogout}
                    role="menuitem"
                    className="flex w-full items-center gap-2.5 border-t border-gray-200 px-4 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
                  >
                    <IconLogout className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Vendor Profile & Details Modal */}
      <VendorProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onLogout={handleLogout}
      />

      {/* Vendor <-> Admin Support Chat Modal */}
      <VendorAdminChatModal
        isOpen={isAdminChatOpen}
        onClose={() => setIsAdminChatOpen(false)}
      />

      {/* Animated Live Admin Message Notification Banner */}
      {liveAlert && !isAdminChatOpen && !isOnSupportPage && (
        <div
          className="clx-toast-enter fixed top-16 right-4 z-50 w-80 sm:w-96 rounded-2xl border border-[#019D57]/30 bg-white/95 p-3.5 shadow-2xl backdrop-blur-md"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <div className="relative shrink-0 mt-0.5">
              <span className="clx-halo-ping absolute -inset-1 rounded-xl bg-[#68EEB1]/55" />
              <div className="relative h-10 w-10 rounded-xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center text-lg shadow-sm">
                🛡️
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#019D57] uppercase tracking-wide flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[#25D366] animate-pulse" />
                  New Message from Admin
                </span>
                <button
                  type="button"
                  onClick={() => setLiveAlert(null)}
                  className="text-gray-400 hover:text-gray-600 text-xs px-1"
                  aria-label="Dismiss notification"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs font-medium text-gray-800 mt-1 line-clamp-2">
                {liveAlert.message}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={openAdminChat}
                  className="clx-brand-pill-gradient clx-btn-interactive clx-btn-shine px-3 py-1 rounded-lg text-white text-[11px] font-semibold shadow-xs"
                >
                  Open Chat &amp; Reply ➤
                </button>
                <button
                  type="button"
                  onClick={() => setLiveAlert(null)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-gray-500 hover:bg-gray-100"
                >
                  Later
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Quick Admin Chat Button (Always 1-click accessible) */}
      {!isAdminChatOpen && !isOnSupportPage && (
        <button
          type="button"
          onClick={openAdminChat}
          className="fixed bottom-5 right-5 z-40 group flex items-center gap-2 rounded-full bg-gradient-to-r from-[#072349] via-[#0A2540] to-[#019D57] border border-[#68EEB1]/40 px-4 py-3 text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200"
          title="Need Help? Chat with Admin Support"
        >
          <span className="relative flex items-center justify-center text-lg">
            💬
            {adminUnreadCount > 0 && (
              <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-80" />
                <span className="relative inline-flex rounded-full h-5 w-5 bg-rose-600 text-[10px] font-bold text-white items-center justify-center">
                  {adminUnreadCount > 9 ? '9+' : adminUnreadCount}
                </span>
              </span>
            )}
          </span>
          <span className="text-xs font-bold tracking-wide hidden sm:inline">
            {adminUnreadCount > 0 ? `Admin Reply (${adminUnreadCount})` : 'Admin Support'}
          </span>
        </button>
      )}
    </>
  );
}
