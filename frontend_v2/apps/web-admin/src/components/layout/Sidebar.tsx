import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getAdminUnreadVendorChatCount } from '../../lib/vendorChat';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: '📊' },
  { name: 'Vendors', href: '/vendors', icon: '🏪' },
  { name: 'Vendor Chat', href: '/vendor-chats', icon: '💬', badgeKey: 'vendorChat' },
  { name: 'Usage', href: '/usage', icon: '📈' },
  { name: 'Reliability', href: '/reliability', icon: '🛡️' },
  { name: 'Support', href: '/support', icon: '🎧' },
  { name: 'Controls', href: '/controls', icon: '🎛️' },
  { name: 'Payments', href: '/payments', icon: '💰' },
  { name: 'Tax reports', href: '/tax-reports', icon: '🧾' },
  { name: 'Billing', href: '/billing', icon: '💳' },
  { name: 'Templates', href: '/templates', icon: '📝' },
];

export function Sidebar() {
  const location = useLocation() as { pathname: string };

  const { data: unreadData } = useQuery({
    queryKey: ['admin-unread-vendor-chat-count'],
    queryFn: getAdminUnreadVendorChatCount,
    refetchInterval: 5000,
  });

  const unreadCount = unreadData?.unreadCount || 0;

  return (
    <aside className="w-64 shrink-0 clx-sidebar-shell text-slate-100">
      <nav className="p-4">
        <ul className="space-y-1.5">
          {navigation.map((item) => {
            const isActive =
              location.pathname === item.href ||
              (item.href !== '/dashboard' && location.pathname.startsWith(item.href));
            return (
              <li key={item.name}>
                <Link
                  to={item.href}
                  className={`group clx-nav-item flex items-center justify-between px-4 py-2.5 rounded-xl text-sm ${
                    isActive
                      ? 'clx-nav-active clx-nav-active-pill font-semibold text-white'
                      : 'text-slate-200/85 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span className="transition-transform duration-200 group-hover:scale-110">{item.icon}</span>
                    <span>{item.name}</span>
                  </div>
                  {item.badgeKey === 'vendorChat' && unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white animate-pulse shadow-sm">
                      {unreadCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

