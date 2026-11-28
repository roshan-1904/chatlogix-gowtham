import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Badge } from '@chatlogix/ui';
import { Link, useSearchParams } from 'react-router-dom';
import {
  getVendorChatConversations,
  getVendorChatMessages,
  sendAdminVendorChatMessage,
  uploadAdminChatMedia,
  type AdminSendMessagePayload,
  type ChatMessageType,
  type VendorChatConversation,
  type VendorChatDetailResponse,
  type VendorChatMessage,
} from '../lib/vendorChat';
import {
  ChatMediaContent,
  formatAudioTime,
  formatBytes,
} from '../components/support/ChatMediaContent';

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'V';
}

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}

function WhatsAppTick({ read }: { read: boolean }) {
  if (read) {
    return (
      <span
        className="inline-flex items-center text-[#0295f6] animate-in zoom-in-75 duration-200"
        title="Seen by Vendor"
      >
        <svg viewBox="0 0 18 15" width="17" height="14" className="shrink-0" aria-label="Seen">
          <path
            fill="currentColor"
            d="M15.01 3.316l-.478-.372a.365.365 0 0 0-.51.063L8.666 9.879a.32.32 0 0 1-.484.033l-.358-.325a.319.319 0 0 0-.484.032l-.378.483a.418.418 0 0 0 .036.541l1.32 1.266c.143.14.361.125.484-.033l6.272-8.048a.366.366 0 0 0-.064-.512zm-4.1 0l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"
          />
        </svg>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center text-gray-500" title="Sent (Not opened yet)">
      <svg viewBox="0 0 16 15" width="15" height="14" className="shrink-0" aria-label="Sent">
        <path
          fill="currentColor"
          d="M10.91 3.316l-.478-.372a.365.365 0 0 0-.51.063L4.566 9.879a.32.32 0 0 1-.484.033L1.891 7.769a.366.366 0 0 0-.515.006l-.423.433a.364.364 0 0 0 .006.514l3.258 3.185c.143.14.361.125.484-.033l6.272-8.048a.365.365 0 0 0-.063-.51z"
        />
      </svg>
    </span>
  );
}

const ADMIN_QUICK_REPLIES = [
  '👋 Hello! How can we assist your shop today?',
  '✅ We have verified and approved your store update.',
  '💰 Your payout settlement has been processed successfully.',
  '📍 Could you please verify your shop pickup and delivery address?',
  '📦 We reviewed your product catalog and it is live now.',
];

interface StagedFile {
  file: File;
  previewUrl: string | null;
  kind: ChatMessageType;
}

export function VendorChats() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedVendorIdFromUrl = searchParams.get('vendorId');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(selectedVendorIdFromUrl);
  const [replyText, setReplyText] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [stagedFile, setStagedFile] = useState<StagedFile | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);

  // Voice note state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const photoVideoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);

  const { data: convData, isLoading: convsLoading } = useQuery({
    queryKey: ['admin-vendor-conversations', searchQuery],
    queryFn: () => getVendorChatConversations(searchQuery),
    refetchInterval: 3000,
  });

  const conversations = useMemo(
    () => convData?.conversations || [],
    [convData?.conversations]
  );

  useEffect(() => {
    if (selectedVendorIdFromUrl) {
      setSelectedVendorId(selectedVendorIdFromUrl);
    } else if (!selectedVendorId && conversations.length > 0) {
      setSelectedVendorId(conversations[0].vendorId);
    }
  }, [conversations, selectedVendorId, selectedVendorIdFromUrl]);

  const selectVendor = (id: string) => {
    setSelectedVendorId(id);
    setSearchParams({ vendorId: id });
    setUploadError(null);
  };

  const { data: chatData, isLoading: chatLoading } = useQuery({
    queryKey: ['admin-vendor-messages', selectedVendorId],
    queryFn: () => (selectedVendorId ? getVendorChatMessages(selectedVendorId) : null),
    enabled: Boolean(selectedVendorId),
    refetchInterval: selectedVendorId ? 2500 : false,
  });

  useEffect(() => {
    if (chatData && selectedVendorId) {
      void queryClient.invalidateQueries({ queryKey: ['admin-unread-vendor-chat-count'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-vendor-conversations'] });
    }
  }, [chatData, selectedVendorId, queryClient]);

  const messages = chatData?.messages || [];
  const currentVendor = chatData?.vendor || conversations.find((c) => c.vendorId === selectedVendorId);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom();
    }
  }, [messages.length, selectedVendorId]);

  useEffect(() => {
    if (!attachMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [attachMenuOpen]);

  useEffect(() => {
    return () => {
      if (stagedFile?.previewUrl) URL.revokeObjectURL(stagedFile.previewUrl);
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stagedFile]);

  const appendMessageToCache = (newMsg: VendorChatMessage) => {
    queryClient.setQueryData<VendorChatDetailResponse | null | undefined>(
      ['admin-vendor-messages', selectedVendorId],
      (old) => {
        if (!old) return old;
        return {
          ...old,
          messages: [...old.messages, newMsg],
        };
      }
    );
    void queryClient.invalidateQueries({ queryKey: ['admin-vendor-messages', selectedVendorId] });
    void queryClient.invalidateQueries({ queryKey: ['admin-vendor-conversations'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-unread-vendor-chat-count'] });
    setTimeout(scrollToBottom, 50);
  };

  const sendMutation = useMutation({
    mutationFn: ({ vId, payload }: { vId: string; payload: string | AdminSendMessagePayload }) =>
      sendAdminVendorChatMessage(vId, payload),
    onSuccess: (newMsg) => {
      setReplyText('');
      appendMessageToCache(newMsg);
    },
    onError: (err: unknown) => {
      const errMsg = err instanceof Error ? err.message : 'Failed to send message.';
      setUploadError(errMsg);
    },
  });

  const stageSelectedFile = (file: File, forcedKind?: ChatMessageType) => {
    setUploadError(null);
    if (file.size > MAX_FILE_BYTES) {
      setUploadError('File is too large. Maximum size is 25 MB.');
      return;
    }

    if (stagedFile?.previewUrl) URL.revokeObjectURL(stagedFile.previewUrl);

    const mime = file.type.toLowerCase();
    let kind: ChatMessageType = forcedKind || 'document';
    if (!forcedKind) {
      if (mime.startsWith('image/') && !mime.includes('svg')) kind = 'image';
      else if (mime.startsWith('video/')) kind = 'video';
      else if (mime.startsWith('audio/')) kind = 'audio';
      else kind = 'document';
    }

    const previewUrl = kind === 'image' || kind === 'video' ? URL.createObjectURL(file) : null;
    setStagedFile({ file, previewUrl, kind });
    setAttachMenuOpen(false);
  };

  const clearStagedFile = () => {
    if (stagedFile?.previewUrl) URL.revokeObjectURL(stagedFile.previewUrl);
    setStagedFile(null);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedVendorId || sendMutation.isPending || isUploading) return;

    setUploadError(null);
    const text = replyText.trim();

    if (stagedFile) {
      try {
        setIsUploading(true);
        const uploaded = await uploadAdminChatMedia(
          selectedVendorId,
          stagedFile.file,
          stagedFile.file.name,
          stagedFile.file.type || 'application/octet-stream',
          stagedFile.kind
        );
        await sendMutation.mutateAsync({
          vId: selectedVendorId,
          payload: {
            message: text,
            messageType: uploaded.messageType,
            mediaUrl: uploaded.mediaUrl,
            mediaMimeType: uploaded.mediaMimeType,
            mediaFileName: uploaded.mediaFileName,
            mediaSizeBytes: uploaded.mediaSizeBytes,
          },
        });
        clearStagedFile();
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : 'Failed to upload file.';
        setUploadError(errMsg);
      } finally {
        setIsUploading(false);
      }
      return;
    }

    if (!text) return;
    sendMutation.mutate({ vId: selectedVendorId, payload: text });
  };

  // Voice Note Recording
  const startVoiceRecording = async () => {
    if (!selectedVendorId) return;
    setUploadError(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setUploadError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);
      setAttachMenuOpen(false);

      recorder.start(200);
      timerRef.current = setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 250);
    } catch {
      setUploadError('Microphone access denied or unavailable.');
    }
  };

  const stopTracksAndTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const cancelVoiceRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = null;
      rec.stop();
    }
    stopTracksAndTimer();
    chunksRef.current = [];
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const sendVoiceRecording = () => {
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive' || !selectedVendorId) return;

    const elapsedSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
    const recMime = rec.mimeType || 'audio/webm';
    const targetVId = selectedVendorId;

    rec.onstop = () => {
      void (async () => {
        stopTracksAndTimer();
        setIsRecording(false);
        setRecordSeconds(0);

        const blob = new Blob(chunksRef.current, { type: recMime });
        chunksRef.current = [];

        if (blob.size < 100) {
          setUploadError('Voice recording was too short.');
          return;
        }

        try {
          setIsUploading(true);
          const ext = recMime.includes('mp4') ? 'm4a' : recMime.includes('ogg') ? 'ogg' : 'webm';
          const uploaded = await uploadAdminChatMedia(
            targetVId,
            blob,
            `voice-note-${Date.now()}.${ext}`,
            recMime,
            'audio'
          );
          await sendMutation.mutateAsync({
            vId: targetVId,
            payload: {
              message: '',
              messageType: 'audio',
              mediaUrl: uploaded.mediaUrl,
              mediaMimeType: uploaded.mediaMimeType,
              mediaFileName: uploaded.mediaFileName,
              mediaSizeBytes: uploaded.mediaSizeBytes,
              mediaDurationSec: elapsedSec,
            },
          });
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : 'Failed to send voice note.';
          setUploadError(errMsg);
        } finally {
          setIsUploading(false);
        }
      })();
    };

    rec.stop();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!selectedVendorId) return;
    const file = e.dataTransfer.files?.[0];
    if (file) stageSelectedFile(file);
  };

  const filteredConversations = conversations.filter((c) => {
    if (filterMode === 'unread') {
      return c.unreadCount > 0;
    }
    return true;
  });

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      const now = new Date();
      if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const canSend = Boolean(replyText.trim() || stagedFile);

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col -m-6 bg-slate-100">
      {/* Hidden File Pickers */}
      <input
        ref={photoVideoInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) stageSelectedFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={docInputRef}
        type="file"
        accept="*/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) stageSelectedFile(f, 'document');
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="px-6 py-3.5 bg-gradient-to-r from-white via-[#f7fbf9] to-[#eef8f3] border-b border-slate-200/80 flex items-center justify-between shadow-2xs">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0A2540] flex items-center gap-2">
            <span>💬</span>
            <span className="clx-gradient-heading">Vendor Support &amp; Inquiries</span>
            {convData?.totalUnread ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-600 text-white animate-pulse shadow-xs">
                {convData.totalUnread} Unread
              </span>
            ) : null}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Share photos, videos, laptop files &amp; voice notes with individual vendors &bull; ✓ Sent, ✓✓ Seen
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/vendors">
            <Button variant="ghost" size="sm" className="text-xs border border-gray-300">
              🏪 View All Vendors
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column: Vendor List */}
        <aside className="w-80 sm:w-96 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-gray-200 space-y-2.5 bg-slate-50">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shop name or phone..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-gray-400 text-xs">
                🔍
              </span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-gray-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`flex-1 py-1 text-xs font-semibold rounded-md transition-all ${
                  filterMode === 'all'
                    ? 'bg-white text-gray-900 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                All Shops ({conversations.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('unread')}
                className={`flex-1 py-1 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
                  filterMode === 'unread'
                    ? 'bg-white text-rose-700 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span>Unread</span>
                {convData?.totalUnread ? (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white font-bold">
                    {convData.totalUnread}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {convsLoading && conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">Loading vendors...</div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-400">
                {filterMode === 'unread' ? 'No unread vendor messages.' : 'No vendors matching search.'}
              </div>
            ) : (
              filteredConversations.map((vendorItem: VendorChatConversation) => {
                const isSelected = vendorItem.vendorId === selectedVendorId;
                const hasUnread = vendorItem.unreadCount > 0;

                return (
                  <button
                    type="button"
                    key={vendorItem.vendorId}
                    onClick={() => selectVendor(vendorItem.vendorId)}
                    className={`w-full text-left p-3.5 flex items-start gap-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-primary-50/80 border-l-4 border-primary-600'
                        : 'hover:bg-slate-50 border-l-4 border-transparent'
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      {vendorItem.profilePictureUrl ? (
                        <img
                          src={vendorItem.profilePictureUrl}
                          alt={vendorItem.businessName}
                          className="h-11 w-11 rounded-xl object-cover ring-1 ring-gray-200 bg-white"
                        />
                      ) : (
                        <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center text-sm font-bold shadow-2xs">
                          {getInitials(vendorItem.businessName)}
                        </div>
                      )}

                      {hasUnread && (
                        <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-600 ring-2 ring-white" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-bold text-gray-900 truncate">
                          {vendorItem.businessName}
                        </h4>
                        <span className="text-[10px] text-gray-400 flex-shrink-0">
                          {formatTime(vendorItem.lastMessage?.createdAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5">
                        {vendorItem.category && (
                          <span className="text-[9px] font-semibold text-primary-700 bg-primary-100/70 px-1.5 py-0.2 rounded">
                            {vendorItem.category}
                          </span>
                        )}
                        <span className="text-[10px] text-gray-500 font-mono truncate">
                          {vendorItem.phone}
                        </span>
                      </div>

                      <div
                        className={`text-[11px] mt-1 flex items-center gap-1 truncate ${hasUnread ? 'font-bold text-gray-900' : 'text-gray-500'
                          }`}
                      >
                        {vendorItem.lastMessage?.sender === 'admin' && (
                          <WhatsAppTick read={Boolean(vendorItem.lastMessage.readByVendor)} />
                        )}
                        <span className="truncate">
                          {vendorItem.lastMessage ? (
                            vendorItem.lastMessage.message
                          ) : (
                            <span className="italic text-gray-400">No messages yet. Click to chat.</span>
                          )}
                        </span>
                      </div>
                    </div>

                    {hasUnread && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white animate-bounce">
                        {vendorItem.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Column: Chat Window */}
        <main
          className="relative flex-1 flex flex-col bg-[#efeae2] min-w-0"
          onDragOver={(e) => {
            e.preventDefault();
            if (selectedVendorId) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {/* Drag & Drop Overlay */}
          {isDragging && (
            <div className="absolute inset-0 z-40 bg-emerald-600/20 backdrop-blur-[2px] border-2 border-dashed border-emerald-600 flex items-center justify-center pointer-events-none">
              <div className="bg-white rounded-2xl px-6 py-4 shadow-xl text-center">
                <span className="text-3xl block mb-1">📎</span>
                <p className="text-sm font-bold text-gray-900">Drop Photo, Video, or File Here</p>
                <p className="text-xs text-gray-500">Share directly with {currentVendor?.businessName}</p>
              </div>
            </div>
          )}

          {selectedVendorId && currentVendor ? (
            <>
              {/* Active Chat Header */}
              <div className="px-5 py-3 bg-white border-b border-gray-200 flex items-center justify-between shadow-2xs shrink-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  {currentVendor.profilePictureUrl ? (
                    <img
                      src={currentVendor.profilePictureUrl}
                      alt={currentVendor.businessName}
                      className="h-10 w-10 rounded-xl object-cover ring-2 ring-gray-200 bg-white flex-shrink-0"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-xs">
                      {getInitials(currentVendor.businessName)}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-gray-900 truncate">
                        {currentVendor.businessName}
                      </h3>
                      <Badge variant="success">Active</Badge>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5 flex-wrap">
                      <span className="font-mono">📞 {currentVendor.phone}</span>
                      {currentVendor.email && <span>✉️ {currentVendor.email}</span>}
                      {currentVendor.shopAddress && (
                        <span className="truncate max-w-xs text-gray-600">
                          📍 {currentVendor.shopAddress}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <Link to={`/vendors/${selectedVendorId}/shop`}>
                    <Button variant="ghost" size="sm" className="text-xs border border-gray-300">
                      <span>Shop Inspection ↗</span>
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Messages Thread */}
              <div
                className="flex-1 overflow-y-auto p-5 space-y-2.5"
                style={{
                  backgroundImage: 'radial-gradient(rgba(7,35,73,0.06) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              >
                {chatLoading && messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-xs text-gray-500">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center p-6">
                    <div className="bg-white/95 rounded-2xl p-6 shadow-sm border border-gray-200 max-w-sm space-y-2">
                      <div className="h-12 w-12 mx-auto rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center text-2xl shadow-2xs">
                        💬
                      </div>
                      <h5 className="font-bold text-gray-800 text-sm">
                        No Messages with {currentVendor.businessName} yet
                      </h5>
                      <p className="text-xs text-gray-500 leading-relaxed">
                        Send text, photos, videos, laptop files, or voice notes to this vendor below.
                      </p>
                    </div>
                  </div>
                ) : (
                  messages.map((msg: VendorChatMessage) => {
                    const isAdminMsg = msg.sender === 'admin';
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2.5 ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isAdminMsg && (
                          <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center text-xs font-bold flex-shrink-0 shadow-2xs">
                            {getInitials(msg.senderName || currentVendor.businessName)}
                          </div>
                        )}

                        <div
                          className={`max-w-[78%] sm:max-w-[66%] rounded-xl px-3.5 py-2 shadow-sm text-xs leading-relaxed ${
                            isAdminMsg
                              ? 'bg-[#d9fdd3] text-gray-900 border border-emerald-200/90 rounded-br-xs'
                              : 'bg-white text-gray-900 border border-gray-200/90 rounded-bl-xs'
                          }`}
                        >
                          {!isAdminMsg && (
                            <span className="text-[10px] font-bold text-primary-700 block mb-1">
                              {msg.senderName || currentVendor.businessName}
                            </span>
                          )}

                          {msg.mediaUrl && (
                            <ChatMediaContent
                              messageType={msg.messageType || 'document'}
                              mediaUrl={msg.mediaUrl}
                              mediaMimeType={msg.mediaMimeType}
                              mediaFileName={msg.mediaFileName}
                              mediaSizeBytes={msg.mediaSizeBytes}
                              mediaDurationSec={msg.mediaDurationSec}
                              isOutgoing={isAdminMsg}
                              onImageClick={(url, name) => setLightboxImage({ url, name })}
                            />
                          )}

                          {msg.message && (
                            <p className="whitespace-pre-wrap break-words text-[13px]">{msg.message}</p>
                          )}

                          <div className="text-[10px] mt-1 flex items-center justify-end gap-1.5 text-gray-500 select-none">
                            <span>{formatTime(msg.createdAt)}</span>
                            {isAdminMsg && <WhatsAppTick read={Boolean(msg.readByVendor)} />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Error banner if upload/mic fails */}
              {uploadError && (
                <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-700 flex items-center justify-between">
                  <span>{uploadError}</span>
                  <button
                    type="button"
                    onClick={() => setUploadError(null)}
                    className="font-bold px-2"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Staged Attachment Preview Banner */}
              {stagedFile && (
                <div className="px-5 py-2.5 bg-white border-t border-gray-200 flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-150 shrink-0">
                  {stagedFile.kind === 'image' && stagedFile.previewUrl ? (
                    <img
                      src={stagedFile.previewUrl}
                      alt={stagedFile.file.name}
                      className="h-12 w-12 rounded-lg object-cover border border-gray-300 shrink-0"
                    />
                  ) : stagedFile.kind === 'video' && stagedFile.previewUrl ? (
                    <video
                      src={stagedFile.previewUrl}
                      muted
                      className="h-12 w-16 rounded-lg object-cover bg-black shrink-0"
                    >
                      <track kind="captions" />
                    </video>
                  ) : (
                    <div className="h-11 w-11 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-lg shrink-0">
                      📄
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-gray-900 truncate">{stagedFile.file.name}</p>
                    <p className="text-[11px] text-gray-500">
                      {formatBytes(stagedFile.file.size)} &bull; Add a caption below or click Send
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={clearStagedFile}
                    disabled={isUploading}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 text-xs font-bold"
                    title="Remove attachment"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Quick Template Chips */}
              <div className="px-5 py-2 bg-white/95 border-t border-gray-200/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex-shrink-0">
                  Quick Reply:
                </span>
                {ADMIN_QUICK_REPLIES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReplyText((prev) => (prev ? `${prev} ${t}` : t))}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-primary-50 hover:text-primary-700 text-gray-600 border border-gray-200 transition-colors flex-shrink-0"
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* WhatsApp Style Composer OR Voice Recording Bar */}
              {isRecording ? (
                <div className="p-3.5 bg-[#f0f2f5] border-t border-gray-200 flex items-center justify-between gap-3 shrink-0 animate-in fade-in duration-150">
                  <button
                    type="button"
                    onClick={cancelVoiceRecording}
                    className="h-10 w-10 rounded-full bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shadow-2xs transition-colors"
                    title="Cancel voice recording"
                  >
                    🗑️
                  </button>

                  <div className="flex-1 flex items-center gap-3 bg-white rounded-full px-4 py-2 border border-rose-200 shadow-2xs">
                    <span className="h-3 w-3 rounded-full bg-rose-600 animate-ping shrink-0" />
                    <span className="text-xs font-bold text-rose-700 font-mono tabular-nums">
                      {formatAudioTime(recordSeconds)}
                    </span>
                    <span className="text-xs text-gray-600 truncate">
                      Recording voice note to {currentVendor.businessName}...
                    </span>
                    <div className="ml-auto hidden sm:flex items-center gap-1 h-4">
                      {[45, 85, 50, 95, 65, 90, 55].map((h, idx) => (
                        <span
                          key={idx}
                          className="w-1 rounded-full bg-rose-400 animate-pulse"
                          style={{ height: `${h}%`, animationDelay: `${idx * 100}ms` }}
                        />
                      ))}
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={sendVoiceRecording}
                    className="h-11 px-5 rounded-full bg-[#00a884] hover:bg-[#008f6f] border-none text-white font-semibold shadow-sm flex items-center gap-1.5"
                  >
                    <span>Send</span>
                    <span>➤</span>
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    void handleSend(e);
                  }}
                  className="relative p-3.5 bg-[#f0f2f5] border-t border-gray-200 flex items-end gap-2.5 shrink-0"
                >
                  {/* Attachment Picker (+ / Paperclip) */}
                  <div className="relative" ref={attachMenuRef}>
                    <button
                      type="button"
                      onClick={() => setAttachMenuOpen((o) => !o)}
                      disabled={isUploading}
                      className="h-[48px] w-[44px] rounded-xl bg-white hover:bg-gray-100 border border-gray-300 text-gray-600 flex items-center justify-center shadow-2xs transition-all text-lg"
                      title="Attach Photos, Videos, or Laptop Files"
                    >
                      📎
                    </button>

                    {attachMenuOpen && (
                      <div className="clx-dropdown-enter absolute bottom-14 left-0 w-56 rounded-2xl border border-slate-200 bg-white py-2 shadow-2xl z-50">
                        <button
                          type="button"
                          onClick={() => photoVideoInputRef.current?.click()}
                          className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-purple-50 text-left transition-colors"
                        >
                          <span className="h-8 w-8 rounded-full bg-gradient-to-tr from-purple-600 to-pink-500 text-white flex items-center justify-center text-sm shadow-xs">
                            📷
                          </span>
                          <div>
                            <span className="text-xs font-bold text-gray-900 block">Photos &amp; Videos</span>
                            <span className="text-[10px] text-gray-500">Images or video clips</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => docInputRef.current?.click()}
                          className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-blue-50 text-left transition-colors"
                        >
                          <span className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center text-sm shadow-xs">
                            📄
                          </span>
                          <div>
                            <span className="text-xs font-bold text-gray-900 block">Document / File</span>
                            <span className="text-[10px] text-gray-500">PDF, Excel, Word, ZIP</span>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>

                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isUploading}
                    placeholder={
                      stagedFile
                        ? 'Add a caption (optional)...'
                        : `Reply to ${currentVendor.businessName} or attach photo/video/file...`
                    }
                    className="flex-1 px-3.5 py-2 text-xs bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none transition-all placeholder:text-gray-400 shadow-2xs"
                  />

                  {canSend || isUploading ? (
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={sendMutation.isPending || isUploading}
                      className="px-5 py-2.5 h-[48px] rounded-xl font-semibold shadow-sm bg-[#00a884] hover:bg-[#008f6f] border-none text-white flex items-center gap-1.5"
                    >
                      {sendMutation.isPending || isUploading ? (
                        <>
                          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-r-transparent" />
                          <span className="hidden sm:inline">{isUploading ? 'Uploading...' : 'Sending...'}</span>
                        </>
                      ) : (
                        <>
                          <span>Send</span>
                          <span>➤</span>
                        </>
                      )}
                    </Button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void startVoiceRecording();
                      }}
                      className="h-[48px] w-[48px] rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-sm transition-transform hover:scale-105 shrink-0"
                      title="Record Voice Note"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 14a3 3 0 003-3V7a3 3 0 10-6 0v4a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 0014 0h-2zm-5 8a1 1 0 001-1h2a3 3 0 01-6 0h2a1 1 0 001 1z" />
                      </svg>
                    </button>
                  )}
                </form>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-gray-400 space-y-3">
              <div className="h-16 w-16 rounded-3xl bg-white text-gray-500 flex items-center justify-center text-3xl shadow-sm border border-gray-200">
                💬
              </div>
              <h3 className="font-bold text-gray-700 text-base">Select a Vendor to View &amp; Chat</h3>
              <p className="text-xs max-w-sm text-gray-500">
                Choose any shop from the list on the left to share photos, videos, laptop files, voice notes, or text messages.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.name}
          className="fixed inset-0 z-[100] bg-black/85 flex flex-col items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <button
            type="button"
            aria-label="Close image preview"
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 w-full h-full cursor-default focus:outline-none"
          />
          <div className="relative z-10 w-full max-w-3xl flex items-center justify-between text-white mb-3">
            <span className="text-xs font-medium truncate">{lightboxImage.name}</span>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold"
            >
              Close ✕
            </button>
          </div>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.name}
            className="relative z-10 max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
