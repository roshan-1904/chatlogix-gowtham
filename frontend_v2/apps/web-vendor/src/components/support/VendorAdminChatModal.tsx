import { Modal } from '@chatlogix/ui';
import { VendorAdminChatPanel } from './VendorAdminChatPanel';

interface VendorAdminChatModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function VendorAdminChatModal({ isOpen, onClose }: VendorAdminChatModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Admin Platform Support"
      size="lg"
    >
      <div className="-mx-4 -my-3">
        <VendorAdminChatPanel isActive={isOpen} heightClass="h-[520px]" />
      </div>
    </Modal>
  );
}
