import { tokenStorage } from '@chatlogix/auth';
import { apiClient, API_URL } from '../lib/api';

export type ChatMessageType = 'text' | 'image' | 'video' | 'audio' | 'document';

export interface VendorAdminChatMessage {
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

export interface VendorChatResponse {
  vendor: {
    id: string;
    businessName: string;
    phone: string;
    email: string;
    category: string | null;
    shopAddress: string | null;
    profilePictureUrl: string | null;
  };
  messages: VendorAdminChatMessage[];
}

export interface UnreadChatStatus {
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

export interface SendMessagePayload {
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

export function resolveChatMediaUrl(relativeOrFullUrl: string): string {
  if (/^https?:\/\//i.test(relativeOrFullUrl)) return relativeOrFullUrl;
  return `${ORIGIN}${relativeOrFullUrl}`;
}

export async function fetchAuthorizedChatBlobUrl(relativeUrl: string): Promise<string> {
  const cached = blobCache.get(relativeUrl);
  if (cached) return cached;

  const pending = inFlightCache.get(relativeUrl);
  if (pending) return pending;

  const req = (async () => {
    const token = tokenStorage.getToken();
    const res = await fetch(resolveChatMediaUrl(relativeUrl), {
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

export async function downloadChatAttachment(relativeUrl: string, fileName: string): Promise<void> {
  const objUrl = await fetchAuthorizedChatBlobUrl(relativeUrl);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = fileName || 'attachment';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function getVendorAdminMessages(): Promise<VendorChatResponse> {
  return apiClient.get<VendorChatResponse>('/vendor-chat/messages?mode=vendor');
}

export async function uploadVendorChatMedia(
  file: Blob,
  fileName: string,
  mimeType: string,
  messageType?: ChatMessageType
): Promise<UploadedChatMedia> {
  const token = tokenStorage.getToken();
  const params = new URLSearchParams({
    mode: 'vendor',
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

export async function sendVendorAdminMessage(
  payload: string | SendMessagePayload
): Promise<VendorAdminChatMessage> {
  const body =
    typeof payload === 'string'
      ? { message: payload, senderRole: 'vendor' }
      : { ...payload, senderRole: 'vendor' };
  return apiClient.post<VendorAdminChatMessage>('/vendor-chat/messages', body);
}

export async function getAdminChatUnreadCount(): Promise<UnreadChatStatus> {
  return apiClient.get<UnreadChatStatus>('/vendor-chat/unread-count?mode=vendor');
}
