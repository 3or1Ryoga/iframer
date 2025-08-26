export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
    period?: 'yearly' | 'monthly' | 'hourly';
  };
  description: string;
  requirements: string[];
  benefits?: string[];
  employmentType: 'full-time' | 'part-time' | 'contract' | 'internship';
  remote: boolean;
  experience: 'entry' | 'mid' | 'senior' | 'executive';
  skills: string[];
  postedDate: Date;
  closingDate?: Date;
  isActive: boolean;
}

export interface Application {
  id?: string;
  jobId: string;
  name: string;
  email: string;
  phone: string;
  resume?: File | string;
  coverLetter?: string;
  portfolio?: string;
  linkedIn?: string;
  github?: string;
  availableStartDate?: Date;
  expectedSalary?: number;
  answers?: Record<string, string>;
  submittedAt?: Date;
  status: 'draft' | 'submitted' | 'reviewing' | 'accepted' | 'rejected';
}

export interface CompanyInfo {
  name: string;
  description?: string;
  website?: string;
  logo?: string;
  industry?: string;
  size?: string;
  location?: string;
  culture?: string[];
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PostMessageData {
  type: 'resize' | 'navigate' | 'error' | 'success';
  payload?: {
    height?: number;
    url?: string;
    message?: string;
    data?: unknown;
  };
}

export interface IFrameConfig {
  allowedOrigins: string[];
  maxHeight?: number;
  autoResize?: boolean;
}

export interface FormValidationError {
  field: string;
  message: string;
}

export interface ApplicationFormData {
  jobId: string;
  name: string;
  email: string;
  phone: string;
  resume?: FileList;
  coverLetter?: string;
  portfolio?: string;
  linkedIn?: string;
  github?: string;
  availableStartDate?: Date;
  expectedSalary?: number;
  answers?: Record<string, string>;
}