'use client';

import { useState, useEffect } from 'react';
import { ApplicationFormData, Job } from '@/types';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useIframeResize } from '@/hooks/useIframeResize';
import FileUpload from './FileUpload';

interface ApplicationFormProps {
  job: Job;
  onSubmit?: (data: ApplicationFormData) => Promise<void>;
  onCancel?: () => void;
  isSubmitting?: boolean;
  submitError?: string;
}

export default function ApplicationForm({
  job,
  onSubmit,
  onCancel,
  isSubmitting = false,
  submitError,
}: ApplicationFormProps) {
  const [selectedFiles, setSelectedFiles] = useState<{
    resume?: File;
    portfolio?: File;
  }>({});

  const [uploadProgress, setUploadProgress] = useState(0);

  // Initialize iframe resize
  const { updateHeight, sendMessage } = useIframeResize({
    enabled: typeof window !== 'undefined' && window.parent !== window,
  });

  // Form validation hook
  const {
    form,
    handleSubmit,
    isValid,
    isSubmitting: formSubmitting,
    getFieldError,
    hasError,
    validateFiles,
  } = useFormValidation({
    onSubmit: async (data) => {
      try {
        // Simulate upload progress
        setUploadProgress(25);
        
        // Add file data
        const formData: ApplicationFormData = {
          ...data,
          jobId: job.id,
          resume: selectedFiles.resume ? ([selectedFiles.resume] as unknown as FileList) : undefined,
        };

        setUploadProgress(75);
        
        if (onSubmit) {
          await onSubmit(formData);
        }

        setUploadProgress(100);
        
        // Send success message to parent frame
        sendMessage('success', 'Application submitted successfully!', { jobId: job.id });
        
      } catch (error) {
        sendMessage('error', error instanceof Error ? error.message : 'Application failed');
        throw error;
      } finally {
        setUploadProgress(0);
      }
    },
  });

  const { register, formState: { errors } } = form;

  // Update iframe height when form content changes
  useEffect(() => {
    const timer = setTimeout(updateHeight, 100);
    return () => clearTimeout(timer);
  }, [errors, isSubmitting, updateHeight]);

  // Handle file selection
  const handleFileSelect = (type: 'resume' | 'portfolio') => (files: FileList | null) => {
    if (files && files.length > 0) {
      setSelectedFiles(prev => ({
        ...prev,
        [type]: files[0]
      }));
      
      // Validate files
      validateFiles({ resume: type === 'resume' ? files : undefined });
    } else {
      setSelectedFiles(prev => {
        const newFiles = { ...prev };
        delete newFiles[type];
        return newFiles;
      });
    }
  };

  const isFormSubmitting = isSubmitting || formSubmitting;

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-lg p-6 space-y-6">
      {/* Header */}
      <div className="border-b pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Apply for Position</h2>
        <div className="mt-2">
          <h3 className="text-lg font-semibold text-primary-600">{job.title}</h3>
          <p className="text-gray-600">{job.company} • {job.location}</p>
        </div>
      </div>

      {/* Error Banner */}
      {submitError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex">
            <svg className="w-5 h-5 text-red-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Submission Failed</h3>
              <p className="text-sm text-red-700 mt-1">{submitError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-900">Personal Information</h3>
          
          {/* Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="name"
              {...register('name')}
              disabled={isFormSubmitting}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                hasError('name') ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="Enter your full name"
            />
            {hasError('name') && (
              <p className="text-red-600 text-sm mt-1">{getFieldError('name')}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              id="email"
              {...register('email')}
              disabled={isFormSubmitting}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                hasError('email') ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="your.email@example.com"
            />
            {hasError('email') && (
              <p className="text-red-600 text-sm mt-1">{getFieldError('email')}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              id="phone"
              {...register('phone')}
              disabled={isFormSubmitting}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                hasError('phone') ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="+1 (555) 123-4567"
            />
            {hasError('phone') && (
              <p className="text-red-600 text-sm mt-1">{getFieldError('phone')}</p>
            )}
          </div>
        </div>

        {/* Documents */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-900">Documents</h3>
          
          {/* Resume Upload */}
          <FileUpload
            label="Resume/CV"
            description="Upload your resume in PDF, DOC, or DOCX format (max 5MB)"
            accept=".pdf,.doc,.docx"
            required
            onFileSelect={handleFileSelect('resume')}
            currentFile={selectedFiles.resume}
            error={getFieldError('resume')}
            disabled={isFormSubmitting}
            showProgress={uploadProgress > 0}
            uploadProgress={uploadProgress}
          />
        </div>

        {/* Cover Letter */}
        <div>
          <label htmlFor="coverLetter" className="block text-sm font-medium text-gray-700 mb-1">
            Cover Letter
          </label>
          <textarea
            id="coverLetter"
            {...register('coverLetter')}
            disabled={isFormSubmitting}
            rows={4}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 resize-none ${
              hasError('coverLetter') ? 'border-red-300' : 'border-gray-300'
            }`}
            placeholder="Tell us why you're interested in this position..."
          />
          {hasError('coverLetter') && (
            <p className="text-red-600 text-sm mt-1">{getFieldError('coverLetter')}</p>
          )}
        </div>

        {/* Additional Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-900">Additional Information</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Portfolio */}
            <div>
              <label htmlFor="portfolio" className="block text-sm font-medium text-gray-700 mb-1">
                Portfolio URL
              </label>
              <input
                type="url"
                id="portfolio"
                {...register('portfolio')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                  hasError('portfolio') ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="https://myportfolio.com"
              />
              {hasError('portfolio') && (
                <p className="text-red-600 text-sm mt-1">{getFieldError('portfolio')}</p>
              )}
            </div>

            {/* LinkedIn */}
            <div>
              <label htmlFor="linkedIn" className="block text-sm font-medium text-gray-700 mb-1">
                LinkedIn Profile
              </label>
              <input
                type="url"
                id="linkedIn"
                {...register('linkedIn')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                  hasError('linkedIn') ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="https://linkedin.com/in/yourprofile"
              />
              {hasError('linkedIn') && (
                <p className="text-red-600 text-sm mt-1">{getFieldError('linkedIn')}</p>
              )}
            </div>

            {/* GitHub */}
            <div>
              <label htmlFor="github" className="block text-sm font-medium text-gray-700 mb-1">
                GitHub Profile
              </label>
              <input
                type="url"
                id="github"
                {...register('github')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                  hasError('github') ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="https://github.com/yourusername"
              />
              {hasError('github') && (
                <p className="text-red-600 text-sm mt-1">{getFieldError('github')}</p>
              )}
            </div>

            {/* Expected Salary */}
            <div>
              <label htmlFor="expectedSalary" className="block text-sm font-medium text-gray-700 mb-1">
                Expected Salary (Annual)
              </label>
              <input
                type="number"
                id="expectedSalary"
                {...register('expectedSalary')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                  hasError('expectedSalary') ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="75000"
              />
              {hasError('expectedSalary') && (
                <p className="text-red-600 text-sm mt-1">{getFieldError('expectedSalary')}</p>
              )}
            </div>
          </div>

          {/* Available Start Date */}
          <div>
            <label htmlFor="availableStartDate" className="block text-sm font-medium text-gray-700 mb-1">
              Available Start Date
            </label>
            <input
              type="date"
              id="availableStartDate"
              {...register('availableStartDate')}
              disabled={isFormSubmitting}
              min={new Date().toISOString().split('T')[0]}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 ${
                hasError('availableStartDate') ? 'border-red-300' : 'border-gray-300'
              }`}
            />
            {hasError('availableStartDate') && (
              <p className="text-red-600 text-sm mt-1">{getFieldError('availableStartDate')}</p>
            )}
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t">
          <button
            type="submit"
            disabled={!isValid || isFormSubmitting || !selectedFiles.resume}
            className="flex-1 px-6 py-3 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isFormSubmitting ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Submitting...
              </span>
            ) : (
              'Submit Application'
            )}
          </button>
          
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isFormSubmitting}
              className="flex-1 px-6 py-3 bg-white text-gray-700 font-medium border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}