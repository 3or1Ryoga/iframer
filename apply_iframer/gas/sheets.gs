/**
 * Google Sheets Operations
 * Handles all interactions with Google Sheets
 */

// Sheet names
const SHEETS = {
  JOBS: 'Jobs',
  APPLICATIONS: 'Applications',
  COMPANIES: 'Companies',
  SETTINGS: 'Settings'
};

// Get spreadsheet instance
function getSpreadsheet() {
  const sheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!sheetId) {
    throw new Error('SHEET_ID not configured');
  }
  return SpreadsheetApp.openById(sheetId);
}

// Initialize sheets if they don't exist
function initializeSheets() {
  const ss = getSpreadsheet();
  
  // Create Jobs sheet
  let jobsSheet = ss.getSheetByName(SHEETS.JOBS);
  if (!jobsSheet) {
    jobsSheet = ss.insertSheet(SHEETS.JOBS);
    const headers = [
      'id', 'title', 'company_id', 'company_name', 'location', 'category',
      'salary_min', 'salary_max', 'employment_type', 'experience_level',
      'description', 'requirements', 'benefits', 'skills',
      'posted_date', 'deadline', 'status', 'views', 'applications_count'
    ];
    jobsSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    jobsSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  
  // Create Applications sheet
  let appsSheet = ss.getSheetByName(SHEETS.APPLICATIONS);
  if (!appsSheet) {
    appsSheet = ss.insertSheet(SHEETS.APPLICATIONS);
    const headers = [
      'id', 'job_id', 'job_title', 'name', 'email', 'phone',
      'resume_url', 'cover_letter', 'portfolio_url', 'linkedin_url',
      'years_experience', 'current_company', 'current_position',
      'expected_salary', 'available_date', 'applied_date', 'status',
      'notes', 'rating'
    ];
    appsSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    appsSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  
  // Create Companies sheet
  let companiesSheet = ss.getSheetByName(SHEETS.COMPANIES);
  if (!companiesSheet) {
    companiesSheet = ss.insertSheet(SHEETS.COMPANIES);
    const headers = [
      'id', 'name', 'logo_url', 'website', 'industry', 'size',
      'founded', 'headquarters', 'description', 'culture',
      'benefits', 'tech_stack', 'rating', 'reviews_count'
    ];
    companiesSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    companiesSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  
  // Create Settings sheet
  let settingsSheet = ss.getSheetByName(SHEETS.SETTINGS);
  if (!settingsSheet) {
    settingsSheet = ss.insertSheet(SHEETS.SETTINGS);
    const headers = ['key', 'value', 'description', 'updated_at'];
    settingsSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    settingsSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    
    // Add default settings
    const defaultSettings = [
      ['allowed_origins', 'http://localhost:3000,https://yourdomain.com', 'Allowed CORS origins', new Date()],
      ['api_keys', 'test-key-123,prod-key-456', 'Valid API keys', new Date()],
      ['rate_limit', '100', 'Requests per minute', new Date()],
      ['max_file_size', '5242880', 'Max upload size in bytes (5MB)', new Date()],
      ['notification_email', 'admin@yourdomain.com', 'Admin notification email', new Date()]
    ];
    settingsSheet.getRange(2, 1, defaultSettings.length, 4).setValues(defaultSettings);
  }
  
  return true;
}

// Get jobs from sheet with filters
function getJobsFromSheet(filters = {}) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.JOBS);
    if (!sheet) return [];
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];
    
    const data = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    const headers = sheet.getRange(1, 1, 1, 19).getValues()[0];
    
    let jobs = data.map(row => {
      const job = {};
      headers.forEach((header, index) => {
        job[header] = row[index];
      });
      return job;
    });
    
    // Apply filters
    if (filters.status) {
      jobs = jobs.filter(job => job.status === filters.status);
    }
    
    if (filters.location) {
      jobs = jobs.filter(job => 
        job.location && job.location.toLowerCase().includes(filters.location.toLowerCase())
      );
    }
    
    if (filters.category) {
      jobs = jobs.filter(job => 
        job.category && job.category.toLowerCase() === filters.category.toLowerCase()
      );
    }
    
    if (filters.salaryMin) {
      jobs = jobs.filter(job => job.salary_max >= filters.salaryMin);
    }
    
    if (filters.salaryMax) {
      jobs = jobs.filter(job => job.salary_min <= filters.salaryMax);
    }
    
    // Sort by posted date (newest first)
    jobs.sort((a, b) => new Date(b.posted_date) - new Date(a.posted_date));
    
    return jobs;
  } catch (error) {
    console.error('Error getting jobs from sheet:', error);
    return [];
  }
}

// Get single job by ID
function getJobFromSheet(jobId) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.JOBS);
    if (!sheet) return null;
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return null;
    
    const data = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    const headers = sheet.getRange(1, 1, 1, 19).getValues()[0];
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][0] == jobId) {
        const job = {};
        headers.forEach((header, index) => {
          job[header] = data[i][index];
        });
        
        // Increment view count
        sheet.getRange(i + 2, 18).setValue((job.views || 0) + 1);
        
        return job;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error getting job from sheet:', error);
    return null;
  }
}

