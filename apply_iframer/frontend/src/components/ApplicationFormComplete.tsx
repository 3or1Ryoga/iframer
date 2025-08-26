'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { ApplicationFormData, Job } from '@/types';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useIframeResize } from '@/hooks/useIframeResize';
import FileUploadAdvanced from './FileUploadAdvanced';
import { 
  AriaManager, 
  FormA11y
} from '@/utils/a11y';

interface ApplicationFormCompleteProps {
  job: Job;
  onSubmit?: (data: ApplicationFormData) => Promise<void>;
  onCancel?: () => void;
  isSubmitting?: boolean;
  submitError?: string;
}

interface DraftData extends Partial<ApplicationFormData> {
  lastSaved?: number;
  files?: File[];
}

export default function ApplicationFormComplete({
  job,
  onSubmit,
  onCancel,
  isSubmitting = false,
  submitError,
}: ApplicationFormCompleteProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [, setUploadProgress] = useState(0);
  const [isDraftSaved, setIsDraftSaved] = useState(false);
  const [lastAutoSave, setLastAutoSave] = useState<Date | null>(null);
  const [showSavedConfirmation, setShowSavedConfirmation] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const autosaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const draftKey = `application-draft-${job.id}`;

  // Initialize iframe resize
  const { updateHeight, sendMessage } = useIframeResize({
    enabled: typeof window !== 'undefined' && window.parent !== window,
  });

  // Auto-save draft functionality
  const saveDraft = useCallback((data: Partial<ApplicationFormData>) => {
    const draftData: DraftData = {
      ...data,
      lastSaved: Date.now(),
      files: selectedFiles,
    };
    
    try {
      localStorage.setItem(draftKey, JSON.stringify(draftData));
      setIsDraftSaved(true);
      setLastAutoSave(new Date());
      setShowSavedConfirmation(true);
      
      // Hide confirmation after 2 seconds
      setTimeout(() => setShowSavedConfirmation(false), 2000);
      
      AriaManager.announce('Draft saved automatically', 'polite');
    } catch (error) {
      console.error('Failed to save draft:', error);
    }
  }, [draftKey, selectedFiles]);

  // Load draft on component mount
  const loadDraft = useCallback((): DraftData | null => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const draftData: DraftData = JSON.parse(saved);
        return draftData;
      }
    } catch (error) {
      console.error('Failed to load draft:', error);
    }
    return null;
  }, [draftKey]);

  // Clear draft
  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
      setIsDraftSaved(false);
      setLastAutoSave(null);
    } catch (error) {
      console.error('Failed to clear draft:', error);
    }
  }, [draftKey]);

  // Form validation hook
  const {
    form,
    handleSubmit,
    isValid,
    isSubmitting: formSubmitting,
    getFieldError,
    hasError,
    validateFiles,
    watchedValues,
  } = useFormValidation({
    onSubmit: async (data) => {
      try {
        // Simulate upload progress
        setUploadProgress(25);
        
        // Add file data
        const formData: ApplicationFormData = {
          ...data,
          jobId: job.id,
          resume: selectedFiles.length > 0 ? ([selectedFiles[0]] as unknown as FileList) : undefined,
        };

        setUploadProgress(75);
        
        if (onSubmit) {
          await onSubmit(formData);
        }

        setUploadProgress(100);
        
        // Clear draft after successful submission
        clearDraft();
        
        // Send success message to parent frame
        sendMessage('success', 'Application submitted successfully!', { jobId: job.id });
        
        // Announce success to screen readers
        AriaManager.announce('Application submitted successfully!', 'assertive');
        
      } catch (error) {
        sendMessage('error', error instanceof Error ? error.message : 'Application failed');
        AriaManager.announce('Application submission failed. Please try again.', 'assertive');
        throw error;
      } finally {
        setUploadProgress(0);
      }
    },
  });

  const { register, formState: { errors }, setValue, reset } = form;

  // Auto-save when form values change
  useEffect(() => {
    if (autosaveTimeoutRef.current) {
      clearTimeout(autosaveTimeoutRef.current);
    }

    // Don't auto-save if form is being submitted or if no meaningful data
    if (formSubmitting || isSubmitting) return;
    
    const hasData = Object.values(watchedValues).some(value => 
      value && typeof value === 'string' && value.trim() !== ''
    );
    
    if (!hasData) return;

    // Auto-save after 3 seconds of inactivity
    autosaveTimeoutRef.current = setTimeout(() => {
      saveDraft(watchedValues);
    }, 3000);

    return () => {
      if (autosaveTimeoutRef.current) {
        clearTimeout(autosaveTimeoutRef.current);
      }
    };
  }, [watchedValues, formSubmitting, isSubmitting, saveDraft]);

  // Load draft on component mount
  useEffect(() => {
    const draft = loadDraft();
    if (draft && draft.lastSaved) {
      const lastSavedDate = new Date(draft.lastSaved);
      const timeDiff = Date.now() - draft.lastSaved;
      
      // Only restore if saved within last 24 hours
      if (timeDiff < 24 * 60 * 60 * 1000) {
        // Restore form values
        Object.entries(draft).forEach(([key, value]) => {
          if (key !== 'lastSaved' && key !== 'files' && value) {
            setValue(key as keyof ApplicationFormData, value);
          }
        });
        
        // Restore files
        if (draft.files && draft.files.length > 0) {
          setSelectedFiles(draft.files);
        }
        
        setLastAutoSave(lastSavedDate);
        setIsDraftSaved(true);
        
        AriaManager.announce('Previous draft restored', 'polite');
      }
    }
  }, [loadDraft, setValue]);

  // Update iframe height when form content changes
  useEffect(() => {
    const timer = setTimeout(updateHeight, 100);
    return () => clearTimeout(timer);
  }, [errors, isSubmitting, showSavedConfirmation, updateHeight]);

  // Setup form accessibility
  useEffect(() => {
    if (!formRef.current) return;

    const form = formRef.current;
    
    // Setup form role and labels
    form.setAttribute('novalidate', ''); // Use custom validation
    form.setAttribute('role', 'form');
    form.setAttribute('aria-label', `Job application for ${job.title} at ${job.company}`);
    
    // Setup all form fields with proper ARIA attributes
    const setupFormField = (fieldName: string, _label: string, required = false) => {
      const field = form.querySelector(`[name="${fieldName}"]`) as HTMLInputElement;
      const labelElement = form.querySelector(`label[for="${fieldName}"]`) as HTMLLabelElement;
      const errorElement = form.querySelector(`#${fieldName}-error`) as HTMLElement;
      const descriptionElement = form.querySelector(`#${fieldName}-description`) as HTMLElement;
      
      if (field && labelElement) {
        FormA11y.setupField(field, labelElement, {
          description: descriptionElement || undefined,
          required,
          invalid: hasError(fieldName as keyof ApplicationFormData),
          errorMessage: errorElement || undefined,
        });
      }
    };

    setupFormField('name', 'Full Name', true);
    setupFormField('email', 'Email Address', true);
    setupFormField('phone', 'Phone Number', true);
    setupFormField('coverLetter', 'Cover Letter');
    setupFormField('portfolio', 'Portfolio URL');
    setupFormField('linkedIn', 'LinkedIn Profile');
    setupFormField('github', 'GitHub Profile');
    setupFormField('expectedSalary', 'Expected Salary');
    setupFormField('availableStartDate', 'Available Start Date');

    // Focus management
    const firstInput = form.querySelector('input[name="name"]') as HTMLInputElement;
    if (firstInput && !document.activeElement || document.activeElement === document.body) {
      setTimeout(() => firstInput.focus(), 100);
    }

  }, [hasError, job.title, job.company]);

  // Handle file selection
  const handleFilesChange = useCallback((files: File[]) => {
    setSelectedFiles(files);
    validateFiles({ resume: files.length > 0 ? ([files[0]] as unknown as FileList) : undefined });
  }, [validateFiles]);

  // Handle form reset
  const handleReset = useCallback(() => {
    reset();
    setSelectedFiles([]);
    clearDraft();
    AriaManager.announce('Form has been reset', 'polite');
  }, [reset, clearDraft]);

  // Confirmation before leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDraftSaved && Object.values(watchedValues).some(v => v)) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDraftSaved, watchedValues]);

  const isFormSubmitting = isSubmitting || formSubmitting;

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-lg">
      {/* Header with auto-save indicator */}
      <div className="border-b p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Apply for Position
            </h1>
            <div className="mt-2">
              <h2 className="text-lg font-semibold text-primary-600">{job.title}</h2>
              <p className="text-gray-600">{job.company} • {job.location}</p>
            </div>
          </div>
          
          {/* Auto-save indicator */}
          <div className="flex flex-col items-end space-y-2">
            {showSavedConfirmation && (
              <div 
                className="flex items-center text-sm text-green-600 animate-fade-in"
                role="status"
                aria-live="polite"
              >
                <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Draft saved
              </div>
            )}
            
            {lastAutoSave && !showSavedConfirmation && (
              <div className="text-xs text-gray-500">
                Last saved: {lastAutoSave.toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress indicator for screen readers */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Form completion progress: {
          Object.values(watchedValues).filter(v => v && typeof v === 'string' && v.trim() !== '').length
        } of 9 fields completed
      </div>

      {/* Error Banner */}
      {submitError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 m-6" role="alert">
          <div className="flex">
            <svg className="w-5 h-5 text-red-400 mt-0.5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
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
      <form 
        ref={formRef}
        onSubmit={handleSubmit} 
        className="p-6 space-y-8"
        autoComplete="on"
      >
        {/* Personal Information */}
        <fieldset className="space-y-6">
          <legend className="text-lg font-semibold text-gray-900 mb-4">
            Personal Information
          </legend>
          
          {/* Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Full Name <span className="text-red-500" aria-label="required">*</span>
            </label>
            <input
              type="text"
              id="name"
              autoComplete="name"
              {...register('name')}
              disabled={isFormSubmitting}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                hasError('name') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
              }`}
              placeholder="Enter your full name"
              aria-describedby={hasError('name') ? 'name-error' : 'name-description'}
            />
            <div id="name-description" className="sr-only">
              Enter your full legal name as it appears on official documents
            </div>
            {hasError('name') && (
              <p id="name-error" className="text-red-600 text-sm mt-1" role="alert">
                <span className="sr-only">Error: </span>
                {getFieldError('name')}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email Address <span className="text-red-500" aria-label="required">*</span>
            </label>
            <input
              type="email"
              id="email"
              autoComplete="email"
              {...register('email')}
              disabled={isFormSubmitting}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                hasError('email') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
              }`}
              placeholder="your.email@example.com"
              aria-describedby={hasError('email') ? 'email-error' : 'email-description'}
            />
            <div id="email-description" className="sr-only">
              We&apos;ll use this email to contact you about your application
            </div>
            {hasError('email') && (
              <p id="email-error" className="text-red-600 text-sm mt-1" role="alert">
                <span className="sr-only">Error: </span>
                {getFieldError('email')}
              </p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number <span className="text-red-500" aria-label="required">*</span>
            </label>
            <input
              type="tel"
              id="phone"
              autoComplete="tel"
              {...register('phone')}
              disabled={isFormSubmitting}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                hasError('phone') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
              }`}
              placeholder="+1 (555) 123-4567"
              aria-describedby={hasError('phone') ? 'phone-error' : 'phone-description'}
            />
            <div id="phone-description" className="sr-only">
              Include country code for international numbers
            </div>
            {hasError('phone') && (
              <p id="phone-error" className="text-red-600 text-sm mt-1" role="alert">
                <span className="sr-only">Error: </span>
                {getFieldError('phone')}
              </p>
            )}
          </div>
        </fieldset>

        {/* Documents */}
        <fieldset className="space-y-6">
          <legend className="text-lg font-semibold text-gray-900 mb-4">
            Documents
          </legend>
          
          {/* Resume Upload */}
          <FileUploadAdvanced
            label="Resume/CV"
            description="Upload your resume in PDF, DOC, or DOCX format. Maximum 5MB. Files will be automatically compressed if needed."
            accept=".pdf,.doc,.docx"
            required
            maxFiles={1}
            onFilesChange={handleFilesChange}
            error={getFieldError('resume')}
            disabled={isFormSubmitting}
            allowPreview={true}
            autoCompress={true}
          />
        </fieldset>

        {/* Cover Letter */}
        <div>
          <label htmlFor="coverLetter" className="block text-sm font-medium text-gray-700 mb-1">
            Cover Letter
          </label>
          <textarea
            id="coverLetter"
            {...register('coverLetter')}
            disabled={isFormSubmitting}
            rows={6}
            maxLength={2000}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 resize-none ${
              hasError('coverLetter') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
            }`}
            placeholder="Tell us why you're interested in this position and what makes you a great fit..."
            aria-describedby={hasError('coverLetter') ? 'coverLetter-error' : 'coverLetter-description'}
          />
          <div id="coverLetter-description" className="text-xs text-gray-500 mt-1">
            {watchedValues.coverLetter ? 2000 - watchedValues.coverLetter.length : 2000} characters remaining
          </div>
          {hasError('coverLetter') && (
            <p id="coverLetter-error" className="text-red-600 text-sm mt-1" role="alert">
              <span className="sr-only">Error: </span>
              {getFieldError('coverLetter')}
            </p>
          )}
        </div>

        {/* Additional Information */}
        <fieldset className="space-y-6">
          <legend className="text-lg font-semibold text-gray-900 mb-4">
            Additional Information
          </legend>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Portfolio */}
            <div>
              <label htmlFor="portfolio" className="block text-sm font-medium text-gray-700 mb-1">
                Portfolio URL
              </label>
              <input
                type="url"
                id="portfolio"
                autoComplete="url"
                {...register('portfolio')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                  hasError('portfolio') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
                }`}
                placeholder="https://myportfolio.com"
                aria-describedby={hasError('portfolio') ? 'portfolio-error' : undefined}
              />
              {hasError('portfolio') && (
                <p id="portfolio-error" className="text-red-600 text-sm mt-1" role="alert">
                  <span className="sr-only">Error: </span>
                  {getFieldError('portfolio')}
                </p>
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
                autoComplete="url"
                {...register('linkedIn')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                  hasError('linkedIn') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
                }`}
                placeholder="https://linkedin.com/in/yourprofile"
                aria-describedby={hasError('linkedIn') ? 'linkedIn-error' : undefined}
              />
              {hasError('linkedIn') && (
                <p id="linkedIn-error" className="text-red-600 text-sm mt-1" role="alert">
                  <span className="sr-only">Error: </span>
                  {getFieldError('linkedIn')}
                </p>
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
                autoComplete="url"
                {...register('github')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                  hasError('github') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
                }`}
                placeholder="https://github.com/yourusername"
                aria-describedby={hasError('github') ? 'github-error' : undefined}
              />
              {hasError('github') && (
                <p id="github-error" className="text-red-600 text-sm mt-1" role="alert">
                  <span className="sr-only">Error: </span>
                  {getFieldError('github')}
                </p>
              )}
            </div>

            {/* Expected Salary */}
            <div>
              <label htmlFor="expectedSalary" className="block text-sm font-medium text-gray-700 mb-1">
                Expected Salary (Annual USD)
              </label>
              <input
                type="number"
                id="expectedSalary"
                min="0"
                max="10000000"
                step="1000"
                {...register('expectedSalary')}
                disabled={isFormSubmitting}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                  hasError('expectedSalary') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
                }`}
                placeholder="75000"
                aria-describedby={hasError('expectedSalary') ? 'expectedSalary-error' : 'expectedSalary-description'}
              />
              <div id="expectedSalary-description" className="text-xs text-gray-500 mt-1">
                Enter your expected annual salary in US dollars
              </div>
              {hasError('expectedSalary') && (
                <p id="expectedSalary-error" className="text-red-600 text-sm mt-1" role="alert">
                  <span className="sr-only">Error: </span>
                  {getFieldError('expectedSalary')}
                </p>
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
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50 disabled:bg-gray-100 ${
                hasError('availableStartDate') ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300'
              }`}
              aria-describedby={hasError('availableStartDate') ? 'availableStartDate-error' : 'availableStartDate-description'}
            />
            <div id="availableStartDate-description" className="text-xs text-gray-500 mt-1">
              When would you be able to start working if offered the position?
            </div>
            {hasError('availableStartDate') && (
              <p id="availableStartDate-error" className="text-red-600 text-sm mt-1" role="alert">
                <span className="sr-only">Error: </span>
                {getFieldError('availableStartDate')}
              </p>
            )}
          </div>
        </fieldset>

        {/* Form Actions */}
        <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t">
          <button
            ref={submitButtonRef}
            type="submit"
            disabled={!isValid || isFormSubmitting || selectedFiles.length === 0}
            className="flex-1 px-6 py-3 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-describedby="submit-description"
          >
            {isFormSubmitting ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="sr-only">Please wait, </span>
                Submitting Application...
              </span>
            ) : (
              'Submit Application'
            )}
          </button>
          
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              disabled={isFormSubmitting}
              className="px-4 py-3 bg-gray-200 text-gray-700 font-medium rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
            >
              Reset Form
            </button>
            
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                disabled={isFormSubmitting}
                className="px-4 py-3 bg-white text-gray-700 font-medium border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
        
        <div id="submit-description" className="sr-only">
          Submitting this form will send your application to {job.company} for the {job.title} position
        </div>
      </form>
    </div>
  );
}