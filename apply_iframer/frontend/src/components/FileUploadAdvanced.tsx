'use client';

import { useState, useRef, useCallback, DragEvent, ChangeEvent, useEffect } from 'react';
import imageCompression from 'browser-image-compression';
import { formatFileSize, getFileExtension, sanitizeFilename } from '@/utils/validation';

interface FileWithPreview {
  file: File;
  id: string;
  preview?: string;
  compressed?: boolean;
  originalSize: number;
  compressedSize?: number;
  uploadProgress: number;
  error?: string;
}

interface FileUploadAdvancedProps {
  onFilesChange: (files: File[]) => void;
  accept?: string;
  maxFiles?: number;
  maxSize?: number;
  autoCompress?: boolean;
  disabled?: boolean;
  error?: string;
  label: string;
  description?: string;
  required?: boolean;
  allowPreview?: boolean;
  compressionOptions?: {
    maxSizeMB: number;
    maxWidthOrHeight: number;
    useWebWorker: boolean;
  };
}

const defaultCompressionOptions = {
  maxSizeMB: 5,
  maxWidthOrHeight: 1920,
  useWebWorker: true,
};

export default function FileUploadAdvanced({
  onFilesChange,
  accept = '.pdf,.doc,.docx,.jpg,.jpeg,.png',
  maxFiles = 5,
  maxSize = 5 * 1024 * 1024, // 5MB
  autoCompress = true,
  disabled = false,
  error,
  label,
  description,
  required = false,
  allowPreview = true,
  compressionOptions = defaultCompressionOptions,
}: FileUploadAdvancedProps) {
  const [files, setFiles] = useState<FileWithPreview[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const isImage = (file: File): boolean => {
    return file.type.startsWith('image/');
  };

  const isPDF = (file: File): boolean => {
    return file.type === 'application/pdf';
  };

  // Generate unique ID for files
  const generateId = (): string => {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  };

  // Compress image if needed
  const compressImageIfNeeded = async (file: File): Promise<File> => {
    if (!isImage(file) || !autoCompress) return file;

    try {
      if (file.size <= maxSize) return file;
      
      const compressedFile = await imageCompression(file, {
        ...compressionOptions,
        onProgress: (progress) => {
          updateFileProgress(file.name, progress * 50); // 50% for compression
        },
      });

      return compressedFile;
    } catch (error) {
      console.error('Image compression failed:', error);
      return file;
    }
  };

  // Create preview for files
  const createPreview = (file: File): Promise<string | null> => {
    return new Promise((resolve) => {
      if (!allowPreview) {
        resolve(null);
        return;
      }

      if (isImage(file)) {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      } else if (isPDF(file)) {
        // For PDF, we'll show a PDF icon instead of actual preview
        resolve('pdf');
      } else {
        resolve(null);
      }
    });
  };

  // Update file progress
  const updateFileProgress = (fileName: string, progress: number) => {
    setFiles(prev => prev.map(f => 
      f.file.name === fileName 
        ? { ...f, uploadProgress: Math.min(progress, 100) }
        : f
    ));
  };

  // Process files
  const processFiles = async (fileList: File[]) => {
    if (disabled || fileList.length === 0) return;

    setIsProcessing(true);
    const processedFiles: FileWithPreview[] = [];

    try {
      for (let i = 0; i < Math.min(fileList.length, maxFiles - files.length); i++) {
        const originalFile = fileList[i];
        const fileId = generateId();
        
        // Add initial file object
        const fileWithPreview: FileWithPreview = {
          file: originalFile,
          id: fileId,
          originalSize: originalFile.size,
          uploadProgress: 0,
        };

        processedFiles.push(fileWithPreview);
        setFiles(prev => [...prev, fileWithPreview]);

        try {
          // Compress if needed
          updateFileProgress(originalFile.name, 10);
          const compressedFile = await compressImageIfNeeded(originalFile);
          const wasCompressed = compressedFile !== originalFile;
          
          updateFileProgress(originalFile.name, 60);
          
          // Create preview
          const preview = await createPreview(compressedFile);
          updateFileProgress(originalFile.name, 80);

          // Update file object
          setFiles(prev => prev.map(f => 
            f.id === fileId 
              ? {
                  ...f,
                  file: compressedFile,
                  preview: preview || undefined,
                  compressed: wasCompressed,
                  compressedSize: wasCompressed ? compressedFile.size : undefined,
                  uploadProgress: 100,
                }
              : f
          ));

        } catch (error) {
          console.error('File processing error:', error);
          setFiles(prev => prev.map(f => 
            f.id === fileId 
              ? { ...f, error: 'Failed to process file', uploadProgress: 0 }
              : f
          ));
        }
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle file selection
  const handleFileSelect = useCallback(async (newFiles: File[]) => {
    await processFiles(newFiles);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files.length, maxFiles, disabled]);

  // Update parent component when files change
  useEffect(() => {
    const validFiles = files
      .filter(f => f.uploadProgress === 100 && !f.error)
      .map(f => f.file);
    onFilesChange(validFiles);
  }, [files, onFilesChange]);

  // Drag handlers
  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragOver(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = dropZoneRef.current?.getBoundingClientRect();
    if (rect) {
      const isOutside = 
        e.clientX < rect.left || 
        e.clientX >= rect.right || 
        e.clientY < rect.top || 
        e.clientY >= rect.bottom;
      if (isOutside) {
        setIsDragOver(false);
      }
    }
  }, []);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (disabled) return;

    const droppedFiles = Array.from(e.dataTransfer.files);
    handleFileSelect(droppedFiles);
  }, [disabled, handleFileSelect]);

  // Input change handler
  const handleInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      handleFileSelect(selectedFiles);
      // Reset input value to allow selecting the same file again
      e.target.value = '';
    }
  }, [handleFileSelect]);

  // Remove file
  const removeFile = useCallback((fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
  }, []);

  // Open file dialog
  const openFileDialog = useCallback(() => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [disabled]);

  // Retry file processing
  const retryFile = useCallback(async (fileId: string) => {
    const fileToRetry = files.find(f => f.id === fileId);
    if (!fileToRetry) return;

    setFiles(prev => prev.map(f => 
      f.id === fileId 
        ? { ...f, error: undefined, uploadProgress: 0 }
        : f
    ));

    await processFiles([fileToRetry.file]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  // File icon component
  const FileIcon = ({ file, className = "w-8 h-8" }: { file: File; className?: string }) => {
    const ext = getFileExtension(file.name).toLowerCase();
    
    const iconClasses = `${className} flex-shrink-0`;
    
    switch (ext) {
      case 'pdf':
        return (
          <svg className={`${iconClasses} text-red-500`} fill="currentColor" viewBox="0 0 24 24">
            <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
          </svg>
        );
      case 'doc':
      case 'docx':
        return (
          <svg className={`${iconClasses} text-blue-500`} fill="currentColor" viewBox="0 0 24 24">
            <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
          </svg>
        );
      default:
        return (
          <svg className={`${iconClasses} text-gray-500`} fill="currentColor" viewBox="0 0 24 24">
            <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
          </svg>
        );
    }
  };

  const hasFiles = files.length > 0;
  const canAddMore = files.length < maxFiles && !disabled;

  return (
    <div className="space-y-2">
      {/* Label */}
      <label className="block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>

      {/* Description */}
      {description && (
        <p className="text-sm text-gray-500">{description}</p>
      )}

      {/* Upload Area */}
      {canAddMore && (
        <div
          ref={dropZoneRef}
          className={`
            relative border-2 border-dashed rounded-lg p-6 text-center transition-colors
            ${isDragOver 
              ? 'border-primary-400 bg-primary-50' 
              : error 
                ? 'border-red-300 bg-red-50' 
                : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
            }
            ${disabled || isProcessing ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          `}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={openFileDialog}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            multiple={maxFiles > 1}
            disabled={disabled || isProcessing}
            onChange={handleInputChange}
            className="hidden"
            aria-label="File upload input"
          />

          {isProcessing ? (
            <div className="space-y-4">
              <div className="animate-spin mx-auto h-8 w-8 text-primary-500">
                <svg fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
              <p className="text-gray-600">Processing files...</p>
            </div>
          ) : (
            <div className="space-y-4">
              <svg
                className={`mx-auto h-12 w-12 ${isDragOver ? 'text-primary-400' : 'text-gray-400'}`}
                stroke="currentColor"
                fill="none"
                viewBox="0 0 48 48"
              >
                <path
                  d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <p className="text-gray-600">
                  <span className="font-medium text-primary-600 hover:text-primary-500">
                    Click to upload
                  </span>{' '}
                  or drag and drop
                </p>
                <p className="text-sm text-gray-500">
                  {accept} up to {formatFileSize(maxSize)} ({maxFiles - files.length} remaining)
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* File List */}
      {hasFiles && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-900">
              Uploaded Files ({files.length}/{maxFiles})
            </h4>
            {files.length > 0 && (
              <button
                type="button"
                onClick={() => setFiles([])}
                disabled={disabled || isProcessing}
                className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50"
              >
                Remove all
              </button>
            )}
          </div>

          <div className="space-y-2">
            {files.map((fileObj) => (
              <div
                key={fileObj.id}
                className={`
                  flex items-center space-x-3 p-3 bg-white border rounded-lg
                  ${fileObj.error ? 'border-red-300 bg-red-50' : 'border-gray-200'}
                `}
              >
                {/* Preview/Icon */}
                <div className="flex-shrink-0">
                  {fileObj.preview && fileObj.preview !== 'pdf' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={fileObj.preview}
                      alt="File preview"
                      className="w-12 h-12 object-cover rounded"
                    />
                  ) : (
                    <FileIcon file={fileObj.file} className="w-12 h-12" />
                  )}
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {sanitizeFilename(fileObj.file.name)}
                    </p>
                    {fileObj.compressed && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                        Compressed
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2 text-xs text-gray-500">
                    <span>{formatFileSize(fileObj.originalSize)}</span>
                    {fileObj.compressed && fileObj.compressedSize && (
                      <>
                        <span>→</span>
                        <span className="text-green-600">
                          {formatFileSize(fileObj.compressedSize)}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Progress Bar */}
                  {fileObj.uploadProgress > 0 && fileObj.uploadProgress < 100 && (
                    <div className="mt-2">
                      <div className="bg-gray-200 rounded-full h-1.5">
                        <div
                          className="bg-primary-600 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${fileObj.uploadProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Error Message */}
                  {fileObj.error && (
                    <p className="text-xs text-red-600 mt-1">{fileObj.error}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center space-x-2">
                  {fileObj.error ? (
                    <button
                      type="button"
                      onClick={() => retryFile(fileObj.id)}
                      disabled={disabled || isProcessing}
                      className="text-xs bg-primary-100 text-primary-700 px-2 py-1 rounded hover:bg-primary-200 disabled:opacity-50"
                    >
                      Retry
                    </button>
                  ) : fileObj.uploadProgress === 100 ? (
                    <span className="text-green-500">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    </span>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => removeFile(fileObj.id)}
                    disabled={disabled || isProcessing}
                    className="text-red-500 hover:text-red-700 disabled:opacity-50"
                    aria-label={`Remove ${fileObj.file.name}`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <p className="text-sm text-red-600 flex items-center">
          <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}