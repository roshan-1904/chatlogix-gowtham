import express, { Router, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { asyncHandler } from '../middleware/errorHandler.js';

export const vendorAdminChatRouter = Router();

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB limit
const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'vendor-chat');

type ChatMessageType = 'text' | 'image' | 'video' | 'audio' | 'document';

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.3gp': 'video/3gpp',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.zip': 'application/zip',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw || 'file').replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return base.slice(0, 180) || 'file';
}

function inferMessageType(mimeType?: string | null, explicitType?: unknown): ChatMessageType {
  if (
    typeof explicitType === 'string' &&
    ['text', 'image', 'video', 'audio', 'document'].includes(explicitType)
  ) {
    return explicitType as ChatMessageType;
  }
  const mime = (mimeType || '').toLowerCase();
  if (mime.startsWith('image/') && !mime.includes('svg')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'document';
}

function formatMessagePreview(m: {
  message?: string | null;
  messageType?: string | null;
  mediaFileName?: string | null;
}): string {
  const text = (m.message || '').trim();
  if (text) return text;
  switch (m.messageType) {
    case 'image':
      return '📷 Photo';
    case 'video':
      return '🎥 Video';
    case 'audio':
      return '🎤 Voice message';
    case 'document':
      return `📄 ${m.mediaFileName || 'Document'}`;
    default:
      return '';
  }
}

function shapeMessageDto(m: any) {
  return {
    id: m.id,
    vendorId: m.vendorId,
    sender: m.sender,
    senderName: m.senderName,
    message: m.message,
    messageType: m.messageType || 'text',
    mediaUrl: m.mediaUrl || null,
    mediaMimeType: m.mediaMimeType || null,
    mediaFileName: m.mediaFileName || null,
    mediaSizeBytes: m.mediaSizeBytes ?? null,
    mediaDurationSec: m.mediaDurationSec ?? null,
    readByAdmin: m.readByAdmin,
    readByVendor: m.readByVendor,
    createdAt: m.createdAt.toISOString(),
  };
}

/**
 * Helper to determine if the caller has admin privileges
 */
function isAdmin(user: any): boolean {
  return Array.isArray(user?.roles) && user.roles.includes('admin');
}

/**
 * Resolve which portal side ('admin' | 'vendor') the request is acting on behalf of.
 */
function resolveActingRole(user: any, explicitMode?: unknown, hasTargetVendorId?: boolean): 'admin' | 'vendor' {
  const mode = typeof explicitMode === 'string' ? explicitMode.toLowerCase() : '';
  if (mode === 'admin' && isAdmin(user)) {
    return 'admin';
  }
  if (mode === 'vendor' && user?.vendorId) {
    return 'vendor';
  }
  if (hasTargetVendorId && isAdmin(user)) {
    return 'admin';
  }
  if (user?.vendorId && !hasTargetVendorId) {
    return 'vendor';
  }
  if (isAdmin(user)) {
    return 'admin';
  }
  return 'vendor';
}

/**
 * POST /api/vendor-chat/upload
 * Uploads a photo, video, document, or voice note (up to 25 MB) as raw binary stream.
 * Query params: fileName, mimeType, mode ('admin' | 'vendor'), vendorId (required in admin mode), messageType
 */
vendorAdminChatRouter.post(
  '/upload',
  express.raw({ type: '*/*', limit: MAX_UPLOAD_BYTES }),
  asyncHandler(async (req: Request, res: Response) => {
    const user = req.user as any;
    if (!user) {
      return res.status(401).json({ error: 'unauthorized', message: 'Authentication required' });
    }

    const queryVendorId = typeof req.query.vendorId === 'string' ? req.query.vendorId.trim() : '';
    const actingRole = resolveActingRole(user, req.query.mode, Boolean(queryVendorId));

    let targetVendorId: string;
    if (actingRole === 'admin') {
      if (!isAdmin(user)) {
        return res.status(403).json({ error: 'forbidden', message: 'Admin access required' });
      }
      if (!queryVendorId) {
        return res.status(400).json({ error: 'missing_vendor_id', message: 'vendorId is required for admin' });
      }
      targetVendorId = queryVendorId;
    } else {
      if (!user.vendorId) {
        return res.status(403).json({ error: 'not_a_vendor', message: 'Vendor account required' });
      }
      targetVendorId = user.vendorId;
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'empty_file', message: 'Uploaded file is empty' });
    }

    if (req.body.length > MAX_UPLOAD_BYTES) {
      return res.status(413).json({ error: 'file_too_large', message: 'File exceeds 25 MB limit' });
    }

    // Validate vendor exists and guard vendorId path component
    const safeVendorDirName = targetVendorId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeVendorDirName || safeVendorDirName !== targetVendorId) {
      return res.status(400).json({ error: 'invalid_vendor_id', message: 'Invalid vendorId' });
    }

    const originalName = sanitizeFileName(
      typeof req.query.fileName === 'string' ? req.query.fileName : 'attachment'
    );
    const rawMime =
      typeof req.query.mimeType === 'string' && req.query.mimeType.trim()
        ? req.query.mimeType.trim().slice(0, 120)
        : 'application/octet-stream';

    let ext = path.extname(originalName).toLowerCase();
    if (!ext || ext.length > 10) {
      // Fallback extension from mime type
      const mimeBase = rawMime.split(';')[0].trim().toLowerCase();
      const matched = Object.entries(EXT_TO_MIME).find(([, m]) => m === mimeBase);
      ext = matched ? matched[0] : '.bin';
    }

    const messageType = inferMessageType(rawMime, req.query.messageType);
    const storedFileName = `${randomUUID()}${ext}`;
    const vendorDir = path.join(UPLOAD_ROOT, safeVendorDirName);

    await fsPromises.mkdir(vendorDir, { recursive: true });
    const fullPath = path.join(vendorDir, storedFileName);
    await fsPromises.writeFile(fullPath, req.body);

    const mediaUrl = `/api/vendor-chat/files/${encodeURIComponent(safeVendorDirName)}/${encodeURIComponent(
      storedFileName
    )}`;

    return res.status(201).json({
      mediaUrl,
      mediaMimeType: rawMime,
      mediaFileName: originalName,
      mediaSizeBytes: req.body.length,
      messageType,
    });
  })
);

