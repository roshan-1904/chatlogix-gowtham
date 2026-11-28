import { tokenStorage } from '@chatlogix/auth';
import { apiClient, API_URL } from './api';

export type ChatMessageType = 'text' | 'image' | 'video' | 'audio' | 'document';

export interface VendorChatConversation {
  vendorId: string;
  businessName: string;
  phone: string;
  email: string;
  category: string | null;
  registrationStatus: string;
  shopAddress: string | null;
  profilePictureUrl: string | null;
  lastMessage: {
    id: string;
    message: string;
    messageType?: ChatMessageType;
    sender: 'vendor' | 'admin';
    senderName: string;
    readByAdmin?: boolean;
    readByVendor?: boolean;
    createdAt: string;
  } | null;
  unreadCount: number;
}

export interface VendorChatListResponse {
  conversations: VendorChatConversation[];
  totalCount: number;
  totalUnread: number;
}

export interface VendorChatMessage {
  id: string;
  vendorId: string;
  sender: 'vendor' | 'admin';
  senderName: string;
  message: string;
  messageType: ChatMessageType;
  mediaUrl: string | null;
  mediaMimeType: string | null;
  mediaFileName: string | null;
  mediaSizeBytes: number | null;
  mediaDurationSec: number | null;
  readByAdmin: boolean;
  readByVendor: boolean;
  createdAt: string;
}

export interface VendorChatDetailResponse {
  vendor: {
    id: string;
    businessName: string;
    phone: string;
    email: string;
    category: string | null;
    shopAddress: string | null;
    profilePictureUrl: string | null;
  };
  messages: VendorChatMessage[];
}

export interface AdminUnreadChatStatus {
  unreadCount: number;
  latestMessage: {
    id: string;
    vendorId: string;
    sender: 'vendor' | 'admin';
    senderName: string;
    message: string;
    createdAt: string;
  } | null;
}

export interface UploadedChatMedia {
  mediaUrl: string;
  mediaMimeType: string;
  mediaFileName: string;
  mediaSizeBytes: number;
  messageType: ChatMessageType;
}

export interface AdminSendMessagePayload {
  message?: string;
  messageType?: ChatMessageType;
  mediaUrl?: string | null;
  mediaMimeType?: string | null;
  mediaFileName?: string | null;
  mediaSizeBytes?: number | null;
  mediaDurationSec?: number | null;
}

const ORIGIN = API_URL.replace(/\/api\/?$/, '');
const blobCache = new Map<string, string>();
const inFlightCache = new Map<string, Promise<string>>();

export function resolveAdminChatMediaUrl(relativeOrFullUrl: string): string {
  if (/^https?:\/\//i.test(relativeOrFullUrl)) return relativeOrFullUrl;
  return `${ORIGIN}${relativeOrFullUrl}`;
}

export async function fetchAuthorizedAdminChatBlobUrl(relativeUrl: string): Promise<string> {
  const cached = blobCache.get(relativeUrl);
  if (cached) return cached;

  const pending = inFlightCache.get(relativeUrl);
  if (pending) return pending;

  const req = (async () => {
    const token = tokenStorage.getToken();
    const res = await fetch(resolveAdminChatMediaUrl(relativeUrl), {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch attachment (${res.status})`);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    blobCache.set(relativeUrl, objUrl);
    return objUrl;
  })();

  inFlightCache.set(relativeUrl, req);
  try {
    return await req;
  } finally {
    inFlightCache.delete(relativeUrl);
  }
}

export async function downloadAdminChatAttachment(relativeUrl: string, fileName: string): Promise<void> {
  const objUrl = await fetchAuthorizedAdminChatBlobUrl(relativeUrl);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = fileName || 'attachment';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function uploadAdminChatMedia(
  vendorId: string,
  file: Blob,
  fileName: string,
  mimeType: string,
  messageType?: ChatMessageType
): Promise<UploadedChatMedia> {
  const token = tokenStorage.getToken();
  const params = new URLSearchParams({
    mode: 'admin',
    vendorId,
    fileName: fileName || 'attachment',
    mimeType: mimeType || 'application/octet-stream',
  });
  if (messageType) {
    params.set('messageType', messageType);
  }

  const res = await fetch(`${API_URL}/vendor-chat/upload?${params.toString()}`, {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/octet-stream',
    },
    body: file,
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(errData?.message || `Upload failed (${res.status})`);
  }

  return (await res.json()) as UploadedChatMedia;
}

export async function getVendorChatConversations(search?: string): Promise<VendorChatListResponse> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  return apiClient.get<VendorChatListResponse>(`/vendor-chat/conversations${query}`);
}

export async function getVendorChatMessages(vendorId: string): Promise<VendorChatDetailResponse> {
  return apiClient.get<VendorChatDetailResponse>(
    `/vendor-chat/messages?vendorId=${encodeURIComponent(vendorId)}&mode=admin`
  );
}

export async function sendAdminVendorChatMessage(
  vendorId: string,
  payload: string | AdminSendMessagePayload
): Promise<VendorChatMessage> {
  const body =
    typeof payload === 'string'
      ? { vendorId, message: payload, senderRole: 'admin' }
      : { ...payload, vendorId, senderRole: 'admin' };
  return apiClient.post<VendorChatMessage>('/vendor-chat/messages', body);
}

export async function getAdminUnreadVendorChatCount(): Promise<AdminUnreadChatStatus> {
  return apiClient.get<AdminUnreadChatStatus>('/vendor-chat/unread-count?mode=admin');
}
