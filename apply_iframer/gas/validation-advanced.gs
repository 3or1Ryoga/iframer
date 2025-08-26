/**
 * Advanced Validation & Security Module
 * 高度なバリデーションとセキュリティ対策
 */

// Security Configuration
const SECURITY_CONFIG = {
  MAX_INPUT_LENGTH: 10000,
  MAX_URL_LENGTH: 2048,
  MAX_EMAIL_LENGTH: 320,
  MAX_PHONE_LENGTH: 20,
  MAX_NAME_LENGTH: 100,
  
  // Rate Limiting
  RATE_LIMIT_MINUTE: 100,
  RATE_LIMIT_HOUR: 1000,
  RATE_LIMIT_DAY: 10000,
  
  // SQL Injection patterns
  SQL_INJECTION_PATTERNS: [
    /(\b(ALTER|CREATE|DELETE|DROP|EXEC(UTE)?|INSERT|SELECT|UNION|UPDATE)\b)|(-{2})|(\b(OR|AND)\s+\d+\s*=\s*\d+\b)/i,
    /'.*(\b(OR|AND)\b.*'|\bunion\b.*\bselect\b|\bselect\b.*\bfrom\b)/i,
    /(\b(sp_|xp_|fn_|db_|sys\.)\w+)|(\bexec\s*\()|(\bcast\s*\()/i,
    /(\b(waitfor|benchmark|sleep|pg_sleep)\s*\()|(\bIF\s*\(|\bCASE\s+WHEN\b)/i
  ],
  
  // XSS patterns
  XSS_PATTERNS: [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
    /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
    /<embed\b[^<]*>/gi,
    /<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi,
    /on\w+\s*=\s*["']?[^"']*["']?/gi,
    /javascript\s*:/gi,
    /vbscript\s*:/gi,
    /data\s*:\s*text\/html/gi,
    /<svg\b[^>]*onload\s*=/gi
  ],
  
  // Path Traversal patterns
  PATH_TRAVERSAL_PATTERNS: [
    /\.{2}[\/\\]/g,
    /[\/\\]\.{2}/g,
    /\0/g,
    /%2e%2e[\/\\]/gi,
    /%252e%252e[\/\\]/gi
  ],
  
  // Command Injection patterns
  COMMAND_INJECTION_PATTERNS: [
    /[;&|`$()]/g,
    /\s*(rm|del|format|shutdown|reboot|halt|poweroff)\s+/gi,
    /\s*(cat|type|more|less|head|tail)\s+/gi,
    /\s*(ls|dir|find|locate)\s+/gi
  ],
  
  // Suspicious patterns
  SUSPICIOUS_PATTERNS: [
    /base64_decode/gi,
    /eval\s*\(/gi,
    /system\s*\(/gi,
    /shell_exec/gi,
    /passthru/gi,
    /exec\s*\(/gi,
    /file_get_contents/gi,
    /fopen\s*\(/gi,
    /curl_exec/gi
  ],
  
  // Allowed HTML tags for rich text inputs
  ALLOWED_HTML_TAGS: ['p', 'br', 'strong', 'em', 'u', 'ol', 'ul', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
  
  // File upload restrictions
  ALLOWED_FILE_TYPES: ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  
  // IP blocking
  BLOCKED_IP_RANGES: [
    // Add suspicious IP ranges here
    '10.0.0.0/8',     // Private networks (if not expected)
    '172.16.0.0/12',  // Private networks (if not expected)
    '192.168.0.0/16'  // Private networks (if not expected)
  ]
};

/**
 * 包括的なセキュリティバリデーション
 */
function validateSecurityComprehensive(data, context = {}) {
  try {
    const results = {
      valid: true,
      errors: [],
      warnings: [],
      blocked: false,
      riskLevel: 'low',
      validatedData: {},
      securityChecks: {}
    };
    
    // レート制限チェック
    const rateLimitResult = checkAdvancedRateLimit(context);
    results.securityChecks.rateLimit = rateLimitResult;
    
    if (!rateLimitResult.allowed) {
      results.valid = false;
      results.blocked = true;
      results.errors.push('Rate limit exceeded');
      return results;
    }
    
    // IPブロックチェック
    const ipCheck = checkIPBlocking(context.clientIP);
    results.securityChecks.ipBlock = ipCheck;
    
    if (ipCheck.blocked) {
      results.valid = false;
      results.blocked = true;
      results.errors.push('Access denied from this IP');
      return results;
    }
    
    // 各フィールドの検証
    for (const [key, value] of Object.entries(data)) {
      try {
        const fieldResult = validateField(key, value, context);
        results.securityChecks[key] = fieldResult;
        
        if (!fieldResult.valid) {
          results.valid = false;
          results.errors.push(`${key}: ${fieldResult.error}`);
        } else {
          results.validatedData[key] = fieldResult.sanitizedValue;
        }
        
        // リスクレベルの更新
        if (fieldResult.riskLevel === 'high') {
          results.riskLevel = 'high';
        } else if (fieldResult.riskLevel === 'medium' && results.riskLevel !== 'high') {
          results.riskLevel = 'medium';
        }
        
        // 警告の追加
        if (fieldResult.warnings && fieldResult.warnings.length > 0) {
          results.warnings.push(...fieldResult.warnings);
        }
        
      } catch (fieldError) {
        results.errors.push(`${key}: Validation error - ${fieldError.message}`);
        results.valid = false;
      }
    }
    
    // セキュリティログ記録
    logSecurityEvent('validation_check', {
      valid: results.valid,
      riskLevel: results.riskLevel,
      errors: results.errors.length,
      warnings: results.warnings.length,
      context: context
    });
    
    return results;
    
  } catch (error) {
    console.error('Comprehensive security validation error:', error);
    return {
      valid: false,
      blocked: false,
      errors: ['Validation system error'],
      riskLevel: 'high'
    };
  }
}

/**
 * 個別フィールドバリデーション
 */
function validateField(fieldName, value, context) {
  try {
    const result = {
      valid: true,
      sanitizedValue: value,
      error: null,
      warnings: [],
      riskLevel: 'low'
    };
    
    // null/undefined チェック
    if (value == null || value === '') {
      if (isRequiredField(fieldName)) {
        result.valid = false;
        result.error = 'Required field is empty';
        return result;
      } else {
        result.sanitizedValue = '';
        return result;
      }
    }
    
    // 型チェック
    if (typeof value !== 'string') {
      value = String(value);
    }
    
    // 長さチェック
    const maxLength = getMaxLengthForField(fieldName);
    if (value.length > maxLength) {
      result.valid = false;
      result.error = `Exceeds maximum length of ${maxLength} characters`;
      return result;
    }
    
    // フィールド固有の検証
    switch (fieldName) {
      case 'email':
        return validateEmail(value);
        
      case 'phone':
        return validatePhone(value);
        
      case 'name':
      case 'applicant_name':
      case 'company_name':
        return validateName(value);
        
      case 'url':
      case 'website':
      case 'portfolio_url':
      case 'linkedin_url':
        return validateURL(value);
        
      case 'description':
      case 'requirements':
      case 'cover_letter':
        return validateRichText(value);
        
      case 'title':
      case 'job_title':
        return validateTitle(value);
        
      case 'salary_min':
      case 'salary_max':
      case 'expected_salary':
        return validateNumber(value, { min: 0, max: 100000000 });
        
      default:
        return validateGenericText(value);
    }
    
  } catch (error) {
    console.error(`Field validation error for ${fieldName}:`, error);
    return {
      valid: false,
      error: 'Field validation failed',
      riskLevel: 'high'
    };
  }
}

/**
 * SQLインジェクション検証
 */
function validateSQLInjection(input) {
  const result = {
    valid: true,
    sanitized: input,
    detected: [],
    riskLevel: 'low'
  };
  
  if (!input || typeof input !== 'string') {
    return result;
  }
  
  // SQLインジェクションパターンチェック
  for (const pattern of SECURITY_CONFIG.SQL_INJECTION_PATTERNS) {
    const matches = input.match(pattern);
    if (matches) {
      result.valid = false;
      result.detected.push({
        pattern: pattern.source,
        matches: matches
      });
      result.riskLevel = 'high';
    }
  }
  
  // SQLキーワード密度チェック
  const sqlKeywords = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'UNION', 'EXEC', 'SCRIPT'];
  const keywordCount = sqlKeywords.reduce((count, keyword) => {
    return count + (input.toUpperCase().split(keyword).length - 1);
  }, 0);
  
  if (keywordCount > 2) {
    result.valid = false;
    result.riskLevel = 'high';
    result.detected.push('High SQL keyword density');
  }
  
  // サニタイゼーション
  if (result.valid) {
    result.sanitized = input
      .replace(/'/g, "''")  // シングルクォートをエスケープ
      .replace(/--/g, '')   // SQLコメントを除去
      .replace(/;/g, '')    // セミコロンを除去
      .replace(/\0/g, '');  // ヌル文字を除去
  }
  
  return result;
}

/**
 * XSS検証
 */
function validateXSS(input, allowBasicHtml = false) {
  const result = {
    valid: true,
    sanitized: input,
    detected: [],
    riskLevel: 'low'
  };
  
  if (!input || typeof input !== 'string') {
    return result;
  }
  
  // XSSパターンチェック
  for (const pattern of SECURITY_CONFIG.XSS_PATTERNS) {
    const matches = input.match(pattern);
    if (matches) {
      result.valid = false;
      result.detected.push({
        pattern: pattern.source,
        matches: matches
      });
      result.riskLevel = 'high';
    }
  }
  
  // HTMLエンティティエンコーディング
  if (allowBasicHtml) {
    result.sanitized = sanitizeHTMLBasic(input);
  } else {
    result.sanitized = escapeHTML(input);
  }
  
  return result;
}

/**
 * コマンドインジェクション検証
 */
function validateCommandInjection(input) {
  const result = {
    valid: true,
    sanitized: input,
    detected: [],
    riskLevel: 'low'
  };
  
  if (!input || typeof input !== 'string') {
    return result;
  }
  
  // コマンドインジェクションパターンチェック
  for (const pattern of SECURITY_CONFIG.COMMAND_INJECTION_PATTERNS) {
    const matches = input.match(pattern);
    if (matches) {
      result.valid = false;
      result.detected.push({
        pattern: pattern.source,
        matches: matches
      });
      result.riskLevel = 'high';
    }
  }
  
  // 危険な文字の除去
  result.sanitized = input
    .replace(/[;&|`$()]/g, '')
    .replace(/\n|\r/g, ' ')
    .trim();
  
  return result;
}

/**
 * 高度なレート制限
 */
function checkAdvancedRateLimit(context) {
  try {
    const clientIP = context.clientIP || 'unknown';
    const userEmail = context.userEmail || 'anonymous';
    const now = Date.now();
    
    const checks = {
      minute: checkRateLimitWindow(clientIP, 'minute', SECURITY_CONFIG.RATE_LIMIT_MINUTE, 60000),
      hour: checkRateLimitWindow(clientIP, 'hour', SECURITY_CONFIG.RATE_LIMIT_HOUR, 3600000),
      day: checkRateLimitWindow(clientIP, 'day', SECURITY_CONFIG.RATE_LIMIT_DAY, 86400000)
    };
    
    // ユーザー別レート制限（認証済みの場合）
    let userCheck = { allowed: true };
    if (userEmail !== 'anonymous') {
      userCheck = checkRateLimitWindow(userEmail, 'user_hour', 500, 3600000);
    }
    
    const allowed = checks.minute.allowed && checks.hour.allowed && checks.day.allowed && userCheck.allowed;
    
    return {
      allowed: allowed,
      limits: {
        ...checks,
        user: userCheck
      },
      resetTime: Math.max(checks.minute.resetTime, checks.hour.resetTime, checks.day.resetTime)
    };
    
  } catch (error) {
    console.error('Rate limit check error:', error);
    return { allowed: true, error: error.toString() };
  }
}

/**
 * レート制限ウィンドウチェック
 */
function checkRateLimitWindow(identifier, window, limit, windowMs) {
  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = `rate_${identifier}_${window}`;
    const now = Date.now();
    
    // 現在のカウントを取得
    const cached = cache.get(cacheKey);
    let data = cached ? JSON.parse(cached) : { count: 0, resetTime: now + windowMs };
    
    // ウィンドウリセット確認
    if (now >= data.resetTime) {
      data = { count: 0, resetTime: now + windowMs };
    }
    
    // 制限チェック
    if (data.count >= limit) {
      return {
        allowed: false,
        current: data.count,
        limit: limit,
        resetTime: data.resetTime
      };
    }
    
    // カウント増加
    data.count += 1;
    
    // キャッシュ更新
    const ttl = Math.ceil((data.resetTime - now) / 1000);
    cache.put(cacheKey, JSON.stringify(data), ttl);
    
    return {
      allowed: true,
      current: data.count,
      limit: limit,
      resetTime: data.resetTime
    };
    
  } catch (error) {
    console.error('Rate limit window check error:', error);
    return { allowed: true };
  }
}

/**
 * IP ブロッキング
 */
function checkIPBlocking(clientIP) {
  try {
    if (!clientIP) {
      return { blocked: false, reason: 'No IP provided' };
    }
    
    // ブラックリストチェック
    const blacklist = getIPBlacklist();
    if (blacklist.includes(clientIP)) {
      return { blocked: true, reason: 'IP in blacklist' };
    }
    
    // IP範囲チェック
    for (const range of SECURITY_CONFIG.BLOCKED_IP_RANGES) {
      if (isIPInRange(clientIP, range)) {
        return { blocked: true, reason: `IP in blocked range: ${range}` };
      }
    }
    
    // 地理的ブロッキング（将来実装）
    // const geoCheck = checkGeographicBlocking(clientIP);
    
    return { blocked: false };
    
  } catch (error) {
    console.error('IP blocking check error:', error);
    return { blocked: false };
  }
}

// ユーティリティ関数

function isRequiredField(fieldName) {
  const requiredFields = ['email', 'name', 'phone', 'title', 'description'];
  return requiredFields.includes(fieldName);
}

function getMaxLengthForField(fieldName) {
  const lengths = {
    'email': SECURITY_CONFIG.MAX_EMAIL_LENGTH,
    'phone': SECURITY_CONFIG.MAX_PHONE_LENGTH,
    'name': SECURITY_CONFIG.MAX_NAME_LENGTH,
    'url': SECURITY_CONFIG.MAX_URL_LENGTH
  };
  return lengths[fieldName] || SECURITY_CONFIG.MAX_INPUT_LENGTH;
}

function validateEmail(email) {
  const result = { valid: true, sanitizedValue: email.trim().toLowerCase(), riskLevel: 'low', warnings: [] };
  
  // 基本形式チェック
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    result.valid = false;
    result.error = 'Invalid email format';
    return result;
  }
  
  // セキュリティチェック
  const sqlCheck = validateSQLInjection(email);
  const xssCheck = validateXSS(email);
  
  if (!sqlCheck.valid || !xssCheck.valid) {
    result.valid = false;
    result.error = 'Email contains suspicious content';
    result.riskLevel = 'high';
  }
  
  // 使い捨てメール検出
  if (isDisposableEmail(email)) {
    result.warnings.push('Disposable email detected');
    result.riskLevel = 'medium';
  }
  
  return result;
}

function validatePhone(phone) {
  const result = { valid: true, sanitizedValue: phone.replace(/[^\d+\-\s()]/g, ''), riskLevel: 'low' };
  
  // 日本の電話番号形式チェック
  const phoneRegex = /^[\d+\-\s()]{10,20}$/;
  if (!phoneRegex.test(result.sanitizedValue)) {
    result.valid = false;
    result.error = 'Invalid phone format';
  }
  
  return result;
}

function validateName(name) {
  const result = { valid: true, sanitizedValue: name.trim(), riskLevel: 'low' };
  
  // セキュリティチェック
  const xssCheck = validateXSS(name);
  if (!xssCheck.valid) {
    result.valid = false;
    result.error = 'Name contains invalid characters';
    result.riskLevel = 'high';
  } else {
    result.sanitizedValue = xssCheck.sanitized;
  }
  
  return result;
}

function validateURL(url) {
  const result = { valid: true, sanitizedValue: url.trim(), riskLevel: 'low' };
  
  try {
    new URL(url);
  } catch (e) {
    result.valid = false;
    result.error = 'Invalid URL format';
    return result;
  }
  
  // 危険なプロトコルチェック
  if (!/^https?:\/\//i.test(url)) {
    result.valid = false;
    result.error = 'Only HTTP/HTTPS URLs allowed';
    result.riskLevel = 'medium';
  }
  
  return result;
}

function validateRichText(text) {
  const result = { valid: true, sanitizedValue: text, riskLevel: 'low' };
  
  const xssCheck = validateXSS(text, true);
  result.sanitizedValue = xssCheck.sanitized;
  
  if (!xssCheck.valid) {
    result.riskLevel = 'high';
  }
  
  return result;
}

function validateTitle(title) {
  return validateName(title); // 同じルールを適用
}

function validateNumber(value, options = {}) {
  const result = { valid: true, sanitizedValue: parseFloat(value), riskLevel: 'low' };
  
  if (isNaN(result.sanitizedValue)) {
    result.valid = false;
    result.error = 'Invalid number format';
    return result;
  }
  
  if (options.min !== undefined && result.sanitizedValue < options.min) {
    result.valid = false;
    result.error = `Value must be at least ${options.min}`;
  }
  
  if (options.max !== undefined && result.sanitizedValue > options.max) {
    result.valid = false;
    result.error = `Value must be at most ${options.max}`;
  }
  
  return result;
}

function validateGenericText(text) {
  const result = { valid: true, sanitizedValue: text.trim(), riskLevel: 'low' };
  
  // 複合セキュリティチェック
  const sqlCheck = validateSQLInjection(text);
  const xssCheck = validateXSS(text);
  const cmdCheck = validateCommandInjection(text);
  
  if (!sqlCheck.valid || !xssCheck.valid || !cmdCheck.valid) {
    result.valid = false;
    result.error = 'Text contains suspicious content';
    result.riskLevel = 'high';
  } else {
    result.sanitizedValue = escapeHTML(text.trim());
  }
  
  return result;
}

function escapeHTML(text) {
  const div = HtmlService.createHtmlOutput().getContent();
  // HTML エスケープ
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

function sanitizeHTMLBasic(html) {
  // 基本的なHTMLタグのみ許可
  return html.replace(/<(?!\/?(?:p|br|strong|em|u|ol|ul|li|h[1-6])\b)[^>]*>/gi, '');
}

function isDisposableEmail(email) {
  const disposableDomains = ['10minutemail.com', 'guerrillamail.com', 'mailinator.com', 'tempmail.org'];
  const domain = email.split('@')[1]?.toLowerCase();
  return disposableDomains.includes(domain);
}

function getIPBlacklist() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('ip_blacklist');
  return cached ? JSON.parse(cached) : [];
}

function isIPInRange(ip, range) {
  // 簡単なIP範囲チェック（実際の実装では専用ライブラリを使用）
  return false; // プレースホルダー
}

function logSecurityEvent(eventType, data) {
  try {
    const logEntry = {
      timestamp: new Date().toISOString(),
      type: eventType,
      data: data,
      severity: getSeverityLevel(eventType)
    };
    
    console.log('Security Event:', JSON.stringify(logEntry));
    
    // 高リスクイベントの場合は管理者通知
    if (data.riskLevel === 'high' || data.blocked) {
      notifyAdminError('security_alert', logEntry);
    }
    
  } catch (error) {
    console.error('Security logging error:', error);
  }
}