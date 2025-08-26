/**
 * CORS (Cross-Origin Resource Sharing) Handler
 * Manages cross-origin requests and security
 */

/**
 * Handle CORS preflight and actual requests
 */
function handleCORS(e) {
  try {
    const origin = e.parameter.origin || getHeaderValue(e, 'origin');
    const method = e.parameter.method || getHeaderValue(e, 'request-method') || 'GET';
    const headers = e.parameter.headers || getHeaderValue(e, 'request-headers') || '';
    
    // Log CORS request for monitoring
    console.log('CORS Request:', {
      origin: origin,
      method: method,
      headers: headers,
      userAgent: getHeaderValue(e, 'user-agent')
    });
    
    // Handle preflight OPTIONS request
    if (e.parameter.method === 'OPTIONS' || method === 'OPTIONS') {
      return handlePreflightRequest(origin, method, headers);
    }
    
    // Validate origin for actual requests
    if (!isAllowedOrigin(origin)) {
      console.warn('CORS: Blocked request from unauthorized origin:', origin);
      return createCORSResponse({
        error: 'CORS: Origin not allowed',
        origin: origin
      }, 403);
    }
    
    // Origin is allowed, continue with request
    return null;
    
  } catch (error) {
    console.error('CORS handling error:', error);
    return createCORSResponse({
      error: 'CORS configuration error',
      message: error.toString()
    }, 500);
  }
}

/**
 * Handle preflight OPTIONS request
 */
function handlePreflightRequest(origin, method, headers) {
  try {
    if (!isAllowedOrigin(origin)) {
      return createCORSResponse({
        error: 'Preflight: Origin not allowed'
      }, 403);
    }
    
    // Allowed methods
    const allowedMethods = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'];
    if (method && !allowedMethods.includes(method.toUpperCase())) {
      return createCORSResponse({
        error: 'Preflight: Method not allowed'
      }, 405);
    }
    
    // Allowed headers (case-insensitive check)
    const allowedHeaders = [
      'content-type',
      'authorization',
      'x-api-key',
      'x-requested-with',
      'accept',
      'origin',
      'user-agent'
    ];
    
    if (headers) {
      const requestedHeaders = headers.toLowerCase().split(',').map(h => h.trim());
      const invalidHeaders = requestedHeaders.filter(h => !allowedHeaders.includes(h));
      
      if (invalidHeaders.length > 0) {
        console.warn('CORS: Invalid headers requested:', invalidHeaders);
        return createCORSResponse({
          error: 'Preflight: Headers not allowed',
          invalidHeaders: invalidHeaders
        }, 400);
      }
    }
    
    // Successful preflight response
    return createPreflightResponse(origin);
    
  } catch (error) {
    console.error('Preflight error:', error);
    return createCORSResponse({
      error: 'Preflight processing error'
    }, 500);
  }
}

/**
 * Check if origin is allowed
 */
function isAllowedOrigin(origin) {
  try {
    if (!origin) {
      // Allow requests without origin (e.g., direct server calls)
      return true;
    }
    
    // Get allowed origins from settings
    const allowedOrigins = getAllowedOrigins();
    
    // Check exact match
    if (allowedOrigins.includes(origin)) {
      return true;
    }
    
    // Check wildcard patterns
    return allowedOrigins.some(allowed => {
      if (allowed.includes('*')) {
        const pattern = allowed
          .replace(/\./g, '\\.')
          .replace(/\*/g, '.*');
        const regex = new RegExp(`^${pattern}$`, 'i');
        return regex.test(origin);
      }
      return false;
    });
    
  } catch (error) {
    console.error('Origin validation error:', error);
    return false; // Deny by default on error
  }
}

/**
 * Get allowed origins from settings
 */
function getAllowedOrigins() {
  try {
    const allowedOrigins = getSettingFromSheet('allowed_origins');
    
    if (!allowedOrigins) {
      // Default allowed origins
      return [
        'http://localhost:3000',
        'http://localhost:3001',
        'https://localhost:3000',
        'https://localhost:3001'
      ];
    }
    
    // If it's a string, split by comma
    if (typeof allowedOrigins === 'string') {
      return allowedOrigins.split(',').map(origin => origin.trim());
    }
    
    // If it's already an array
    if (Array.isArray(allowedOrigins)) {
      return allowedOrigins;
    }
    
    return [];
    
  } catch (error) {
    console.error('Error getting allowed origins:', error);
    return []; // Empty array - no origins allowed
  }
}

/**
 * Create CORS response with headers
 */
function createCORSResponse(data, statusCode = 200) {
  const origin = '*'; // Could be more restrictive based on request
  
  const response = ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
    
  // Add CORS headers
  return response;
}

/**
 * Create preflight response
 */
function createPreflightResponse(origin) {
  const allowedMethods = 'GET, POST, PUT, DELETE, OPTIONS';
  const allowedHeaders = 'Content-Type, Authorization, X-API-Key, X-Requested-With, Accept, Origin';
  const maxAge = '86400'; // 24 hours
  
  const response = ContentService
    .createTextOutput('')
    .setMimeType(ContentService.MimeType.TEXT);
    
  // Note: Apps Script doesn't support setting custom HTTP headers
  // These would be handled by the deployment configuration
  
  console.log('Preflight response headers would be:', {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': allowedMethods,
    'Access-Control-Allow-Headers': allowedHeaders,
    'Access-Control-Max-Age': maxAge,
    'Access-Control-Allow-Credentials': 'false'
  });
  
  return response;
}

