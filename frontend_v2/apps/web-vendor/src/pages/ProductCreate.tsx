/**
 * Create product page
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ProductForm } from '../components/products/ProductForm';
import {
  createProduct,
  requestProductMediaUploadUrl,
  uploadProductMediaViaApi,
  uploadProductMediaToS3,
  commitProductMedia,
} from '../lib/products';
import type { ProductFormData } from '../types/product';

export function ProductCreate() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (data: ProductFormData, pendingFiles?: File[]) => {
    setIsLoading(true);
    const toastId = toast.loading('Creating product...');
    
    try {
      const created = await createProduct({
        ...data,
        isActive: data.isActive ?? true,
      });

      // If photos were selected from laptop, upload them to the new product
      if (pendingFiles && pendingFiles.length > 0) {
        toast.loading(`Uploading ${pendingFiles.length} photo${pendingFiles.length > 1 ? 's' : ''} from laptop...`, { id: toastId });
        for (let i = 0; i < pendingFiles.length; i++) {
          const file = pendingFiles[i];
          try {
            const urlRes = await requestProductMediaUploadUrl(created.id, {
              filename: file.name,
              contentType: file.type || 'image/jpeg',
              sizeBytes: file.size,
            });
            if (urlRes.uploadViaApi && urlRes.uploadUrl) {
              await uploadProductMediaViaApi(urlRes.uploadUrl, file, urlRes.requiredHeaders);
            } else if (urlRes.presignedUrl) {
              await uploadProductMediaToS3(urlRes.presignedUrl, file, urlRes.requiredHeaders);
            }
            await commitProductMedia(created.id, {
              s3Key: urlRes.s3Key,
              sortOrder: i,
            });
          } catch (uploadErr) {
            console.warn('Failed to upload file:', file.name, uploadErr);
          }
        }
      }

      toast.success('Product created successfully with photos!', { id: toastId });
      // Small delay to show success message before navigation
      setTimeout(() => {
        void navigate('/catalog');
      }, 500);
    } catch (error) {
      console.error('Failed to create product:', error);
      const message = error instanceof Error ? error.message : 'Failed to create product. Please try again.';
      toast.error(message, { id: toastId });
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    void navigate('/catalog');
  };

  return (
    <div className="p-1 ">
      <div className="mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Create Product</h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">Add a new product to your catalog</p>
      </div>

      <ProductForm
        mode="create"
        onSubmit={handleSubmit}
        onCancel={handleCancel}
        isLoading={isLoading}
      />
    </div>
  );
}
