'use client';

import { Job } from '@/types';

interface JobCardProps {
  job: Job;
  onApply?: (jobId: string) => void;
  onViewDetails?: (jobId: string) => void;
  compact?: boolean;
}

export default function JobCard({
  job,
  onApply,
  onViewDetails,
  compact = false,
}: JobCardProps) {
  const formatSalary = (salary: Job['salary']) => {
    if (!salary) return null;
    
    const { min, max, currency = 'USD', period = 'yearly' } = salary;
    const periodText = period === 'yearly' ? '/year' : period === 'monthly' ? '/month' : '/hour';
    
    if (min && max) {
      return `${currency} ${min.toLocaleString()} - ${max.toLocaleString()} ${periodText}`;
    } else if (min) {
      return `${currency} ${min.toLocaleString()}+ ${periodText}`;
    } else if (max) {
      return `Up to ${currency} ${max.toLocaleString()} ${periodText}`;
    }
    return null;
  };

  const getExperienceColor = (level: Job['experience']) => {
    switch (level) {
      case 'entry':
        return 'bg-green-100 text-green-800';
      case 'mid':
        return 'bg-blue-100 text-blue-800';
      case 'senior':
        return 'bg-purple-100 text-purple-800';
      case 'executive':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getEmploymentTypeColor = (type: Job['employmentType']) => {
    switch (type) {
      case 'full-time':
        return 'bg-blue-100 text-blue-800';
      case 'part-time':
        return 'bg-yellow-100 text-yellow-800';
      case 'contract':
        return 'bg-orange-100 text-orange-800';
      case 'internship':
        return 'bg-indigo-100 text-indigo-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300 border border-gray-200 ${
      compact ? 'p-4' : 'p-6'
    }`}>
      <div className="flex flex-col space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className={`font-semibold text-gray-900 truncate ${
              compact ? 'text-lg' : 'text-xl'
            }`}>
              {job.title}
            </h3>
            <p className={`text-gray-600 truncate ${
              compact ? 'text-sm' : 'text-base'
            }`}>
              {job.company}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className="text-sm text-gray-500 flex items-center">
                <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
                {job.location}
              </span>
              {job.remote && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  Remote
                </span>
              )}
            </div>
          </div>
          
          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getEmploymentTypeColor(job.employmentType)}`}>
              {job.employmentType.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}
            </span>
            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getExperienceColor(job.experience)}`}>
              {job.experience.charAt(0).toUpperCase() + job.experience.slice(1)} Level
            </span>
          </div>
        </div>

        {/* Salary */}
        {formatSalary(job.salary) && (
          <div className="text-lg font-semibold text-green-600">
            {formatSalary(job.salary)}
          </div>
        )}

        {/* Description */}
        {!compact && (
          <p className="text-gray-600 text-sm line-clamp-3">
            {job.description}
          </p>
        )}

        {/* Skills */}
        {job.skills && job.skills.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {job.skills.slice(0, compact ? 3 : 5).map((skill, index) => (
              <span
                key={index}
                className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800"
              >
                {skill}
              </span>
            ))}
            {job.skills.length > (compact ? 3 : 5) && (
              <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                +{job.skills.length - (compact ? 3 : 5)} more
              </span>
            )}
          </div>
        )}

        {/* Posted Date */}
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>
            Posted {new Date(job.postedDate).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            })}
          </span>
          {job.closingDate && (
            <span>
              Closes {new Date(job.closingDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            onClick={() => onApply?.(job.id)}
            className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors duration-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          >
            Apply Now
          </button>
          <button
            onClick={() => onViewDetails?.(job.id)}
            className="flex-1 px-4 py-2 bg-white text-primary-600 border border-primary-600 rounded-md hover:bg-primary-50 transition-colors duration-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
          >
            View Details
          </button>
        </div>
      </div>
    </div>
  );
}