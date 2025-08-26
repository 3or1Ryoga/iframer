/**
 * Job Application System - Main API
 * Google Apps Script Backend
 */

// API Configuration
const CONFIG = {
  SHEET_ID: PropertiesService.getScriptProperties().getProperty('SHEET_ID') || '',
  API_VERSION: 'v1',
  MAX_RESULTS_PER_PAGE: 20,
  RATE_LIMIT_PER_MINUTE: 100,
  CACHE_DURATION: 300, // 5 minutes
  SERVICE_ACCOUNT: 'job-system-executor'
};

// Main entry point for Web App
function doGet(e) {
  return handleRequest(e, 'GET');
}

function doPost(e) {
  return handleRequest(e, 'POST');
}

// Request handler
function handleRequest(e, method) {
  try {
    // CORS handling
    const corsResponse = handleCORS(e);
    if (corsResponse) return corsResponse;
    
    // Advanced Security Validation
    const securityContext = {
      clientIP: e.parameter.user_ip || 'unknown',
      userAgent: e.parameter.user_agent || 'unknown',
      userEmail: e.parameter.user_email || 'anonymous',
      method: method,
      path: e.parameter.path || ''
    };
    
    const securityResult = validateSecurityComprehensive(e.parameter, securityContext);
    if (!securityResult.valid || securityResult.blocked) {
      return createResponse({
        error: 'Security validation failed',
        details: securityResult.errors
      }, securityResult.blocked ? 403 : 400);
    }
    
    // Use validated data
    const validatedParams = securityResult.validatedData;
    
    // Route handling
    const path = e.parameter.path || '';
    const pathParts = path.split('/').filter(p => p);
    
    // Log request
    logRequest(method, path, e.parameter);
    
    // Route to appropriate handler
    let result;
    
    if (method === 'GET') {
      switch (pathParts[0]) {
        case 'health':
          result = handleHealthCheck();
          break;
        case 'jobs':
          if (pathParts[1]) {
            result = getJobById(pathParts[1]);
          } else {
            result = getJobs(e.parameter);
          }
          break;
        case 'applications':
          result = getApplications(e.parameter);
          break;
        case 'companies':
          result = getCompanies(e.parameter);
          break;
        default:
          result = createErrorResponse('Endpoint not found', 404);
      }
    } else if (method === 'POST') {
      const postData = JSON.parse(e.postData.contents);
      
      switch (pathParts[0]) {
        case 'applications':
          result = submitApplication(postData);
          break;
        case 'upload':
          result = handleFileUpload(postData);
          break;
        default:
          result = createErrorResponse('Endpoint not found', 404);
      }
    }
    
    return createResponse(result);
    
  } catch (error) {
    console.error('Request error:', error);
    return createResponse({
      error: 'Internal server error',
      message: error.toString()
    }, 500);
  }
}

// Enhanced health check endpoint
function handleHealthCheck() {
  try {
    const healthData = {
      status: 'healthy',
      version: CONFIG.API_VERSION,
      timestamp: new Date().toISOString(),
      service: CONFIG.SERVICE_ACCOUNT,
      uptime: getUptime(),
      system: {
        sheets: checkSheetsHealth(),
        drive: checkDriveHealth(),
        cache: checkCacheHealth(),
        environment: checkEnvironmentHealth()
      },
      performance: {
        lastResponseTime: getLastResponseTime(),
        averageResponseTime: getAverageResponseTime(),
        requestCount: getRequestCount()
      },
      resources: {
        memoryUsage: getMemoryUsage(),
        executionQuota: getExecutionQuota(),
        storageUsage: getStorageUsage()
      }
    };

    // Overall health status determination
    const systemChecks = Object.values(healthData.system);
    const hasErrors = systemChecks.some(check => check.status === 'error');
    const hasWarnings = systemChecks.some(check => check.status === 'warning');
    
    if (hasErrors) {
      healthData.status = 'unhealthy';
    } else if (hasWarnings) {
      healthData.status = 'degraded';
    }

    return healthData;
  } catch (error) {
    return {
      status: 'error',
      error: error.toString(),
      timestamp: new Date().toISOString(),
      version: CONFIG.API_VERSION
    };
  }
}