// Save application to sheet
function saveApplication(data) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.APPLICATIONS);
    if (!sheet) {
      throw new Error('Applications sheet not found');
    }
    
    const applicationId = 'APP' + Date.now();
    const job = getJobFromSheet(data.jobId);
    
    const newRow = [
      applicationId,
      data.jobId,
      job ? job.title : '',
      data.name,
      data.email,
      data.phone,
      data.resumeUrl || '',
      data.coverLetter || '',
      data.portfolioUrl || '',
      data.linkedinUrl || '',
      data.yearsExperience || '',
      data.currentCompany || '',
      data.currentPosition || '',
      data.expectedSalary || '',
      data.availableDate || '',
      new Date(),
      'pending',
      '',
      0
    ];
    
    sheet.appendRow(newRow);
    
    // Update job applications count
    if (job) {
      updateJobApplicationCount(data.jobId);
    }
    
    return {
      id: applicationId,
      jobId: data.jobId,
      appliedDate: new Date()
    };
  } catch (error) {
    console.error('Error saving application:', error);
    throw error;
  }
}

// Check for duplicate application
function isDuplicateApplication(jobId, email) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.APPLICATIONS);
    if (!sheet) return false;
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return false;
    
    const data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][1] == jobId && data[i][4] === email) {
        return true;
      }
    }
    
    return false;
  } catch (error) {
    console.error('Error checking duplicate:', error);
    return false;
  }
}

// Update job application count
function updateJobApplicationCount(jobId) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.JOBS);
    if (!sheet) return;
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return;
    
    const data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][0] == jobId) {
        const currentCount = sheet.getRange(i + 2, 19).getValue() || 0;
        sheet.getRange(i + 2, 19).setValue(currentCount + 1);
        break;
      }
    }
  } catch (error) {
    console.error('Error updating application count:', error);
  }
}

// Get applications from sheet
function getApplicationsFromSheet(params = {}) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.APPLICATIONS);
    if (!sheet) return [];
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];
    
    const data = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    const headers = sheet.getRange(1, 1, 1, 19).getValues()[0];
    
    let applications = data.map(row => {
      const app = {};
      headers.forEach((header, index) => {
        app[header] = row[index];
      });
      return app;
    });
    
    // Apply filters
    if (params.jobId) {
      applications = applications.filter(app => app.job_id == params.jobId);
    }
    
    if (params.status) {
      applications = applications.filter(app => app.status === params.status);
    }
    
    if (params.email) {
      applications = applications.filter(app => app.email === params.email);
    }
    
    // Sort by applied date (newest first)
    applications.sort((a, b) => new Date(b.applied_date) - new Date(a.applied_date));
    
    return applications;
  } catch (error) {
    console.error('Error getting applications:', error);
    return [];
  }
}

// Get companies from sheet
function getCompaniesFromSheet(params = {}) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.COMPANIES);
    if (!sheet) return [];
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];
    
    const data = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
    const headers = sheet.getRange(1, 1, 1, 14).getValues()[0];
    
    let companies = data.map(row => {
      const company = {};
      headers.forEach((header, index) => {
        company[header] = row[index];
      });
      return company;
    });
    
    // Apply filters
    if (params.industry) {
      companies = companies.filter(c => 
        c.industry && c.industry.toLowerCase() === params.industry.toLowerCase()
      );
    }
    
    if (params.size) {
      companies = companies.filter(c => c.size === params.size);
    }
    
    return companies;
  } catch (error) {
    console.error('Error getting companies:', error);
    return [];
  }
}

// Get company by ID
function getCompanyFromSheet(companyId) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.COMPANIES);
    if (!sheet) return null;
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return null;
    
    const data = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
    const headers = sheet.getRange(1, 1, 1, 14).getValues()[0];
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][0] == companyId) {
        const company = {};
        headers.forEach((header, index) => {
          company[header] = data[i][index];
        });
        return company;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error getting company:', error);
    return null;
  }
}

// Get setting from sheet
function getSettingFromSheet(key) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.SETTINGS);
    if (!sheet) return null;
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return null;
    
    const data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][0] === key) {
        const value = data[i][1];
        // Parse comma-separated values as array
        if (value && value.includes(',')) {
          return value.split(',').map(v => v.trim());
        }
        return value;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error getting setting:', error);
    return null;
  }
}

// Update setting in sheet
function updateSettingInSheet(key, value) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.SETTINGS);
    if (!sheet) return false;
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return false;
    
    const data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][0] === key) {
        sheet.getRange(i + 2, 2).setValue(value);
        sheet.getRange(i + 2, 4).setValue(new Date());
        return true;
      }
    }
    
    // Add new setting if not found
    sheet.appendRow([key, value, '', new Date()]);
    return true;
  } catch (error) {
    console.error('Error updating setting:', error);
    return false;
  }
}

// Batch operations for performance
function batchGetJobs(jobIds) {
  try {
    const sheet = getSpreadsheet().getSheetByName(SHEETS.JOBS);
    if (!sheet) return [];
    
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];
    
    const data = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    const headers = sheet.getRange(1, 1, 1, 19).getValues()[0];
    
    const jobs = [];
    for (let i = 0; i < data.length; i++) {
      if (jobIds.includes(data[i][0])) {
        const job = {};
        headers.forEach((header, index) => {
          job[header] = data[i][index];
        });
        jobs.push(job);
      }
    }
    
    return jobs;
  } catch (error) {
    console.error('Error batch getting jobs:', error);
    return [];
  }
}

// Send email notification
function sendApplicationConfirmation(email, job, application) {
  try {
    const subject = `Application Received - ${job.title}`;
    const body = `
Dear Applicant,

Thank you for applying to the position of ${job.title} at ${job.company_name}.

Your application ID is: ${application.id}
Applied on: ${application.appliedDate}

We will review your application and get back to you soon.

Best regards,
The Recruitment Team
    `;
    
    // Note: In production, use MailApp.sendEmail(email, subject, body);
    console.log('Email would be sent to:', email);
    console.log('Subject:', subject);
    console.log('Body:', body);
    
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
}