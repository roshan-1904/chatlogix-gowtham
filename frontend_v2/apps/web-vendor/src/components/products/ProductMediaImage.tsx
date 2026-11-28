/**
 * ProductMediaImage component
 * Safely renders product media previews (whether authenticated API routes or external/blob URLs)
 */

import { useAuthenticatedMedia } from '../conversations/bubbles/shared/useAuthenticatedMedia';

interface ProductMediaImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  onLoad?: () => void;
}

export function ProductMediaImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackIcon = '📦',
  onLoad,
}: ProductMediaImageProps) {
  const isApiPath = Boolean(src && src.startsWith('/api/'));
  const { objectUrl, isLoading, error } = useAuthenticatedMedia(isApiPath ? src : null);

  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gray-100 text-3xl text-gray-400 select-none">
        {fallbackIcon}
      </div>
    );
  }

  if (isApiPath) {
    if (isLoading) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-gray-100 animate-pulse">
          <div className="h-6 w-6 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        </div>
      );
    }

    if (error || !objectUrl) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-gray-100 text-3xl text-gray-400 select-none">
          {fallbackIcon}
        </div>
      );
    }

    return (
      <img
        src={objectUrl}
        alt={alt}
        className={className}
        onLoad={onLoad}
        loading="lazy"
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onLoad={onLoad}
      loading="lazy"
      onError={(e) => {
        // Fallback on broken external images
        e.currentTarget.style.display = 'none';
        if (e.currentTarget.parentElement) {
          e.currentTarget.parentElement.innerHTML = `<div class="flex h-full w-full items-center justify-center bg-gray-100 text-3xl text-gray-400 select-none">${fallbackIcon}</div>`;
        }
      }}
    />
  );
}