/**
 * GET /api/vendor-chat/files/:vendorId/:fileName
 * Serves an uploaded chat attachment cleanly with security & MIME headers.
 */
vendorAdminChatRouter.get(
  '/files/:vendorId/:fileName',
  asyncHandler(async (req: Request, res: Response) => {
    const user = req.user as any;
    if (!user) {
      return res.status(401).json({ error: 'unauthorized', message: 'Authentication required' });
    }

    const { vendorId, fileName } = req.params;
    const safeVendor = path.basename(vendorId);
    const safeFile = path.basename(fileName);

    if (
      !safeVendor ||
      !safeFile ||
      safeVendor !== vendorId ||
      safeFile !== fileName ||
      safeVendor.includes('..') ||
      safeFile.includes('..')
    ) {
      return res.status(400).json({ error: 'invalid_path' });
    }

    const allowed = isAdmin(user) || user.vendorId === safeVendor;
    if (!allowed) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const fullPath = path.join(UPLOAD_ROOT, safeVendor, safeFile);
    if (!fullPath.startsWith(UPLOAD_ROOT) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'file_not_found' });
    }

    // Look up original metadata if stored in message row
    const mediaPath = `/api/vendor-chat/files/${encodeURIComponent(safeVendor)}/${encodeURIComponent(safeFile)}`;
    const record = await (prisma as any).vendorAdminMessage.findFirst({
      where: { vendorId: safeVendor, mediaUrl: mediaPath },
      select: { mediaMimeType: true, mediaFileName: true, messageType: true },
    });

    const ext = path.extname(safeFile).toLowerCase();
    const mime =
      record?.mediaMimeType?.split(';')[0]?.trim() ||
      EXT_TO_MIME[ext] ||
      'application/octet-stream';

    const safeDisplayName = sanitizeFileName(record?.mediaFileName || safeFile);
    const lowerMime = mime.toLowerCase();

    // Prevent active HTML/SVG execution in-origin
    const isSafeInlineMedia =
      (lowerMime.startsWith('image/') && !lowerMime.includes('svg')) ||
      lowerMime.startsWith('video/') ||
      lowerMime.startsWith('audio/') ||
      lowerMime === 'application/pdf';

    res.setHeader('Content-Type', mime);
    res.setHeader(
      'Content-Disposition',
      `${isSafeInlineMedia ? 'inline' : 'attachment'}; filename="${safeDisplayName}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');

    return res.sendFile(fullPath);
  })
);

/**
 * GET /api/vendor-chat/messages
 * Fetches messages between a vendor and admin, and marks unread messages as read.
 */
vendorAdminChatRouter.get(
  '/messages',
  asyncHandler(async (req: Request, res: Response) => {
    const user = req.user as any;
    if (!user) {
      return res.status(401).json({ error: 'unauthorized', message: 'Authentication required' });
    }

    const queryVendorId = typeof req.query.vendorId === 'string' ? req.query.vendorId.trim() : '';
    const actingRole = resolveActingRole(user, req.query.mode, Boolean(queryVendorId));

    let targetVendorId: string | undefined;

    if (actingRole === 'admin') {
      if (!isAdmin(user)) {
        return res.status(403).json({ error: 'forbidden', message: 'Admin access required' });
      }
      targetVendorId = queryVendorId;
      if (!targetVendorId) {
        return res.status(400).json({ error: 'missing_vendor_id', message: 'vendorId is required for admin' });
      }
    } else {
      targetVendorId = user.vendorId;
      if (!targetVendorId) {
        return res.status(403).json({ error: 'not_a_vendor', message: 'Vendor account required' });
      }
    }

    const vendor = await prisma.vendor.findUnique({
      where: { id: targetVendorId },
      select: {
        id: true,
        businessName: true,
        phone: true,
        email: true,
        category: true,
        aiPickupDeliveryAddress: true,
        onboardingData: true,
      },
    });

    if (!vendor) {
      return res.status(404).json({ error: 'vendor_not_found', message: 'Vendor not found' });
    }

    const ob = (vendor.onboardingData && typeof vendor.onboardingData === 'object'
      ? vendor.onboardingData
      : {}) as Record<string, any>;
    const shopAddress = vendor.aiPickupDeliveryAddress || ob.shopAddress || null;
    const profilePictureUrl = ob.profilePictureUrl || ob.logoUrl || null;

    const isPeek = req.query.peek === 'true';
    if (!isPeek) {
      if (actingRole === 'admin') {
        await (prisma as any).vendorAdminMessage.updateMany({
          where: {
            vendorId: targetVendorId,
            sender: 'vendor',
            readByAdmin: false,
          },
          data: { readByAdmin: true },
        });
      } else {
        await (prisma as any).vendorAdminMessage.updateMany({
          where: {
            vendorId: targetVendorId,
            sender: 'admin',
            readByVendor: false,
          },
          data: { readByVendor: true },
        });
      }
    }

    const messages = await (prisma as any).vendorAdminMessage.findMany({
      where: { vendorId: targetVendorId },
      orderBy: { createdAt: 'asc' },
    });

    return res.json({
      vendor: {
        id: vendor.id,
        businessName: vendor.businessName,
        phone: vendor.phone,
        email: vendor.email,
        category: vendor.category,
        shopAddress,
        profilePictureUrl,
      },
      messages: messages.map(shapeMessageDto),
    });
  })
);

/**
 * POST /api/vendor-chat/messages
 * Sends a text message or media attachment (photo, video, audio/voice note, document).
 */
vendorAdminChatRouter.post(
  '/messages',
  asyncHandler(async (req: Request, res: Response) => {
    const user = req.user as any;
    if (!user) {
      return res.status(401).json({ error: 'unauthorized', message: 'Authentication required' });
    }

    const {
      message,
      vendorId: requestedVendorId,
      senderRole,
      messageType: rawType,
      mediaUrl,
      mediaMimeType,
      mediaFileName,
      mediaSizeBytes,
      mediaDurationSec,
    } = req.body ?? {};

    const text = typeof message === 'string' ? message.trim() : '';
    const hasMedia = typeof mediaUrl === 'string' && mediaUrl.trim().length > 0;

    if (!text && !hasMedia) {
      return res.status(400).json({ error: 'empty_message', message: 'Message text or attachment is required' });
    }

    if (text.length > 5000) {
      return res.status(400).json({ error: 'message_too_long', message: 'Message exceeds 5000 characters limit' });
    }

    const hasRequestedVendorId = typeof requestedVendorId === 'string' && requestedVendorId.trim().length > 0;
    const actingRole = resolveActingRole(user, senderRole, hasRequestedVendorId);

    let targetVendorId: string;
    let sender: 'vendor' | 'admin';
    let senderName: string;
    let senderId: string;
    let readByAdmin = false;
    let readByVendor = false;

    if (actingRole === 'admin') {
      if (!isAdmin(user)) {
        return res.status(403).json({ error: 'forbidden', message: 'Admin access required' });
      }
      if (!hasRequestedVendorId) {
        return res.status(400).json({ error: 'missing_vendor_id', message: 'vendorId is required for admin replies' });
      }
      targetVendorId = requestedVendorId.trim();
      sender = 'admin';
      senderName = 'ChatLogix Support (Admin)';
      senderId = user.userId || user.id || 'admin';
      readByAdmin = true;
      readByVendor = false;
    } else {
      if (!user.vendorId) {
        return res.status(403).json({ error: 'not_a_vendor', message: 'Vendor account required' });
      }
      targetVendorId = user.vendorId;
      sender = 'vendor';
      senderId = user.userId || user.id || user.vendorId;

      const vendor = await prisma.vendor.findUnique({
        where: { id: targetVendorId },
        select: { businessName: true },
      });
      senderName = vendor?.businessName || 'Vendor';
      readByVendor = true;
      readByAdmin = false;
    }

    const resolvedType: ChatMessageType = hasMedia
      ? inferMessageType(mediaMimeType, rawType)
      : 'text';

    const created = await (prisma as any).vendorAdminMessage.create({
      data: {
        vendorId: targetVendorId,
        sender,
        senderName,
        senderId,
        message: text,
        messageType: resolvedType,
        mediaUrl: hasMedia ? mediaUrl.trim() : null,
        mediaMimeType: typeof mediaMimeType === 'string' ? mediaMimeType.slice(0, 120) : null,
        mediaFileName: typeof mediaFileName === 'string' ? sanitizeFileName(mediaFileName) : null,
        mediaSizeBytes: typeof mediaSizeBytes === 'number' && Number.isFinite(mediaSizeBytes) ? Math.round(mediaSizeBytes) : null,
        mediaDurationSec: typeof mediaDurationSec === 'number' && Number.isFinite(mediaDurationSec) ? mediaDurationSec : null,
        readByAdmin,
        readByVendor,
      },
    });

    return res.status(201).json(shapeMessageDto(created));
  })
);

/**
 * GET /api/vendor-chat/conversations
 * Admin-only: list all vendors with lastMessage and unreadCount.
 */
vendorAdminChatRouter.get(
  '/conversations',
  asyncHandler(async (req: Request, res: Response) => {
    const user = req.user as any;
    if (!user || !isAdmin(user)) {
      return res.status(403).json({ error: 'forbidden', message: 'Admin access required' });
    }

    const search = ((req.query.search as string) || '').trim().toLowerCase();

    const vendors = await prisma.vendor.findMany({
      where: search
        ? {
          OR: [
            { businessName: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
          ],
        }
        : undefined,
      select: {
        id: true,
        businessName: true,
        phone: true,
        email: true,
        category: true,
        registrationStatus: true,
        aiPickupDeliveryAddress: true,
        onboardingData: true,
        updatedAt: true,
      },
      orderBy: { businessName: 'asc' },
    });

    const allMessages = await (prisma as any).vendorAdminMessage.findMany({
      orderBy: { createdAt: 'desc' },
    });

    const vendorMessagesMap = new Map<string, { lastMessage: any; unreadCount: number }>();

    for (const msg of allMessages) {
      if (!vendorMessagesMap.has(msg.vendorId)) {
        vendorMessagesMap.set(msg.vendorId, {
          lastMessage: {
            id: msg.id,
            message: formatMessagePreview(msg),
            messageType: msg.messageType || 'text',
            sender: msg.sender,
            senderName: msg.senderName,
            readByAdmin: msg.readByAdmin,
            readByVendor: msg.readByVendor,
            createdAt: msg.createdAt.toISOString(),
          },
          unreadCount: 0,
        });
      }

      if (msg.sender === 'vendor' && !msg.readByAdmin) {
        const item = vendorMessagesMap.get(msg.vendorId)!;
        item.unreadCount += 1;
      }
    }

    const conversations = vendors.map((v) => {
      const ob = (v.onboardingData && typeof v.onboardingData === 'object' ? v.onboardingData : {}) as Record<string, any>;
      const chatInfo = vendorMessagesMap.get(v.id);

      return {
        vendorId: v.id,
        businessName: v.businessName,
        phone: v.phone,
        email: v.email,
        category: v.category,
        registrationStatus: v.registrationStatus,
        shopAddress: v.aiPickupDeliveryAddress || ob.shopAddress || null,
        profilePictureUrl: ob.profilePictureUrl || ob.logoUrl || null,
        lastMessage: chatInfo?.lastMessage || null,
        unreadCount: chatInfo?.unreadCount || 0,
      };
    });

    conversations.sort((a, b) => {
      if (a.unreadCount !== b.unreadCount) {
        return b.unreadCount - a.unreadCount;
      }
      if (a.lastMessage && b.lastMessage) {
        return new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime();
      }
      if (a.lastMessage) return -1;
      if (b.lastMessage) return 1;
      return a.businessName.localeCompare(b.businessName);
    });

    return res.json({
      conversations,
      totalCount: conversations.length,
      totalUnread: conversations.reduce((acc, c) => acc + c.unreadCount, 0),
    });
  })
);

/**
 * GET /api/vendor-chat/unread-count
 * Returns total unread messages count and latest unread message preview for notifications.
 */
vendorAdminChatRouter.get(
  '/unread-count',
  asyncHandler(async (req: Request, res: Response) => {
    const user = req.user as any;
    if (!user) {
      return res.status(401).json({ error: 'unauthorized', message: 'Authentication required' });
    }

    const actingRole = resolveActingRole(user, req.query.mode, false);

    if (actingRole === 'admin') {
      if (!isAdmin(user)) {
        return res.json({ unreadCount: 0, latestMessage: null });
      }
      const [unreadCount, latest] = await Promise.all([
        (prisma as any).vendorAdminMessage.count({
          where: {
            sender: 'vendor',
            readByAdmin: false,
          },
        }),
        (prisma as any).vendorAdminMessage.findFirst({
          where: {
            sender: 'vendor',
            readByAdmin: false,
          },
          orderBy: { createdAt: 'desc' },
          include: {
            vendor: { select: { businessName: true } },
          },
        }),
      ]);

      return res.json({
        unreadCount,
        latestMessage: latest
          ? {
            id: latest.id,
            vendorId: latest.vendorId,
            sender: latest.sender,
            senderName: latest.vendor?.businessName || latest.senderName || 'Vendor',
            message: formatMessagePreview(latest),
            createdAt: latest.createdAt.toISOString(),
          }
          : null,
      });
    } else {
      if (!user.vendorId) {
        return res.json({ unreadCount: 0, latestMessage: null });
      }
      const [unreadCount, latest] = await Promise.all([
        (prisma as any).vendorAdminMessage.count({
          where: {
            vendorId: user.vendorId,
            sender: 'admin',
            readByVendor: false,
          },
        }),
        (prisma as any).vendorAdminMessage.findFirst({
          where: {
            vendorId: user.vendorId,
            sender: 'admin',
            readByVendor: false,
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return res.json({
        unreadCount,
        latestMessage: latest
          ? {
            id: latest.id,
            vendorId: latest.vendorId,
            sender: latest.sender,
            senderName: latest.senderName || 'Admin Support',
            message: formatMessagePreview(latest),
            createdAt: latest.createdAt.toISOString(),
          }
          : null,
      });
    }
  })
);
