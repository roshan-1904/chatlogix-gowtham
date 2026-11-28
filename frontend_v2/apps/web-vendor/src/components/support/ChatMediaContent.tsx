import { useEffect, useMemo, useRef, useState } from 'react';
import {
  downloadChatAttachment,
  fetchAuthorizedChatBlobUrl,
  type ChatMessageType,
} from '../../api/vendorAdminChat';

interface ChatMediaContentProps {
  messageType: ChatMessageType;
  mediaUrl: string | null;
  mediaMimeType: string | null;
  mediaFileName: string | null;
  mediaSizeBytes: number | null;
  mediaDurationSec: number | null;
  isOutgoing: boolean;
  onImageClick?: (blobUrl: string, fileName: string) => void;
}

export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function hashBars(seed: string, count: number): number[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    bars.push(28 + (hash % 72));
  }
  return bars;
}

function getFileExtensionBadge(fileName?: string | null): { label: string; colorClass: string } {
  const ext = (fileName?.split('.').pop() || 'FILE').toUpperCase().slice(0, 5);
  if (ext === 'PDF') return { label: 'PDF', colorClass: 'bg-rose-600 text-white' };
  if (['XLS', 'XLSX', 'CSV'].includes(ext)) return { label: ext, colorClass: 'bg-emerald-600 text-white' };
  if (['DOC', 'DOCX', 'TXT'].includes(ext)) return { label: ext, colorClass: 'bg-blue-600 text-white' };
  if (['ZIP', 'RAR', '7Z'].includes(ext)) return { label: ext, colorClass: 'bg-amber-600 text-white' };
  if (['PPT', 'PPTX'].includes(ext)) return { label: ext, colorClass: 'bg-orange-600 text-white' };
  return { label: ext, colorClass: 'bg-slate-600 text-white' };
}

