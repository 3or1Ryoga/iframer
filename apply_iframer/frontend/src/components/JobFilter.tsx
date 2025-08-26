'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Job } from '@/types';

interface FilterState {
  search: string;
  location: string[];
  employmentTypes: string[];
  experienceLevels: string[];
  skills: string[];
  salaryRange: {
    min?: number;
    max?: number;
  };
  remote: boolean | null;
}

interface JobFilterProps {
  jobs: Job[];
  onFilterChange: (filters: FilterState, filteredJobs: Job[]) => void;
  className?: string;
  isMobile?: boolean;
}

const defaultFilters: FilterState = {
  search: '',
  location: [],
  employmentTypes: [],
  experienceLevels: [],
  skills: [],
  salaryRange: {},
  remote: null,
};

const EMPLOYMENT_TYPE_LABELS = {
  'full-time': 'Full Time',
  'part-time': 'Part Time',
  'contract': 'Contract',
  'internship': 'Internship',
};

const EXPERIENCE_LEVEL_LABELS = {
  'entry': 'Entry Level',
  'mid': 'Mid Level',
  'senior': 'Senior Level',
  'executive': 'Executive',
};

export default function JobFilter({ 
  jobs, 
  onFilterChange, 
  className = '',
  isMobile = false 
}: JobFilterProps) {
  const [filters, setFilters] = useState<FilterState>(() => {
    // Load filters from localStorage if available
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('jobFilters');
      return saved ? { ...defaultFilters, ...JSON.parse(saved) } : defaultFilters;
    }
    return defaultFilters;
  });

  const [isExpanded, setIsExpanded] = useState(!isMobile);
  const [searchDebounce, setSearchDebounce] = useState<NodeJS.Timeout | null>(null);

  // Extract unique values from jobs for filter options
  const filterOptions = useMemo(() => {
    const locations = new Set<string>();
    const skills = new Set<string>();
    let maxSalary = 0;

    jobs.forEach(job => {
      if (job.location) locations.add(job.location);
      job.skills.forEach(skill => skills.add(skill));
      if (job.salary?.max) maxSalary = Math.max(maxSalary, job.salary.max);
    });

    return {
      locations: Array.from(locations).sort(),
      skills: Array.from(skills).sort(),
      maxSalary,
    };
  }, [jobs]);

  // Filter jobs based on current filters
  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      // Search filter (debounced)
      if (filters.search.trim()) {
        const searchLower = filters.search.toLowerCase();
        const searchableText = [
          job.title,
          job.company,
          job.description,
          ...job.skills,
          job.location,
        ].join(' ').toLowerCase();
        
        if (!searchableText.includes(searchLower)) {
          return false;
        }
      }

      // Location filter
      if (filters.location.length > 0 && !filters.location.includes(job.location)) {
        return false;
      }

      // Employment type filter
      if (filters.employmentTypes.length > 0 && !filters.employmentTypes.includes(job.employmentType)) {
        return false;
      }

      // Experience level filter
      if (filters.experienceLevels.length > 0 && !filters.experienceLevels.includes(job.experience)) {
        return false;
      }

      // Skills filter
      if (filters.skills.length > 0) {
        const hasRequiredSkills = filters.skills.some(skill => 
          job.skills.some(jobSkill => 
            jobSkill.toLowerCase().includes(skill.toLowerCase())
          )
        );
        if (!hasRequiredSkills) return false;
      }

      // Salary range filter
      if (filters.salaryRange.min !== undefined || filters.salaryRange.max !== undefined) {
        const jobSalary = job.salary?.max || job.salary?.min || 0;
        if (filters.salaryRange.min !== undefined && jobSalary < filters.salaryRange.min) {
          return false;
        }
        if (filters.salaryRange.max !== undefined && jobSalary > filters.salaryRange.max) {
          return false;
        }
      }

      // Remote filter
      if (filters.remote !== null && job.remote !== filters.remote) {
        return false;
      }

      // Only show active jobs
      return job.isActive;
    });
  }, [jobs, filters]);

  // Handle filter changes
  const updateFilters = useCallback((newFilters: Partial<FilterState>) => {
    setFilters(prev => {
      const updated = { ...prev, ...newFilters };
      
      // Save to localStorage
      if (typeof window !== 'undefined') {
        localStorage.setItem('jobFilters', JSON.stringify(updated));
      }
      
      return updated;
    });
  }, []);

  // Debounced search
  const handleSearchChange = useCallback((value: string) => {
    if (searchDebounce) {
      clearTimeout(searchDebounce);
    }

    const timeout = setTimeout(() => {
      updateFilters({ search: value });
    }, 300);

    setSearchDebounce(timeout);
  }, [searchDebounce, updateFilters]);

  // Multi-select handlers
  const toggleArrayFilter = useCallback((
    key: keyof Pick<FilterState, 'location' | 'employmentTypes' | 'experienceLevels' | 'skills'>,
    value: string
  ) => {
    updateFilters({
      [key]: filters[key].includes(value)
        ? filters[key].filter(item => item !== value)
        : [...filters[key], value]
    });
  }, [filters, updateFilters]);

  // Clear all filters
  const clearFilters = useCallback(() => {
    setFilters(defaultFilters);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('jobFilters');
    }
  }, []);

  // Notify parent of filter changes
  useEffect(() => {
    onFilterChange(filters, filteredJobs);
  }, [filters, filteredJobs, onFilterChange]);

  const hasActiveFilters = useMemo(() => {
    return (
      filters.search.trim() !== '' ||
      filters.location.length > 0 ||
      filters.employmentTypes.length > 0 ||
      filters.experienceLevels.length > 0 ||
      filters.skills.length > 0 ||
      filters.salaryRange.min !== undefined ||
      filters.salaryRange.max !== undefined ||
      filters.remote !== null
    );
  }, [filters]);

  return (
    <div className={`bg-white rounded-lg shadow-md border ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center space-x-2">
          <svg className="w-5 h-5 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z" clipRule="evenodd" />
          </svg>
          <h3 className="font-semibold text-gray-900">
            Filters
          </h3>
          {hasActiveFilters && (
            <span className="px-2 py-1 text-xs bg-primary-100 text-primary-700 rounded-full">
              {filteredJobs.length} of {jobs.length}
            </span>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              Clear all
            </button>
          )}
          {isMobile && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1 text-gray-500 hover:text-gray-700"
            >
              <svg 
                className={`w-5 h-5 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
                fill="currentColor" 
                viewBox="0 0 20 20"
              >
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Filter Content */}
      {isExpanded && (
        <div className="p-4 space-y-6">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Jobs
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Search by title, company, skills..."
                defaultValue={filters.search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
              <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
              </svg>
            </div>
          </div>

          {/* Employment Types */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Employment Type
            </label>
            <div className="space-y-2">
              {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([value, label]) => (
                <label key={value} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={filters.employmentTypes.includes(value)}
                    onChange={() => toggleArrayFilter('employmentTypes', value)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Experience Level */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Experience Level
            </label>
            <div className="space-y-2">
              {Object.entries(EXPERIENCE_LEVEL_LABELS).map(([value, label]) => (
                <label key={value} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={filters.experienceLevels.includes(value)}
                    onChange={() => toggleArrayFilter('experienceLevels', value)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Location */}
          {filterOptions.locations.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Location
              </label>
              <div className="max-h-32 overflow-y-auto space-y-2">
                {filterOptions.locations.map(location => (
                  <label key={location} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={filters.location.includes(location)}
                      onChange={() => toggleArrayFilter('location', location)}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">{location}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Popular Skills */}
          {filterOptions.skills.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Skills
              </label>
              <div className="flex flex-wrap gap-2">
                {filterOptions.skills.slice(0, 20).map(skill => (
                  <button
                    key={skill}
                    onClick={() => toggleArrayFilter('skills', skill)}
                    className={`px-3 py-1 text-sm rounded-full border transition-colors ${
                      filters.skills.includes(skill)
                        ? 'bg-primary-100 text-primary-700 border-primary-300'
                        : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Remote Work */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Work Arrangement
            </label>
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="remote"
                  checked={filters.remote === null}
                  onChange={() => updateFilters({ remote: null })}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">All</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="remote"
                  checked={filters.remote === true}
                  onChange={() => updateFilters({ remote: true })}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">Remote Only</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="remote"
                  checked={filters.remote === false}
                  onChange={() => updateFilters({ remote: false })}
                  className="text-primary-600 focus:ring-primary-500"
                />
                <span className="ml-2 text-sm text-gray-700">On-site Only</span>
              </label>
            </div>
          </div>

          {/* Salary Range */}
          {filterOptions.maxSalary > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Salary Range (Annual)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={filters.salaryRange.min || ''}
                  onChange={(e) => updateFilters({
                    salaryRange: {
                      ...filters.salaryRange,
                      min: e.target.value ? parseInt(e.target.value) : undefined
                    }
                  })}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={filters.salaryRange.max || ''}
                  onChange={(e) => updateFilters({
                    salaryRange: {
                      ...filters.salaryRange,
                      max: e.target.value ? parseInt(e.target.value) : undefined
                    }
                  })}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}