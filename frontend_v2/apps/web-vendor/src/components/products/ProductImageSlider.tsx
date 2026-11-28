/**
 * ProductImageSlider component
 * Smooth animated multi-image carousel for product cards with Left/Right navigation,
 * active dot indicators, counter badge, and responsive touch/click controls.
 */

import { useState, type MouseEvent } from 'react';
import { ProductMediaImage } from './ProductMediaImage';

interface ProductImageSliderProps {
  images: string[];
  alt: string;
  className?: string;
}

export function ProductImageSlider({
  images,
  alt,
  className = 'relative aspect-square w-full overflow-hidden bg-gray-100 rounded-t-lg group',
}: ProductImageSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  // If no images provided, render empty placeholder
  if (!images || images.length === 0) {
    return (
      <div className={className}>
        <div className="flex h-full w-full items-center justify-center text-4xl text-gray-400 select-none">
          📦
        </div>
      </div>
    );
  }

  // If only 1 image, render without controls
  if (images.length === 1) {
    return (
      <div className={className}>
        <ProductMediaImage src={images[0]} alt={alt} />
      </div>
    );
  }

  const handlePrev = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNext = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setCurrentIndex((prev) => (prev + 1) % images.length);
  };

  const handleDotClick = (e: MouseEvent<HTMLButtonElement>, index: number) => {
    e.stopPropagation();
    e.preventDefault();
    setCurrentIndex(index);
  };

  return (
    <div className={className}>
      {/* Sliding Image Track */}
      <div
        className="flex h-full w-full transition-transform duration-300 ease-out will-change-transform"
        style={{ transform: `translateX(-${currentIndex * 100}%)` }}
      >
        {images.map((src, index) => (
          <div key={src || index} className="h-full w-full shrink-0 grow-0 basis-full relative">
            <ProductMediaImage src={src} alt={`${alt} - image ${index + 1}`} />
          </div>
        ))}
      </div>

      {/* Top-Right Image Counter Badge */}
      <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none">
        <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-md border border-white/20 shadow-md">
          <span>📷</span> {currentIndex + 1} / {images.length}
        </span>
      </div>

      {/* Left Navigation Button (<) */}
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous image"
        className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md border border-white/30 shadow-lg opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-200 hover:scale-110 hover:bg-black/80 active:scale-95 focus:outline-none"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 drop-shadow-sm"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={3}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      {/* Right Navigation Button (>) */}
      <button
        type="button"
        onClick={handleNext}
        aria-label="Next image"
        className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md border border-white/30 shadow-lg opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-200 hover:scale-110 hover:bg-black/80 active:scale-95 focus:outline-none"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 drop-shadow-sm"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={3}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Dot Indicators at Bottom */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/10 shadow-sm pointer-events-auto">
        {images.map((_, index) => (
          <button
            key={index}
            type="button"
            onClick={(e) => handleDotClick(e, index)}
            aria-label={`Jump to image ${index + 1}`}
            className={`transition-all duration-300 rounded-full focus:outline-none ${
              currentIndex === index
                ? 'h-1.5 w-4 bg-white shadow-md'
                : 'h-1.5 w-1.5 bg-white/50 hover:bg-white/80'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
