import { Card } from '@chatlogix/ui';
import { VendorAdminChatPanel } from '../components/support/VendorAdminChatPanel';

export function Support() {
  return (
    <div className="max-w-6xl mx-auto space-y-5 clx-stagger">
      <div>
        <h1 className="text-2xl font-bold tracking-tight clx-gradient-heading">
          Admin Support & Live Chat
        </h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Facing any issue with orders, payouts, catalog, or WhatsApp AI? Chat directly with our Admin Support team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Main Chat Panel */}
        <div className="lg:col-span-2 rounded-2xl overflow-hidden border border-slate-200/80 shadow-md bg-white clx-card">
          <VendorAdminChatPanel isActive={true} heightClass="h-[600px]" />
        </div>

        {/* Side Info Cards */}
        <div className="space-y-4 clx-stagger">
          <Card className="p-4 border border-slate-200/80 bg-white space-y-3 clx-card-hover">
            <h3 className="text-sm font-bold text-[#0A2540] flex items-center gap-2">
              <span>⚡</span>
              <span>How Admin Chat Works</span>
            </h3>
            <ul className="text-xs text-gray-600 space-y-2.5 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-[#019D57] font-bold">✓</span>
                <span>Messages go directly to the ChatLogix Admin Portal team.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gray-500 font-bold">✓</span>
                <span>
                  A <strong>Single Tick (✓)</strong> means your message is delivered to Admin.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#0295f6] font-bold">✓✓</span>
                <span>
                  A <strong>Blue Double Tick (✓✓)</strong> confirms Admin has opened and read your message.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#019D57] font-bold">🔔</span>
                <span>
                  You&apos;ll get an instant animated notification whenever Admin replies or sends an inquiry.
                </span>
              </li>
            </ul>
          </Card>

          <Card className="p-4 border border-[#019D57]/20 bg-gradient-to-br from-[#f4fbf8] to-[#eaf6f0] space-y-2.5 clx-card-hover">
            <h3 className="text-sm font-bold text-[#0A2540] flex items-center gap-2">
              <span>🛡️</span>
              <span>Common Support Topics</span>
            </h3>
            <div className="text-xs text-[#0A2540]/80 space-y-1.5">
              <p>&bull; Storefront verification &amp; profile changes</p>
              <p>&bull; Payment gateway &amp; settlement status</p>
              <p>&bull; Bulk product catalog upload issues</p>
              <p>&bull; WhatsApp Business connection help</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