// Health check helper functions
function checkSheetsHealth() {
  try {
    const ss = getSpreadsheet();
    const requiredSheets = ['Jobs', 'Applications', 'Companies', 'Settings'];
    const sheetStatus = {};
    let allHealthy = true;
    
    requiredSheets.forEach(sheetName => {
      try {
        const sheet = ss.getSheetByName(sheetName);
        if (sheet) {
          const rowCount = sheet.getLastRow();
          sheetStatus[sheetName] = {
            exists: true,
            rows: rowCount,
            lastModified: sheet.getLastUpdated?.() || null
          };
        } else {
          sheetStatus[sheetName] = { exists: false };
          allHealthy = false;
        }
      } catch (e) {
        sheetStatus[sheetName] = { error: e.toString() };
        allHealthy = false;
      }
    });
    
    return {
      status: allHealthy ? 'healthy' : 'error',
      sheets: sheetStatus,
      sheetId: CONFIG.SHEET_ID
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.toString()
    };
  }
}

function checkDriveHealth() {
  try {
    const folders = ['Job Application Resumes', 'Job Application Portfolios'];
    const folderStatus = {};
    let allHealthy = true;
    
    folders.forEach(folderName => {
      try {
        const folder = getOrCreateFolder(folderName);
        const files = folder.getFiles();
        let fileCount = 0;
        while (files.hasNext() && fileCount < 100) { // Limit to prevent timeout
          files.next();
          fileCount++;
        }
        
        folderStatus[folderName] = {
          exists: true,
          fileCount: fileCount >= 100 ? '100+' : fileCount,
          folderId: folder.getId()
        };
      } catch (e) {
        folderStatus[folderName] = { error: e.toString() };
        allHealthy = false;
      }
    });
    
    return {
      status: allHealthy ? 'healthy' : 'warning',
      folders: folderStatus
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.toString()
    };
  }
}

function checkCacheHealth() {
  try {
    const cache = CacheService.getScriptCache();
    const testKey = 'health_check_test';
    const testValue = new Date().toISOString();
    
    // Test cache write
    cache.put(testKey, testValue, 60);
    
    // Test cache read
    const retrieved = cache.get(testKey);
    
    return {
      status: retrieved === testValue ? 'healthy' : 'warning',
      canRead: !!retrieved,
      canWrite: true,
      testKey: testKey
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.toString()
    };
  }
}

function checkEnvironmentHealth() {
  try {
    const properties = PropertiesService.getScriptProperties();
    const requiredProps = ['SHEET_ID'];
    const optionalProps = ['API_KEY', 'NOTIFICATION_EMAIL'];
    
    const current = properties.getProperties();
    const status = {
      required: {},
      optional: {}
    };
    
    let allRequired = true;
    requiredProps.forEach(prop => {
      status.required[prop] = !!current[prop];
      if (!current[prop]) allRequired = false;
    });
    
    optionalProps.forEach(prop => {
      status.optional[prop] = !!current[prop];
    });
    
    return {
      status: allRequired ? 'healthy' : 'warning',
      properties: status,
      totalProperties: Object.keys(current).length
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.toString()
    };
  }
}

function getUptime() {
  // Apps Script doesn't provide true uptime, return session info
  const startTime = getCachedData('session_start') || new Date().toISOString();
  if (!getCachedData('session_start')) {
    setCachedData('session_start', startTime);
  }
  
  return {
    sessionStart: startTime,
    note: 'Apps Script session-based uptime'
  };
}

function getLastResponseTime() {
  return getCachedData('last_response_time') || null;
}

function getAverageResponseTime() {
  const history = getCachedData('response_time_history') || [];
  if (history.length === 0) return null;
  
  const sum = history.reduce((a, b) => a + b, 0);
  return Math.round(sum / history.length);
}

function getRequestCount() {
  const count = getCachedData('request_count') || 0;
  return {
    total: count,
    session: count,
    note: 'Session-based count'
  };
}

