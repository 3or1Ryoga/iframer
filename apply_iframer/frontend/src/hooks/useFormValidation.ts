'use client';

import { useState, useCallback, useEffect } from 'react';
import { useForm, UseFormReturn } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { ApplicationFormData } from '@/types';
import { 
  applicationValidationSchema, 
  validateResumeFile
} from '@/utils/validation';

interface UseFormValidationOptions {
  onSubmit?: (data: ApplicationFormData) => Promise<void> | void;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
}

interface ValidationState {
  isValid: boolean;
  errors: Record<string, string>;
  touchedFields: Record<string, boolean>;
  isSubmitting: boolean;
  isValidating: boolean;
  submitCount: number;
}

export const useFormValidation = (options: UseFormValidationOptions = {}) => {
  const {
    onSubmit,
    validateOnChange = true,
    validateOnBlur = true
  } = options;

  const [validationState, setValidationState] = useState<ValidationState>({
    isValid: false,
    errors: {},
    touchedFields: {},
    isSubmitting: false,
    isValidating: false,
    submitCount: 0,
  });

  const [fileErrors, setFileErrors] = useState<{
    resume?: string;
    portfolio?: string;
  }>({});

  // React Hook Form setup
  const form: UseFormReturn<ApplicationFormData> = useForm<ApplicationFormData>({
    resolver: yupResolver(applicationValidationSchema as yup.ObjectSchema<ApplicationFormData>),
    mode: validateOnChange ? 'onChange' : validateOnBlur ? 'onBlur' : 'onSubmit',
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      coverLetter: '',
      portfolio: '',
      linkedIn: '',
      github: '',
      jobId: '',
    },
  });

  const { formState, watch, trigger, handleSubmit, setError, clearErrors } = form;

  // Watch all form values for real-time validation
  const watchedValues = watch();

  // Update validation state when form state changes
  // useEffect(() => {
  //   setValidationState(prev => ({
  //     ...prev,
  //     isValid: formState.isValid && Object.keys(fileErrors).length === 0,
  //     errors: formState.errors as Record<string, string>,
  //     touchedFields: formState.touchedFields as Record<string, boolean>,
  //     isSubmitting: formState.isSubmitting,
  //   }));
  // }, [formState, fileErrors]);
  useEffect(() => {
    const next = {
      isValid: formState.isValid && Object.keys(fileErrors).length === 0,
      errors: formState.errors as Record<string, string>,
      touchedFields: formState.touchedFields as Record<string, boolean>,
      isSubmitting: formState.isSubmitting,
    };
  
    setValidationState(prev => {
      const same =
        prev.isValid === next.isValid &&
        prev.isSubmitting === next.isSubmitting &&
        shallowEqual(prev.errors, next.errors) &&
        shallowEqual(prev.touchedFields, next.touchedFields);
  
      return same ? prev : { ...prev, ...next };
    });
  }, [
    formState.isValid,
    formState.errors,
    formState.touchedFields,
    formState.isSubmitting,
    fileErrors,
  ]);
  
  function shallowEqual(a: Record<string, unknown>, b: Record<string, unknown>) {
    if (a === b) return true;
    const ak = Object.keys(a);
    const bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    for (const k of ak) {
      if (a[k] !== b[k]) return false;
    }
    return true;
  }

  // File validation function
  const validateFiles = useCallback(async (files: { resume?: FileList }) => {
    const newFileErrors: typeof fileErrors = {};

    // Validate resume file
    if (files.resume && files.resume.length > 0) {
      const resumeFile = files.resume[0];
      const resumeValidation = validateResumeFile(resumeFile);
      if (!resumeValidation.isValid) {
        newFileErrors.resume = resumeValidation.error;
      }
    }

    setFileErrors(newFileErrors);
    return Object.keys(newFileErrors).length === 0;
  }, []);

  // Field-level validation
  const validateField = useCallback(async (fieldName: keyof ApplicationFormData, _value: unknown) => {
    setValidationState(prev => ({ ...prev, isValidating: true }));
    
    try {
      const isValid = await trigger(fieldName);
      
      if (!isValid && formState.errors[fieldName]) {
        setValidationState(prev => ({
          ...prev,
          errors: {
            ...prev.errors,
            [fieldName]: (formState.errors[fieldName] as { message?: string })?.message || 'Invalid value'
          }
        }));
      } else {
        setValidationState(prev => {
          const newErrors = { ...prev.errors };
          delete newErrors[fieldName];
          return { ...prev, errors: newErrors };
        });
      }
    } catch (error) {
      console.error('Field validation error:', error);
    } finally {
      setValidationState(prev => ({ ...prev, isValidating: false }));
    }
  }, [trigger, formState.errors]);

  // Form submission handler
  const onFormSubmit = useCallback(async (data: ApplicationFormData) => {
    setValidationState(prev => ({ 
      ...prev, 
      isSubmitting: true,
      submitCount: prev.submitCount + 1 
    }));

    try {
      // Validate files before submission
      const filesValid = await validateFiles({ resume: data.resume });
      if (!filesValid) {
        throw new Error('File validation failed');
      }

      // Clear any existing errors
      clearErrors();

      // Call the onSubmit callback if provided
      if (onSubmit) {
        await onSubmit(data);
      }

    } catch (error) {
      console.error('Form submission error:', error);
      
      // Set form-level error
      setError('root', {
        type: 'submit',
        message: error instanceof Error ? error.message : 'Submission failed. Please try again.'
      });
    } finally {
      setValidationState(prev => ({ ...prev, isSubmitting: false }));
    }
  }, [onSubmit, validateFiles, setError, clearErrors]);

  // Utility functions
  const getFieldError = useCallback((fieldName: keyof ApplicationFormData): string | undefined => {
    return validationState.errors[fieldName] || fileErrors[fieldName as keyof typeof fileErrors];
  }, [validationState.errors, fileErrors]);

  const hasError = useCallback((fieldName: keyof ApplicationFormData): boolean => {
    return !!getFieldError(fieldName);
  }, [getFieldError]);

  const isFieldTouched = useCallback((fieldName: keyof ApplicationFormData): boolean => {
    return !!validationState.touchedFields[fieldName];
  }, [validationState.touchedFields]);

  const isFieldValid = useCallback((fieldName: keyof ApplicationFormData): boolean => {
    return !hasError(fieldName) && isFieldTouched(fieldName);
  }, [hasError, isFieldTouched]);

  // Reset form and validation state
  const resetForm = useCallback(() => {
    form.reset();
    setValidationState({
      isValid: false,
      errors: {},
      touchedFields: {},
      isSubmitting: false,
      isValidating: false,
      submitCount: 0,
    });
    setFileErrors({});
  }, [form]);

  // Set field value with validation
  const setFieldValue = useCallback((fieldName: keyof ApplicationFormData, value: unknown) => {
    form.setValue(fieldName, value as ApplicationFormData[keyof ApplicationFormData]);
    if (validateOnChange) {
      validateField(fieldName, value);
    }
  }, [form, validateField, validateOnChange]);

  // Mark field as touched
  const touchField = useCallback((fieldName: keyof ApplicationFormData) => {
    setValidationState(prev => ({
      ...prev,
      touchedFields: {
        ...prev.touchedFields,
        [fieldName]: true
      }
    }));
  }, []);

  return {
    // Form instance
    form,
    
    // Form submission
    handleSubmit: handleSubmit(onFormSubmit),
    onSubmit: onFormSubmit,
    
    // Validation state
    isValid: validationState.isValid,
    isSubmitting: validationState.isSubmitting,
    isValidating: validationState.isValidating,
    submitCount: validationState.submitCount,
    
    // Field validation
    validateField,
    validateFiles,
    getFieldError,
    hasError,
    isFieldTouched,
    isFieldValid,
    
    // Field manipulation
    setFieldValue,
    touchField,
    resetForm,
    
    // Errors
    errors: validationState.errors,
    fileErrors,
    
    // Watched values
    watchedValues,
  };
};