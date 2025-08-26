import * as yup from 'yup';

// File validation constants
export const ALLOWED_FILE_TYPES = {
  resume: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  image: ['image/jpeg', 'image/jpg', 'image/png'],
};

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in bytes
export const MIN_FILE_SIZE = 1024; // 1KB

// Email validation regex
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Phone validation regex (supports international formats)
export const PHONE_REGEX = /^[\+]?[1-9][\d]{0,15}$/;

// URL validation regex
export const URL_REGEX = /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/;

// LinkedIn profile regex
export const LINKEDIN_REGEX = /^https?:\/\/(www\.)?linkedin\.com\/(in|pub|profile)\/[a-zA-Z0-9-]+\/?$/;

// GitHub profile regex
export const GITHUB_REGEX = /^https?:\/\/(www\.)?github\.com\/[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

// Validation schema for application form
export const applicationValidationSchema = yup.object().shape({
  name: yup
    .string()
    .required('Full name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters')
    .matches(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, hyphens, and apostrophes'),

  email: yup
    .string()
    .required('Email address is required')
    .matches(EMAIL_REGEX, 'Please enter a valid email address')
    .max(254, 'Email address is too long'),

  phone: yup
    .string()
    .required('Phone number is required')
    .matches(PHONE_REGEX, 'Please enter a valid phone number'),

  coverLetter: yup
    .string()
    .max(2000, 'Cover letter must be less than 2000 characters')
    .optional(),

    portfolio: yup.string()
    .transform(v => (v === '' ? undefined : v))
    .optional()
    .test('is-url', 'Please enter a valid portfolio URL', v => !v || URL_REGEX.test(v)),
  
  linkedIn: yup.string()
    .transform(v => (v === '' ? undefined : v))
    .optional()
    .test('is-linkedin', 'Please enter a valid LinkedIn profile URL', v => !v || LINKEDIN_REGEX.test(v)),
  
  github: yup.string()
    .transform(v => (v === '' ? undefined : v))
    .optional()
    .test('is-github', 'Please enter a valid GitHub profile URL', v => !v || GITHUB_REGEX.test(v)),

  //whenを用いると Yup がスキーマ内の依存関係をトポロジカルソートする際、各フィールドが「自分自身」に依存しているため循環依存と判定されました。
  // portfolio: yup
  //   .string()
  //   .when('portfolio', {
  //     is: (value: string) => value && value.length > 0,
  //     then: (schema) => schema.matches(URL_REGEX, 'Please enter a valid portfolio URL'),
  //     otherwise: (schema) => schema.optional(),
  //   })
  //   .optional(),

  // linkedIn: yup
  //   .string()
  //   .when('linkedIn', {
  //     is: (value: string) => value && value.length > 0,
  //     then: (schema) => schema.matches(LINKEDIN_REGEX, 'Please enter a valid LinkedIn profile URL'),
  //     otherwise: (schema) => schema.optional(),
  //   })
  //   .optional(),

  // github: yup
  //   .string()
  //   .when('github', {
  //     is: (value: string) => value && value.length > 0,
  //     then: (schema) => schema.matches(GITHUB_REGEX, 'Please enter a valid GitHub profile URL'),
  //     otherwise: (schema) => schema.optional(),
  //   })
  //   .optional(),

  expectedSalary: yup
    .number()
    .positive('Expected salary must be a positive number')
    .max(10000000, 'Expected salary seems too high')
    .optional(),

  availableStartDate: yup
    .date()
    .min(new Date(), 'Start date cannot be in the past')
    .optional(),
});

// File validation functions
export const validateFileType = (file: File, allowedTypes: string[]): boolean => {
  return allowedTypes.includes(file.type);
};

export const validateFileSize = (file: File, maxSize = MAX_FILE_SIZE, minSize = MIN_FILE_SIZE): boolean => {
  return file.size >= minSize && file.size <= maxSize;
};

export const validateResumeFile = (file: File): { isValid: boolean; error?: string } => {
  if (!file) {
    return { isValid: false, error: 'Resume file is required' };
  }

  if (!validateFileType(file, ALLOWED_FILE_TYPES.resume)) {
    return { 
      isValid: false, 
      error: 'Resume must be a PDF, DOC, or DOCX file' 
    };
  }

  if (!validateFileSize(file)) {
    return { 
      isValid: false, 
      error: `File size must be between ${formatFileSize(MIN_FILE_SIZE)} and ${formatFileSize(MAX_FILE_SIZE)}` 
    };
  }

  return { isValid: true };
};

export const validateImageFile = (file: File): { isValid: boolean; error?: string } => {
  if (!file) {
    return { isValid: true }; // Image files are optional
  }

  if (!validateFileType(file, ALLOWED_FILE_TYPES.image)) {
    return { 
      isValid: false, 
      error: 'Image must be a JPEG or PNG file' 
    };
  }

  if (!validateFileSize(file)) {
    return { 
      isValid: false, 
      error: `File size must be between ${formatFileSize(MIN_FILE_SIZE)} and ${formatFileSize(MAX_FILE_SIZE)}` 
    };
  }

  return { isValid: true };
};

// Utility functions
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const getFileExtension = (filename: string): string => {
  return filename.slice((filename.lastIndexOf('.') - 1 >>> 0) + 2);
};

export const sanitizeFilename = (filename: string): string => {
  // Remove special characters and spaces, keep only alphanumeric, dots, hyphens, and underscores
  return filename.replace(/[^a-zA-Z0-9.-_]/g, '_').substring(0, 100);
};

// Form field validation helpers
export const validateRequired = (value: unknown, fieldName: string): string | null => {
  if (!value || (typeof value === 'string' && value.trim() === '')) {
    return `${fieldName} is required`;
  }
  return null;
};

export const validateEmail = (email: string): string | null => {
  if (!email) return 'Email is required';
  if (!EMAIL_REGEX.test(email)) return 'Please enter a valid email address';
  return null;
};

export const validatePhone = (phone: string): string | null => {
  if (!phone) return 'Phone number is required';
  if (!PHONE_REGEX.test(phone)) return 'Please enter a valid phone number';
  return null;
};

export const validateURL = (url: string, fieldName = 'URL'): string | null => {
  if (!url) return null; // Optional field
  if (!URL_REGEX.test(url)) return `Please enter a valid ${fieldName}`;
  return null;
};