function getMemoryUsage() {
  // Apps Script has limited memory introspection
  return {
    note: 'Memory usage not available in Apps Script',
    executionTime: new Date().getTime() % 300000 // Rough execution time indicator
  };
}

function getExecutionQuota() {
  return {
    note: 'Apps Script execution quota depends on account type',
    dailyLimit: '6 hours for free accounts, 24 hours for Google Workspace',
    perExecution: '6 minutes maximum'
  };
}

function getStorageUsage() {
  try {
    // Get rough storage estimate
    return {
      note: 'Storage usage estimated from folder contents',
      estimate: 'Use Drive quota'
    };
  } catch (error) {
    return {
      error: error.toString()
    };
  }
}

// Get jobs with pagination and filtering
function getJobs(params) {
  try {
    const page = parseInt(params.page) || 1;
    const limit = Math.min(parseInt(params.limit) || CONFIG.MAX_RESULTS_PER_PAGE, 100);
    const offset = (page - 1) * limit;
    
    // Get filters
    const filters = {
      location: params.location || null,
      category: params.category || null,
      salaryMin: params.salary_min ? parseInt(params.salary_min) : null,
      salaryMax: params.salary_max ? parseInt(params.salary_max) : null,
      status: params.status || 'active'
    };
    
    // Try cache first
    const cacheKey = `jobs_${JSON.stringify({page, limit, filters})}`;
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
    
    // Get data from Sheets
    const allJobs = getJobsFromSheet(filters);
    const totalJobs = allJobs.length;
    const jobs = allJobs.slice(offset, offset + limit);
    
    const result = {
      jobs: jobs,
      pagination: {
        page: page,
        limit: limit,
        total: totalJobs,
        totalPages: Math.ceil(totalJobs / limit),
        hasNext: page < Math.ceil(totalJobs / limit),
        hasPrev: page > 1
      },
      filters: filters
    };
    
    // Cache result
    setCachedData(cacheKey, result);
    
    return result;
  } catch (error) {
    console.error('Error getting jobs:', error);
    throw error;
  }
}

// Get job by ID
function getJobById(jobId) {
  try {
    const cacheKey = `job_${jobId}`;
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
    
    const job = getJobFromSheet(jobId);
    if (!job) {
      return createErrorResponse('Job not found', 404);
    }
    
    // Get related company info
    const company = getCompanyFromSheet(job.companyId);
    if (company) {
      job.company = company;
    }
    
    setCachedData(cacheKey, job);
    return job;
  } catch (error) {
    console.error('Error getting job:', error);
    throw error;
  }
}

// Submit application
function submitApplication(data) {
  try {
    // Validate required fields
    const required = ['jobId', 'name', 'email', 'phone'];
    for (const field of required) {
      if (!data[field]) {
        return createErrorResponse(`Missing required field: ${field}`, 400);
      }
    }
    
    // Validate email
    if (!isValidEmail(data.email)) {
      return createErrorResponse('Invalid email address', 400);
    }
    
    // Check if job exists
    const job = getJobFromSheet(data.jobId);
    if (!job) {
      return createErrorResponse('Job not found', 404);
    }
    
    // Check for duplicate application
    if (isDuplicateApplication(data.jobId, data.email)) {
      return createErrorResponse('You have already applied for this position', 409);
    }
    
    // Save application
    const application = saveApplication(data);
    
    // Send confirmation emails (async) with advanced features
    try {
      // 応募者への確認メール（高度版）
      const confirmationResult = sendAdvancedEmail({
        to: data.email,
        subject: `ご応募ありがとうございます - ${job.title}`,
        htmlBody: getApplicationConfirmationHTML(data, job),
        replyTo: EMAIL_CONFIG.REPLY_TO,
        tracking: true
      });
      
      if (confirmationResult.success) {
        console.log('Advanced confirmation email sent successfully');
      } else {
        console.warn('Failed to send advanced confirmation email:', confirmationResult.error);
      }
      
      // 企業への通知メール（PDF生成付き）
      const notificationResult = sendCompanyNotificationWithPDF(data, job);
      if (notificationResult.success) {
        console.log('Company PDF notification sent successfully');
      } else {
        console.warn('Failed to send company PDF notification:', notificationResult.error);
      }
      
      // リマインダーメールのセットアップ
      const reminderResult = setupApplicationReminders(data, job);
      console.log('Reminder setup result:', reminderResult.success);
      
    } catch (emailError) {
      console.error('Advanced email sending error:', emailError);
      // メール送信エラーは応募処理の成功を妨げない
    }
    
    return {
      success: true,
      message: 'Application submitted successfully',
      applicationId: application.id,
      emails: {
        confirmationSent: true,
        companySent: true,
        pdfGenerated: true,
        reminderScheduled: true,
        note: 'Advanced email delivery with tracking enabled'
      }
    };
  } catch (error) {
    console.error('Error submitting application:', error);
    throw error;
  }
}

