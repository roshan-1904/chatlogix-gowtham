/**
 * ProductImageUploader component
 * Modern drag-and-drop & multi-file picker for uploading photos directly from laptop/computer.
 * Supports unlimited photo selection, instant local previews, cover image selection,
 * and seamless background upload.
 */

import { useState, useRef, type ChangeEvent, type DragEvent } from 'react';
import toast from 'react-hot-toast';
import { ProductMediaImage } from './ProductMediaImage';
import type { ProductMedia } from '../../types/product';

export interface StagedImage {
  id: string;
  file?: File;
  previewUrl: string;
  name: string;
  isExistingMedia?: boolean;
  mediaId?: string;
}

interface ProductImageUploaderProps {
  existingMedia?: ProductMedia[];
  initialImageUrl?: string;
  onImagesChange: (staged: StagedImage[], coverUrl: string) => void;
  onDeleteExistingMedia?: (mediaId: string) => Promise<void>;
  disabled?: boolean;
}

export function ProductImageUploader({
  existingMedia = [],
  initialImageUrl,
  onImagesChange,
  onDeleteExistingMedia,
  disabled = false,
}: ProductImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [manualUrl, setManualUrl] = useState('');

  // Combine existing media and any initialImageUrl into initial state
  const [images, setImages] = useState<StagedImage[]>(() => {
    const list: StagedImage[] = [];

    // Add existing media
    if (existingMedia && existingMedia.length > 0) {
      existingMedia
        .filter((m) => m.kind === 'image' && m.isActive !== false)
        .forEach((m) => {
          list.push({
            id: m.id,
            previewUrl: m.previewUrl,
            name: m.label || 'Product Photo',
            isExistingMedia: true,
            mediaId: m.id,
          });
        });
    }

    // Add initialImageUrl if not already present
    if (initialImageUrl && !list.some((img) => img.previewUrl === initialImageUrl)) {
      list.push({
        id: 'legacy-url',
        previewUrl: initialImageUrl,
        name: 'Cover Photo (Link)',
        isExistingMedia: false,
      });
    }

    return list;
  });

  const syncParent = (updatedImages: StagedImage[]) => {
    setImages(updatedImages);
    const coverUrl = updatedImages[0]?.previewUrl || '';
    onImagesChange(updatedImages, coverUrl);
  };

  // Process selected File objects from laptop
  const processFiles = (fileList: FileList | File[]) => {
    const selected = Array.from(fileList).filter((f) => f.type.startsWith('image/'));

    if (selected.length === 0) {
      toast.error('Please select valid image files (JPG, PNG, WebP)');
      return;
    }

    const newStaged: StagedImage[] = selected.map((file) => ({
      id: `staged-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      name: file.name,
      isExistingMedia: false,
    }));

    const combined = [...images, ...newStaged];
    syncParent(combined);
    toast.success(`Added ${newStaged.length} photo${newStaged.length > 1 ? 's' : ''} from laptop!`);
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      // Reset input so the same files can be re-selected if desired
      e.target.value = '';
    }
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  // Remove photo
  const handleRemove = async (img: StagedImage, index: number) => {
    if (img.isExistingMedia && img.mediaId && onDeleteExistingMedia) {
      try {
        await onDeleteExistingMedia(img.mediaId);
      } catch (err) {
        toast.error('Failed to delete media from server');
        return;
      }
    }

    // Revoke object URL if created locally
    if (img.file && img.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(img.previewUrl);
    }

    const updated = images.filter((_, i) => i !== index);
    syncParent(updated);
  };

  // Set an image as primary cover (move to index 0)
  const handleSetCover = (index: number) => {
    if (index === 0) return;
    const item = images[index];
    const rest = images.filter((_, i) => i !== index);
    const updated = [item, ...rest];
    syncParent(updated);
    toast.success(`"${item.name}" set as Main Cover Photo!`);
  };

  // Add manual URL
  const handleAddUrl = () => {
    if (!manualUrl.trim()) return;
    const trimmed = manualUrl.trim();
    const newImage: StagedImage = {
      id: `url-${Date.now()}`,
      previewUrl: trimmed,
      name: 'Web Image',
      isExistingMedia: false,
    };
    syncParent([...images, newImage]);
    setManualUrl('');
    setShowUrlInput(false);
    toast.success('Image link added!');
  };

  return (
    <div className="space-y-4">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileInputChange}
        className="hidden"
        disabled={disabled}
      />

      {/* Upload Dropzone */}
      <button
        type="button"
        disabled={disabled}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={`w-full relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 select-none ${
          isDragging
            ? 'border-emerald-500 bg-emerald-50/70 scale-[1.01]'
            : 'border-slate-300 hover:border-emerald-400 bg-slate-50/50 hover:bg-slate-50'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-3xl shadow-sm text-emerald-600">
            📸
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-gray-800">
              <span className="text-emerald-600 underline">Click to upload</span> or drag and drop photos from your laptop
            </p>
            <p className="text-xs text-gray-500">
              Select multiple photos (JPG, PNG, WebP) • Unlimited photos supported
            </p>
          </div>
          <div className="pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-gray-200 text-gray-700 shadow-xs">
              💻 Browse Laptop Files
            </span>
          </div>
        </div>
      </button>

      {/* Uploaded Photos Grid */}
      {images.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-700 uppercase tracking-wide">
              Attached Photos ({images.length})
            </span>
            <span className="text-xs text-gray-500">
              First image is the Main Cover photo
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {images.map((img, index) => (
              <div
                key={img.id}
                className={`group relative rounded-xl border overflow-hidden aspect-square bg-gray-100 shadow-sm transition-all duration-200 ${
                  index === 0
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                {/* Photo Preview */}
                <ProductMediaImage src={img.previewUrl} alt={img.name} />

                {/* Primary Cover Badge */}
                {index === 0 && (
                  <span className="absolute top-1.5 left-1.5 z-10 bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded shadow">
                    🌟 Main Cover
                  </span>
                )}

                {/* Number Badge */}
                {index > 0 && (
                  <span className="absolute top-1.5 left-1.5 z-10 bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded backdrop-blur-xs">
                    #{index + 1}
                  </span>
                )}

                {/* Hover Action Overlay */}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-2">
                  {index !== 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetCover(index);
                      }}
                      className="px-2 py-1 rounded bg-white text-gray-900 text-[11px] font-bold hover:bg-emerald-50 hover:text-emerald-700 shadow-xs transition-colors w-full"
                    >
                      Make Cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleRemove(img, index);
                    }}
                    className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-bold hover:bg-red-700 shadow-xs transition-colors w-full"
                  >
                    Delete 🗑️
                  </button>
                </div>
              </div>
            ))}

            {/* Quick "+ Add More" Button in Grid */}
            <button
              type="button"
              onClick={() => !disabled && fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 hover:border-emerald-400 bg-gray-50 hover:bg-white text-gray-500 hover:text-emerald-600 aspect-square transition-all shadow-xs"
            >
              <span className="text-2xl font-light">+</span>
              <span className="text-[11px] font-bold mt-1">Add More</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Web Link Option */}
      <div className="pt-1">
        {!showUrlInput ? (
          <button
            type="button"
            onClick={() => setShowUrlInput(true)}
            className="text-xs text-gray-500 hover:text-gray-700 underline flex items-center gap-1"
          >
            🔗 Or add photo from a web URL
          </button>
        ) : (
          <div className="flex items-center gap-2 bg-gray-50 p-2.5 rounded-xl border border-gray-200">
            <input
              type="url"
              placeholder="https://example.com/photo.jpg"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              className="flex-1 px-3 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setShowUrlInput(false);
                setManualUrl('');
              }}
              className="px-2 py-1.5 text-xs text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
