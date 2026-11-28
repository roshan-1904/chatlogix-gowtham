import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@chatlogix/ui';
import toast from 'react-hot-toast';
import {
  getVendorAdminMessages,
  sendVendorAdminMessage,
  uploadVendorChatMedia,
  type ChatMessageType,
  type VendorAdminChatMessage,
  type VendorChatResponse,
} from '../../api/vendorAdminChat';
import { ChatMediaContent, formatAudioTime, formatBytes } from './ChatMediaContent';

interface VendorAdminChatPanelProps {
  isActive?: boolean;
  heightClass?: string;
}

const ISSUE_SUGGESTIONS = [
  '💰 Payment & Settlement Issue',
  '📦 Product Approval or Catalog',
  '🤖 AI Bot Response Problem',
  '⚙️ Storefront Settings Help',
];

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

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
        title="Seen by Admin"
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

interface StagedFile {
  file: File;
  previewUrl: string | null;
  kind: ChatMessageType;
}

export function VendorAdminChatPanel({
  isActive = true,
  heightClass = 'h-[540px]',
}: VendorAdminChatPanelProps) {
  const queryClient = useQueryClient();
  const [inputText, setInputText] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [stagedFile, setStagedFile] = useState<StagedFile | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);

  // Voice recording state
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

  const { data, isLoading } = useQuery({
    queryKey: ['vendor-admin-chat-messages'],
    queryFn: getVendorAdminMessages,
    enabled: isActive,
    refetchInterval: isActive ? 2500 : false,
  });

  const messages = data?.messages || [];

  useEffect(() => {
    if (isActive && data) {
      void queryClient.invalidateQueries({ queryKey: ['vendor-admin-chat-unread'] });
    }
  }, [isActive, data, queryClient]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isActive && messages.length > 0) {
      scrollToBottom();
    }
  }, [isActive, messages.length]);

  // Close attachment popover when clicking outside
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

  // Cleanup staged preview URL & active mic recording on unmount
  useEffect(() => {
    return () => {
      if (stagedFile?.previewUrl) URL.revokeObjectURL(stagedFile.previewUrl);
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stagedFile]);

  const appendMessageToCache = (newMsg: VendorAdminChatMessage) => {
    queryClient.setQueryData<VendorChatResponse | null | undefined>(
      ['vendor-admin-chat-messages'],
      (old) => {
        if (!old) return old;
        return {
          ...old,
          messages: [...old.messages, newMsg],
        };
      }
    );
    void queryClient.invalidateQueries({ queryKey: ['vendor-admin-chat-messages'] });
    void queryClient.invalidateQueries({ queryKey: ['vendor-admin-chat-unread'] });
    setTimeout(scrollToBottom, 50);
  };

  const sendMutation = useMutation({
    mutationFn: sendVendorAdminMessage,
    onSuccess: (newMsg) => {
      setInputText('');
      appendMessageToCache(newMsg);
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : 'Failed to send message. Please try again.');
    },
  });

  const stageSelectedFile = (file: File, forcedKind?: ChatMessageType) => {
    if (file.size > MAX_FILE_BYTES) {
      toast.error('File is too large. Maximum allowed size is 25 MB.');
      return;
    }

    if (stagedFile?.previewUrl) {
      URL.revokeObjectURL(stagedFile.previewUrl);
    }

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
    if (sendMutation.isPending || isUploading) return;

    const caption = inputText.trim();

    if (stagedFile) {
      try {
        setIsUploading(true);
        const uploaded = await uploadVendorChatMedia(
          stagedFile.file,
          stagedFile.file.name,
          stagedFile.file.type || 'application/octet-stream',
          stagedFile.kind
        );
        await sendMutation.mutateAsync({
          message: caption,
          messageType: uploaded.messageType,
          mediaUrl: uploaded.mediaUrl,
          mediaMimeType: uploaded.mediaMimeType,
          mediaFileName: uploaded.mediaFileName,
          mediaSizeBytes: uploaded.mediaSizeBytes,
        });
        clearStagedFile();
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to upload file.');
      } finally {
        setIsUploading(false);
      }
      return;
    }

    if (!caption) return;
    sendMutation.mutate(caption);
  };

  // Voice Note Recording Handlers
  const startVoiceRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported in this browser.');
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
      toast.error('Microphone permission denied or unavailable.');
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
    if (!rec || rec.state === 'inactive') return;

    const elapsedSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
    const recMime = rec.mimeType || 'audio/webm';

    rec.onstop = () => {
      void (async () => {
        stopTracksAndTimer();
        setIsRecording(false);
        setRecordSeconds(0);

        const blob = new Blob(chunksRef.current, { type: recMime });
        chunksRef.current = [];

        if (blob.size < 100) {
          toast.error('Voice recording was too short.');
          return;
        }

        try {
          setIsUploading(true);
          const ext = recMime.includes('mp4') ? 'm4a' : recMime.includes('ogg') ? 'ogg' : 'webm';
          const uploaded = await uploadVendorChatMedia(
            blob,
            `voice-note-${Date.now()}.${ext}`,
            recMime,
            'audio'
          );
          await sendMutation.mutateAsync({
            message: '',
            messageType: 'audio',
            mediaUrl: uploaded.mediaUrl,
            mediaMimeType: uploaded.mediaMimeType,
            mediaFileName: uploaded.mediaFileName,
            mediaSizeBytes: uploaded.mediaSizeBytes,
            mediaDurationSec: elapsedSec,
          });
        } catch (err: unknown) {
          toast.error(err instanceof Error ? err.message : 'Failed to send voice note.');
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
    const file = e.dataTransfer.files?.[0];
    if (file) stageSelectedFile(file);
  };

  const handleSelectChip = (chip: string) => {
    setInputText((prev) => (prev ? `${prev} - ${chip}` : `${chip}: `));
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const canSend = Boolean(inputText.trim() || stagedFile);

  return (
    <div
      className={`relative flex flex-col ${heightClass} bg-[#efeae2] overflow-hidden`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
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

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-40 bg-emerald-600/20 backdrop-blur-[2px] border-2 border-dashed border-emerald-600 flex items-center justify-center pointer-events-none">
          <div className="bg-white rounded-2xl px-6 py-4 shadow-xl text-center">
            <span className="text-3xl block mb-1">📎</span>
            <p className="text-sm font-bold text-gray-900">Drop Photo, Video, or File Here</p>
            <p className="text-xs text-gray-500">Share directly with Admin Support</p>
          </div>
        </div>
      )}

      {/* Support Header Bar */}
      <div className="px-4 py-3 bg-gradient-to-r from-white via-[#f7fbf9] to-[#eef8f3] border-b border-slate-200/80 flex items-center justify-between shadow-2xs shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center font-bold text-lg shadow-sm">
              🛡️
            </div>
            <span className="clx-halo-ping absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#68EEB1]" />
            <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#019D57] ring-2 ring-white" />
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#0A2540] flex items-center gap-1.5">
              <span>ChatLogix Support Team</span>
              <span className="text-[10px] font-semibold bg-[#68EEB1]/25 text-[#019D57] border border-[#019D57]/20 px-1.5 py-0.5 rounded">
                Admin
              </span>
            </h4>
            <p className="text-[11px] text-gray-500 flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#25D366] animate-pulse" />
              <span>Photos, Videos, Files &amp; Voice Notes supported</span>
            </p>
          </div>
        </div>

        <div className="text-right hidden sm:block">
          <span className="text-[11px] text-[#0A2540] font-semibold block">
            {data?.vendor?.businessName || 'Your Store'}
          </span>
          {data?.vendor?.id && (
            <span className="text-[10px] text-gray-400 font-mono">
              ID: {data.vendor.id.slice(0, 8)}...
            </span>
          )}
        </div>
      </div>

      {/* Quick Help Chips */}
      <div className="px-4 py-2 bg-white/95 border-b border-gray-200/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex-shrink-0">
          Quick Topic:
        </span>
        {ISSUE_SUGGESTIONS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => handleSelectChip(chip)}
            className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#68EEB1]/25 hover:text-[#019D57] hover:border-[#019D57]/30 text-gray-600 border border-gray-200 transition-colors flex-shrink-0"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 chat-canvas">
        {isLoading && messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-xs text-gray-500 bg-white/70 rounded-xl p-4">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-primary-500 border-r-transparent mr-2" />
            Loading support conversation...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-2.5">
            <div className="bg-white/95 rounded-2xl p-6 shadow-sm border border-gray-200/80 max-w-sm">
              <div className="h-14 w-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl mb-3">
                💬
              </div>
              <h5 className="font-bold text-gray-800 text-sm">Start a Conversation with Admin</h5>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Send text messages, photos, screen-recordings/videos, laptop PDF/Excel files, or voice notes directly to our Admin team!
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg: VendorAdminChatMessage) => {
            const isVendor = msg.sender === 'vendor';
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isVendor ? 'justify-end' : 'justify-start'}`}
              >
                {!isVendor && (
                  <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-[#072349] to-[#019D57] text-white flex items-center justify-center text-xs font-bold flex-shrink-0 shadow-xs">
                    🛡️
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[72%] rounded-xl px-3 py-2 shadow-sm text-xs leading-relaxed ${
                    isVendor
                      ? 'bg-[#d9fdd3] text-gray-900 border border-emerald-200/90 rounded-br-xs'
                      : 'bg-white text-gray-900 border border-gray-200/90 rounded-bl-xs'
                  }`}
                >
                  {!isVendor && (
                    <span className="text-[10px] font-bold text-blue-700 block mb-1">
                      Admin Support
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
                      isOutgoing={isVendor}
                      onImageClick={(url, name) => setLightboxImage({ url, name })}
                    />
                  )}

                  {msg.message && (
                    <p className="whitespace-pre-wrap break-words text-[13px]">{msg.message}</p>
                  )}

                  <div className="text-[10px] mt-1 flex items-center justify-end gap-1.5 text-gray-500 select-none">
                    <span>{formatTime(msg.createdAt)}</span>
                    {isVendor && <WhatsAppTick read={Boolean(msg.readByAdmin)} />}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Staged Attachment Preview Banner */}
      {stagedFile && (
        <div className="px-4 py-2.5 bg-white border-t border-gray-200 flex items-center gap-3 animate-in slide-in-from-bottom-2 duration-150 shrink-0">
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
              {formatBytes(stagedFile.file.size)} &bull; Add an optional caption below or click Send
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

      {/* WhatsApp Style Composer Bar OR Voice Note Recorder Bar */}
      {isRecording ? (
        <div className="p-3 bg-[#f0f2f5] border-t border-gray-200 flex items-center justify-between gap-3 shrink-0 animate-in fade-in duration-150">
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
            <span className="text-xs text-gray-600 truncate">Recording voice note...</span>
            <div className="ml-auto hidden sm:flex items-center gap-1 h-4">
              {[40, 80, 55, 95, 65, 90, 50].map((h, idx) => (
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
            className="h-11 px-4 rounded-full bg-[#00a884] hover:bg-[#008f6f] border-none text-white font-semibold shadow-sm flex items-center gap-1.5"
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
          className="relative p-3 bg-[#f0f2f5] border-t border-gray-200 flex items-end gap-2 shrink-0"
        >
          {/* Attachment Picker Button (+ / Paperclip) */}
          <div className="relative" ref={attachMenuRef}>
            <button
              type="button"
              onClick={() => setAttachMenuOpen((o) => !o)}
              disabled={isUploading}
              className="h-[46px] w-[42px] rounded-xl bg-white hover:bg-gray-100 border border-gray-300 text-gray-600 flex items-center justify-center shadow-2xs transition-all text-lg"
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
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isUploading}
            placeholder={
              stagedFile
                ? 'Add a caption (optional)...'
                : 'Type message or attach photo/video/file... (Enter to send)'
            }
            className="flex-1 px-3.5 py-2 text-xs bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none transition-all placeholder:text-gray-400 shadow-2xs"
          />

          {canSend || isUploading ? (
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={sendMutation.isPending || isUploading}
              className="px-4 py-2.5 h-[46px] rounded-xl font-semibold shadow-sm bg-[#00a884] hover:bg-[#008f6f] border-none text-white flex items-center gap-1.5"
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
              className="h-[46px] w-[46px] rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center shadow-sm transition-transform hover:scale-105 shrink-0"
              title="Record Voice Note"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 14a3 3 0 003-3V7a3 3 0 10-6 0v4a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 0014 0h-2zm-5 8a1 1 0 001-1h2a3 3 0 01-6 0h2a1 1 0 001 1z" />
              </svg>
            </button>
          )}
        </form>
      )}

      {/* Fullscreen Image Lightbox Preview */}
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