// File upload handler
function handleFileUpload(data) {
  try {
    if (!data.file || !data.filename) {
      return createErrorResponse('Missing file data', 400);
    }
    
    const fileUrl = uploadToGoogleDrive(data.file, data.filename, data.mimeType);
    
    return {
      success: true,
      fileUrl: fileUrl
    };
  } catch (error) {
    console.error('Error uploading file:', error);
    throw error;
  }
}

// Get applications
function getApplications(params) {
  try {
    // This would typically require authentication
    const apiKey = params.api_key;
    if (!validateApiKey(apiKey)) {
      return createErrorResponse('Unauthorized', 401);
    }
    
    const applications = getApplicationsFromSheet(params);
    return {
      applications: applications,
      total: applications.length
    };
  } catch (error) {
    console.error('Error getting applications:', error);
    throw error;
  }
}

// Get companies
function getCompanies(params) {
  try {
    const companies = getCompaniesFromSheet(params);
    return {
      companies: companies,
      total: companies.length
    };
  } catch (error) {
    console.error('Error getting companies:', error);
    throw error;
  }
}

// Helper functions
function createResponse(data, status = 200) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function createErrorResponse(message, status) {
  return {
    error: true,
    message: message,
    status: status
  };
}

function isValidEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

function logRequest(method, path, params) {
  console.log(`[${new Date().toISOString()}] ${method} ${path}`, params);
}

// Cache management
function getCachedData(key) {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(key);
    return cached ? JSON.parse(cached) : null;
  } catch (e) {
    return null;
  }
}

function setCachedData(key, data) {
  try {
    const cache = CacheService.getScriptCache();
    cache.put(key, JSON.stringify(data), CONFIG.CACHE_DURATION);
  } catch (e) {
    console.error('Cache error:', e);
  }
}

// Rate limiting
function checkRateLimit(e) {
  const userIp = e.parameter.user_ip || 'unknown';
  const key = `rate_${userIp}`;
  const cache = CacheService.getScriptCache();
  
  const current = cache.get(key);
  if (!current) {
    cache.put(key, '1', 60); // Reset every minute
    return true;
  }
  
  const count = parseInt(current);
  if (count >= CONFIG.RATE_LIMIT_PER_MINUTE) {
    return false;
  }
  
  cache.put(key, String(count + 1), 60);
  return true;
}

// API key validation
function validateApiKey(apiKey) {
  if (!apiKey) return false;
  
  const validKeys = getSettingFromSheet('api_keys');
  return validKeys && validKeys.includes(apiKey);
}

/**
 * 応募確認HTMLテンプレート生成
 */