function VoiceNotePlayer({
  src,
  durationSec,
  isOutgoing,
}: {
  src: string;
  durationSec?: number | null;
  isOutgoing: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [total, setTotal] = useState<number>(durationSec ?? 0);
  const bars = useMemo(() => hashBars(src, 26), [src]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrent(0);
    setTotal(durationSec ?? 0);
  }, [src, durationSec]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotal(audio.duration);
      }
    };
    const onEnd = () => {
      setIsPlaying(false);
      setCurrent(0);
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnd);
    };
  }, [src]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      void audio.play();
      setIsPlaying(true);
    }
  };

  const onSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Number(e.target.value);
    audio.currentTime = next;
    setCurrent(next);
  };

  const progressMax = total > 0 ? total : 0;
  const progress = progressMax > 0 ? current / progressMax : 0;
  const remaining = Math.max(progressMax - current, 0);

  return (
    <div className="flex items-center gap-2.5 min-w-[225px] sm:min-w-[250px] py-1">
      <audio ref={audioRef} src={src} preload="metadata">
        <track kind="captions" />
      </audio>
      <span
        aria-hidden
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#00a884] text-white shadow-xs"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 14a3 3 0 003-3V7a3 3 0 10-6 0v4a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 0014 0h-2zm-5 8a1 1 0 001-1h2a3 3 0 01-6 0h2a1 1 0 001 1z" />
        </svg>
      </span>
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-gray-800 hover:bg-black/[0.06] transition-colors"
      >
        {isPlaying ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M7 5v14l12-7z" />
          </svg>
        )}
      </button>
      <div className="relative flex-1 min-w-0">
        <div className="pointer-events-none flex h-7 items-end gap-[2px]" aria-hidden>
          {bars.map((height, i) => {
            const filled = i / bars.length <= progress;
            return (
              <span
                key={i}
                className={`w-[2.5px] rounded-full transition-colors ${
                  filled ? 'bg-[#00a884]' : isOutgoing ? 'bg-[#8696a0]/50' : 'bg-[#8696a0]/45'
                }`}
                style={{ height: `${height}%` }}
              />
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={progressMax || 1}
          step={0.1}
          value={current}
          onChange={onSeek}
          aria-label="Seek voice note"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
      <span className="w-9 text-right text-[11px] font-mono tabular-nums text-gray-500">
        {formatAudioTime(isPlaying ? remaining : total)}
      </span>
    </div>
  );
}

export function ChatMediaContent({
  messageType,
  mediaUrl,
  mediaFileName,
  mediaSizeBytes,
  mediaDurationSec,
  isOutgoing,
  onImageClick,
}: ChatMediaContentProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const needsBlobPreview =
    Boolean(mediaUrl) && (messageType === 'image' || messageType === 'video' || messageType === 'audio');

  useEffect(() => {
    if (!mediaUrl || !needsBlobPreview) return;
    let active = true;
    setLoadError(false);

    fetchAuthorizedChatBlobUrl(mediaUrl)
      .then((url) => {
        if (active) setBlobUrl(url);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });

    return () => {
      active = false;
    };
  }, [mediaUrl, needsBlobPreview]);

  if (!mediaUrl) return null;

  const handleDownload = async () => {
    try {
      setDownloading(true);
      await downloadChatAttachment(mediaUrl, mediaFileName || 'attachment');
    } finally {
      setDownloading(false);
    }
  };

  if (messageType === 'image') {
    return (
      <div className="mb-1.5 overflow-hidden rounded-lg bg-black/5">
        {blobUrl ? (
          <button
            type="button"
            onClick={() => onImageClick?.(blobUrl, mediaFileName || 'photo')}
            className="block overflow-hidden rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00a884]"
          >
            <img
              src={blobUrl}
              alt={mediaFileName || 'Shared photo'}
              className="max-h-64 w-full max-w-[290px] object-cover rounded-lg cursor-zoom-in hover:opacity-95 transition-opacity"
            />
          </button>
        ) : loadError ? (
          <div className="p-4 text-[11px] text-rose-600 bg-rose-50 rounded-lg">
            Could not load image
          </div>
        ) : (
          <div className="h-40 w-56 animate-pulse bg-gray-200/80 rounded-lg flex items-center justify-center text-[11px] text-gray-500">
            Loading photo...
          </div>
        )}
      </div>
    );
  }

  if (messageType === 'video') {
    return (
      <div className="mb-1.5 overflow-hidden rounded-lg bg-black/90">
        {blobUrl ? (
          <video
            src={blobUrl}
            controls
            playsInline
            className="max-h-64 w-full max-w-[300px] rounded-lg"
          >
            <track kind="captions" />
          </video>
        ) : loadError ? (
          <div className="p-4 text-[11px] text-rose-600 bg-rose-50 rounded-lg">
            Could not load video
          </div>
        ) : (
          <div className="h-40 w-60 animate-pulse bg-slate-800 rounded-lg flex items-center justify-center text-[11px] text-gray-300">
            Loading video...
          </div>
        )}
      </div>
    );
  }

  if (messageType === 'audio') {
    return blobUrl ? (
      <VoiceNotePlayer src={blobUrl} durationSec={mediaDurationSec} isOutgoing={isOutgoing} />
    ) : loadError ? (
      <div className="p-2 text-[11px] text-rose-600">Could not load voice note</div>
    ) : (
      <div className="py-2 px-3 text-[11px] text-gray-500 flex items-center gap-2">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#00a884] border-r-transparent" />
        <span>Loading voice note...</span>
      </div>
    );
  }

  // Document / Laptop File card
  const badge = getFileExtensionBadge(mediaFileName);
  return (
    <div
      className={`mb-1.5 flex items-center gap-3 p-2.5 rounded-xl border ${
        isOutgoing
          ? 'bg-emerald-950/[0.04] border-emerald-900/10'
          : 'bg-slate-50 border-gray-200'
      }`}
    >
      <div
        className={`h-10 w-10 rounded-lg flex items-center justify-center text-[10px] font-black tracking-tight flex-shrink-0 shadow-2xs ${badge.colorClass}`}
      >
        {badge.label}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-gray-900 truncate max-w-[170px] sm:max-w-[200px]">
          {mediaFileName || 'Document'}
        </p>
        <p className="text-[10px] text-gray-500 mt-0.5">
          {formatBytes(mediaSizeBytes) || 'File attachment'}
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          void handleDownload();
        }}
        disabled={downloading}
        title="Download file"
        className="h-8 w-8 rounded-full border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 flex items-center justify-center flex-shrink-0 shadow-2xs transition-colors"
      >
        {downloading ? (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-gray-600 border-r-transparent" />
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