/**
 * Security middleware for API requests
 */
function securityMiddleware(e) {
  try {
    const checks = {
      origin: true,
      rateLimit: true,
      apiKey: true,
      userAgent: true
    };
    
    // Origin check
    const origin = e.parameter.origin || getHeaderValue(e, 'origin');
    if (origin && !isAllowedOrigin(origin)) {
      checks.origin = false;
      return {
        allowed: false,
        reason: 'Origin not allowed',
        origin: origin
      };
    }
    
    // Rate limiting check
    if (!checkRateLimit(e)) {
      checks.rateLimit = false;
      return {
        allowed: false,
        reason: 'Rate limit exceeded'
      };
    }
    
    // Check for suspicious User-Agent patterns
    const userAgent = getHeaderValue(e, 'user-agent') || '';
    if (isSuspiciousUserAgent(userAgent)) {
      checks.userAgent = false;
      console.warn('Suspicious User-Agent detected:', userAgent);
      return {
        allowed: false,
        reason: 'Suspicious User-Agent',
        userAgent: userAgent
      };
    }
    
    // Check for API key on protected endpoints
    const path = e.parameter.path || '';
    if (isProtectedEndpoint(path)) {
      const apiKey = e.parameter.api_key || getHeaderValue(e, 'x-api-key');
      if (!validateApiKey(apiKey)) {
        checks.apiKey = false;
        return {
          allowed: false,
          reason: 'Invalid or missing API key'
        };
      }
    }
    
    return {
      allowed: true,
      checks: checks
    };
    
  } catch (error) {
    console.error('Security middleware error:', error);
    return {
      allowed: false,
      reason: 'Security check failed',
      error: error.toString()
    };
  }
}

/**
 * Check if endpoint requires API key
 */
function isProtectedEndpoint(path) {
  const protectedPaths = [
    '/applications',
    '/admin',
    '/analytics',
    '/bulk'
  ];
  
  return protectedPaths.some(protected => path.startsWith(protected));
}

/**
 * Check for suspicious User-Agent patterns
 */
function isSuspiciousUserAgent(userAgent) {
  const suspiciousPatterns = [
    /bot/i,
    /crawler/i,
    /spider/i,
    /scraper/i,
    /curl/i,
    /wget/i,
    /python/i,
    /^$/  // Empty user agent
  ];
  
  const legitBots = [
    /googlebot/i,
    /bingbot/i,
    /slackbot/i,
    /facebookexternalhit/i
  ];
  
  // Allow legitimate bots
  if (legitBots.some(pattern => pattern.test(userAgent))) {
    return false;
  }
  
  // Check for suspicious patterns
  return suspiciousPatterns.some(pattern => pattern.test(userAgent));
}

/**
 * Get header value (Apps Script limitation workaround)
 */
function getHeaderValue(e, headerName) {
  // Apps Script doesn't provide direct access to HTTP headers
  // This is a placeholder for header access
  // In practice, headers might need to be passed as parameters
  
  const paramName = headerName.toLowerCase().replace('-', '_');
  return e.parameter[paramName] || null;
}

/**
 * IP-based rate limiting
 */
function checkIPRateLimit(ipAddress, windowMinutes = 1, maxRequests = 100) {
  try {
    if (!ipAddress) return true;
    
    const key = `ip_rate_${ipAddress}_${windowMinutes}`;
    const cache = CacheService.getScriptCache();
    
    const current = cache.get(key);
    if (!current) {
      cache.put(key, '1', windowMinutes * 60);
      return true;
    }
    
    const count = parseInt(current);
    if (count >= maxRequests) {
      // Log suspicious activity
      console.warn(`Rate limit exceeded for IP: ${ipAddress}, requests: ${count}`);
      return false;
    }
    
    cache.put(key, String(count + 1), windowMinutes * 60);
    return true;
    
  } catch (error) {
    console.error('IP rate limit check error:', error);
    return true; // Allow on error
  }
}

/**
 * Geographic blocking (if needed)
 */
function isBlockedCountry(countryCode) {
  const blockedCountries = getSettingFromSheet('blocked_countries') || [];
  return blockedCountries.includes(countryCode);
}

/**
 * Content Security Policy helpers
 */
function getCSPHeader() {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "media-src 'self'",
    "form-action 'self'"
  ].join('; ');
}

/**
 * Log security events
 */
function logSecurityEvent(eventType, details) {
  const securityLog = {
    timestamp: new Date().toISOString(),
    type: eventType,
    details: details,
    severity: getSeverityLevel(eventType)
  };
  
  console.log('Security Event:', securityLog);
  
  // In production, you might want to store these in a separate sheet
  // for security monitoring and analysis
  
  return securityLog;
}

/**
 * Get severity level for security events
 */
function getSeverityLevel(eventType) {
  const severityMap = {
    'blocked_origin': 'medium',
    'rate_limit_exceeded': 'medium',
    'suspicious_user_agent': 'low',
    'invalid_api_key': 'high',
    'sql_injection_attempt': 'critical',
    'xss_attempt': 'high'
  };
  
  return severityMap[eventType] || 'low';
}