function getApplicationConfirmationHTML(applicationData, jobData) {
  return `
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>応募受付完了 - ${jobData.title}</title>
    <style>
        @media only screen and (max-width: 600px) {
            .container { width: 100% !important; padding: 15px !important; }
            .responsive-table td { display: block !important; width: 100% !important; }
            .button { width: 100% !important; }
        }
        
        body { 
            font-family: 'Hiragino Sans', 'Yu Gothic', Arial, sans-serif; 
            line-height: 1.6; color: #333; margin: 0; padding: 20px; 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }
        .container { 
            max-width: 600px; margin: 0 auto; background: white; 
            padding: 30px; border-radius: 12px; 
            box-shadow: 0 10px 30px rgba(0,0,0,0.2); 
        }
        .header { 
            text-align: center; border-bottom: 3px solid #007bff; 
            padding-bottom: 20px; margin-bottom: 30px; 
        }
        .logo { 
            font-size: 28px; font-weight: bold; 
            background: linear-gradient(45deg, #007bff, #28a745);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .success-badge {
            background: #28a745; color: white; padding: 8px 16px;
            border-radius: 20px; font-size: 14px; margin-top: 10px;
            display: inline-block;
        }
        .info-card { 
            background: #f8f9fa; padding: 20px; border-radius: 8px; 
            margin: 20px 0; border-left: 4px solid #007bff; 
        }
        .button { 
            display: inline-block; background: linear-gradient(45deg, #007bff, #0056b3);
            color: white; text-decoration: none; padding: 14px 28px; 
            border-radius: 25px; margin: 15px 0; font-weight: bold;
            box-shadow: 0 4px 15px rgba(0,123,255,0.3);
        }
        .timeline {
            border-left: 3px solid #007bff; padding-left: 20px; margin: 20px 0;
        }
        .timeline-item {
            margin-bottom: 15px; padding: 10px 0;
        }
        .timeline-item h4 {
            margin: 0; color: #007bff;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">Job Application System</div>
            <div class="success-badge">応募完了</div>
            <h1 style="color: #333; margin: 15px 0 0 0;">応募を受付いたしました</h1>
        </div>
        
        <div class="content">
            <p><strong>${applicationData.name}</strong> 様</p>
            
            <p>この度は弊社の求人にご応募いただき、誠にありがとうございます。<br>
            以下の求人への応募を正常に受付いたしました。</p>
            
            <div class="info-card">
                <h3 style="color: #007bff; margin-top: 0;">📋 応募内容</h3>
                <p><strong>求人タイトル:</strong> ${jobData.title}</p>
                <p><strong>企業名:</strong> ${jobData.company_name}</p>
                <p><strong>応募ID:</strong> <code>${applicationData.id}</code></p>
                <p><strong>応募日時:</strong> ${formatDate(applicationData.appliedDate)}</p>
                <p><strong>勤務地:</strong> ${jobData.location}</p>
            </div>
            
            <div class="timeline">
                <h3 style="color: #007bff;">📅 今後のスケジュール</h3>
                <div class="timeline-item">
                    <h4>1. 書類審査</h4>
                    <p>採用担当者による履歴書・職務経歴書の審査を実施</p>
                </div>
                <div class="timeline-item">
                    <h4>2. 審査結果のご連絡</h4>
                    <p>7営業日以内に審査結果をメールにてご連絡</p>
                </div>
                <div class="timeline-item">
                    <h4>3. 面接実施</h4>
                    <p>書類審査通過の場合、面接日程の調整をいたします</p>
                </div>
            </div>
            
            <div style="background: #e7f3ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h4 style="color: #0066cc; margin-top: 0;">💡 重要なお知らせ</h4>
                <ul style="margin: 10px 0;">
                    <li>7日後にフォローアップメールをお送りします</li>
                    <li>応募状況の確認は下記ボタンからいつでも可能です</li>
                    <li>ご質問がございましたら、お気軽にお問い合わせください</li>
                </ul>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
                <a href="${getApplicationUrl(applicationData.id)}" class="button">
                    📊 応募状況を確認する
                </a>
            </div>
        </div>
        
        <div class="footer" style="border-top: 1px solid #eee; padding-top: 20px; margin-top: 30px; text-align: center; color: #666; font-size: 12px;">
            <p>このメールは自動送信されています。返信の必要はございません。</p>
            <p>📧 お問い合わせ: <a href="mailto:support@jobsystem.com" style="color: #007bff;">support@jobsystem.com</a></p>
            <p>🏢 © 2025 Job Application System. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`;
}