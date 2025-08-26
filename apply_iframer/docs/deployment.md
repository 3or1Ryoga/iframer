# 🚀 Apply iFramer - Deployment Guide

## Overview

This guide covers production deployment of the Apply iFramer system, including Vercel deployment, Google Apps Script setup, domain configuration, and monitoring.

## Table of Contents

- [Quick Deployment](#quick-deployment)
- [Vercel Deployment](#vercel-deployment)
- [Google Apps Script Setup](#google-apps-script-setup)
- [Domain & CORS Configuration](#domain--cors-configuration)
- [Environment Variables](#environment-variables)
- [Security Configuration](#security-configuration)
- [Performance Optimization](#performance-optimization)
- [Monitoring & Analytics](#monitoring--analytics)
- [Troubleshooting](#troubleshooting)

## Quick Deployment

### Prerequisites

- Vercel account
- Google Cloud Platform account
- Domain name (optional)
- SSL certificate (handled by Vercel)

### 1-Click Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-org/apply-iframer)

```bash
# Manual deployment
git clone <repository-url>
cd apply_iframer
npx vercel --prod
```

## Vercel Deployment

### Project Setup

1. **Connect Repository**
   ```bash
   # Install Vercel CLI
   npm i -g vercel

   # Login to Vercel
   vercel login

   # Initialize project
   vercel init
   ```

2. **Configure Build Settings**
   ```json
   // vercel.json
   {
     "version": 2,
     "builds": [
       {
         "src": "frontend/package.json",
         "use": "@vercel/next",
         "config": {
           "outputDirectory": "frontend/.next"
         }
       }
     ],
     "routes": [
       {
         "src": "/(.*)",
         "dest": "frontend/$1"
       }
     ],
     "headers": [
       {
         "source": "/(.*)",
         "headers": [
           {
             "key": "X-Frame-Options",
             "value": "SAMEORIGIN"
           },
           {
             "key": "X-Content-Type-Options",
             "value": "nosniff"
           },
           {
             "key": "Content-Security-Policy",
             "value": "frame-ancestors 'self' https://*.vercel.app https://your-domain.com;"
           }
         ]
       }
     ],
     "functions": {
       "frontend/pages/api/*.js": {
         "maxDuration": 10
       }
     }
   }
   ```

3. **Environment Variables**
   ```bash
   # Set production environment variables
   vercel env add GOOGLE_CREDENTIALS_BASE64 production
   vercel env add NEXT_PUBLIC_GAS_API_URL production
   vercel env add NEXT_PUBLIC_ALLOWED_ORIGINS production
   ```

### Build Configuration

1. **Next.js Config**
   ```javascript
   // frontend/next.config.js
   /** @type {import('next').NextConfig} */
   const nextConfig = {
     output: 'standalone',
     compress: true,
     poweredByHeader: false,
     
     async headers() {
       return [
         {
           source: '/(.*)',
           headers: [
             {
               key: 'X-Frame-Options',
               value: 'SAMEORIGIN',
             },
             {
               key: 'X-Content-Type-Options',
               value: 'nosniff',
             },
             {
               key: 'Referrer-Policy',
               value: 'strict-origin-when-cross-origin',
             },
           ],
         },
       ];
     },
     
     async rewrites() {
       return [
         {
           source: '/api/gas/:path*',
           destination: process.env.NEXT_PUBLIC_GAS_API_URL,
         },
       ];
     },
   };

   module.exports = nextConfig;
   ```

2. **Build Scripts**
   ```json
   // package.json
   {
     "scripts": {
       "build": "cd frontend && npm run build",
       "start": "cd frontend && npm run start",
       "deploy": "vercel --prod",
       "deploy:preview": "vercel"
     }
   }
   ```

### Deployment Process

```bash
# 1. Build and test locally
npm run build
npm run start

# 2. Deploy to preview
vercel

# 3. Deploy to production
vercel --prod

# 4. Set custom domain (optional)
vercel domains add your-domain.com
```

## Google Apps Script Setup

### 1. Create GAS Project

```javascript
// Code.gs - Main handler
function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function doOptions(e) {
  return createCORSResponse();
}

function handleRequest(e) {
  try {
    const method = e.parameter.method || 'GET';
    
    switch(method) {
      case 'POST':
        return handleFormSubmission(e);
      case 'GET':
        return handleGetRequest(e);
      default:
        return createErrorResponse('Method not allowed', 405);
    }
  } catch (error) {
    console.error('Error handling request:', error);
    return createErrorResponse('Internal server error', 500);
  }
}

function handleFormSubmission(e) {
  const data = JSON.parse(e.postData.contents);
  
  // Validate required fields
  if (!data.name || !data.email) {
    return createErrorResponse('Missing required fields', 400);
  }
  
  // Store in spreadsheet
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const timestamp = new Date();
  
  sheet.appendRow([
    timestamp,
    data.name,
    data.email,
    data.phone || '',
    data.position || '',
    data.experience || '',
    data.coverLetter || '',
    data.resumeUrl || '',
    data.source || 'iframe'
  ]);
  
  // Send notification email
  sendNotificationEmail(data);
  
  return createSuccessResponse({
    id: Utilities.getUuid(),
    timestamp: timestamp.toISOString(),
    status: 'submitted'
  });
}

function sendNotificationEmail(data) {
  const subject = `New Job Application: ${data.name}`;
  const body = `
    New job application received:
    
    Name: ${data.name}
    Email: ${data.email}
    Position: ${data.position}
    
    Application submitted via iframe form.
    
    View full details in the spreadsheet:
    ${SPREADSHEET_URL}
  `;
  
  GmailApp.sendEmail(
    NOTIFICATION_EMAIL,
    subject,
    body
  );
}

function createSuccessResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify({
      success: true,
      data: data
    }))
    .setMimeType(ContentService.MimeType.JSON)
    .setHeaders(getCORSHeaders());
}

function createErrorResponse(message, code = 400) {
  return ContentService
    .createTextOutput(JSON.stringify({
      success: false,
      error: message,
      code: code
    }))
    .setMimeType(ContentService.MimeType.JSON)
    .setHeaders(getCORSHeaders());
}

function createCORSResponse() {
  return ContentService
    .createTextOutput('')
    .setMimeType(ContentService.MimeType.TEXT)
    .setHeaders(getCORSHeaders());
}

function getCORSHeaders() {
  return {
    'Access-Control-Allow-Origin': getAllowedOrigins(),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400'
  };
}

function getAllowedOrigins() {
  const allowedOrigins = [
    'https://your-app.vercel.app',
    'https://your-domain.com',
    'http://localhost:3000' // Remove in production
  ];
  
  return allowedOrigins.join(', ');
}
```

### 2. Configuration Script

```javascript
// Config.gs - Configuration constants
const SPREADSHEET_ID = 'your-spreadsheet-id';
const SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/your-spreadsheet-id';
const NOTIFICATION_EMAIL = 'notifications@your-domain.com';

// Optional: Environment-specific configs
const CONFIG = {
  production: {
    allowedOrigins: [
      'https://your-app.vercel.app',
      'https://your-domain.com'
    ],
    spreadsheetId: 'prod-spreadsheet-id'
  },
  development: {
    allowedOrigins: [
      'http://localhost:3000',
      'http://localhost:8080'
    ],
    spreadsheetId: 'dev-spreadsheet-id'
  }
};

function getConfig() {
  const env = PropertiesService.getScriptProperties().getProperty('ENVIRONMENT') || 'production';
  return CONFIG[env];
}
```

### 3. Deploy GAS Project

```bash
# Using clasp (Google's CLI tool)
npm install -g @google/clasp

# Enable Apps Script API
# https://script.google.com/home/usersettings

# Login
clasp login

# Create new project
clasp create "Apply iFramer API"

# Deploy
clasp push
clasp deploy --description "Production deployment"
```

### 4. Web App Deployment

1. **Open Apps Script Project**
2. **Deploy → New Deployment**
3. **Type: Web app**
4. **Execute as: Me**
5. **Who has access: Anyone**
6. **Copy Web App URL**

## Domain & CORS Configuration

### Custom Domain Setup

1. **Vercel Domain Configuration**
   ```bash
   # Add custom domain
   vercel domains add your-domain.com
   vercel domains add www.your-domain.com
   
   # Verify DNS configuration
   vercel domains inspect your-domain.com
   ```

2. **DNS Configuration**
   ```
   # A Records
   @ → 76.76.19.61
   www → 76.76.19.61
   
   # Or CNAME (recommended)
   www → cname.vercel-dns.com
   ```

### CORS Configuration

1. **Vercel Headers**
   ```json
   // vercel.json
   {
     "headers": [
       {
         "source": "/(.*)",
         "headers": [
           {
             "key": "Access-Control-Allow-Origin",
             "value": "https://your-domain.com, https://partner-site.com"
           },
           {
             "key": "Access-Control-Allow-Methods",
             "value": "GET, POST, OPTIONS"
           },
           {
             "key": "Access-Control-Allow-Headers",
             "value": "Content-Type, Authorization"
           }
         ]
       }
     ]
   }
   ```

2. **Environment-based Origins**
   ```javascript
   // frontend/src/lib/cors.js
   export function getAllowedOrigins() {
     const production = [
       'https://your-domain.com',
       'https://www.your-domain.com',
       'https://partner-site.com'
     ];
     
     const development = [
       'http://localhost:3000',
       'http://localhost:8080',
       'http://127.0.0.1:3000'
     ];
     
     return process.env.NODE_ENV === 'production' ? production : development;
   }
   ```

## Environment Variables

### Production Environment Variables

```bash
# Vercel Environment Variables
GOOGLE_CREDENTIALS_BASE64=<base64-encoded-service-account-json>
NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/<script-id>/exec
NEXT_PUBLIC_ALLOWED_ORIGINS=https://your-domain.com,https://partner-site.com
NEXT_PUBLIC_IFRAME_DOMAIN=https://your-domain.com
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1

# Security
NEXT_PUBLIC_CSP_REPORT_URI=/api/csp-report
NEXT_PUBLIC_FRAME_ANCESTORS='self' https://your-domain.com https://partner-site.com
```

### Secrets Management

```bash
# Using Vercel CLI
vercel env add GOOGLE_CREDENTIALS_BASE64 production < credentials.base64

# Using Vercel Dashboard
# Project Settings → Environment Variables
```

## Security Configuration

### Content Security Policy

```javascript
// frontend/src/middleware.js
import { NextResponse } from 'next/server';

export function middleware(request) {
  const response = NextResponse.next();
  
  // Security headers
  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://script.google.com",
      "frame-ancestors 'self' https://your-domain.com https://partner-site.com",
    ].join('; ')
  );
  
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  return response;
}

export const config = {
  matcher: '/((?!api|_next/static|_next/image|favicon.ico).*)',
};
```

### iframe Embedding Security

```javascript
// frontend/src/components/SecurityProvider.js
'use client';

import { useEffect } from 'react';

export function SecurityProvider({ children }) {
  useEffect(() => {
    // Prevent clickjacking
    if (window.top !== window.self) {
      const allowedParents = process.env.NEXT_PUBLIC_ALLOWED_ORIGINS?.split(',') || [];
      const parentOrigin = document.referrer;
      
      if (!allowedParents.some(origin => parentOrigin.startsWith(origin))) {
        console.warn('Iframe loaded from unauthorized origin:', parentOrigin);
        // Could redirect or display warning
      }
    }
    
    // Communication setup
    const handleMessage = (event) => {
      const allowedOrigins = process.env.NEXT_PUBLIC_ALLOWED_ORIGINS?.split(',') || [];
      if (!allowedOrigins.includes(event.origin)) {
        console.warn('Message from unauthorized origin:', event.origin);
        return;
      }
      
      // Handle authorized messages
      if (event.data.type === 'ping') {
        event.source.postMessage({ type: 'pong' }, event.origin);
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);
  
  return <>{children}</>;
}
```

## Performance Optimization

### Build Optimization

```javascript
// frontend/next.config.js
const nextConfig = {
  // Enable compression
  compress: true,
  
  // Optimize images
  images: {
    domains: ['your-domain.com'],
    formats: ['image/avif', 'image/webp'],
  },
  
  // Bundle analyzer
  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
      config.plugins.push(
        new BundleAnalyzerPlugin({
          analyzerMode: 'static',
          openAnalyzer: false,
        })
      );
    }
    return config;
  },
  
  // Experimental features
  experimental: {
    optimizeCss: true,
    scrollRestoration: true,
  },
};
```

### CDN Configuration

```json
// vercel.json
{
  "routes": [
    {
      "src": "/static/(.*)",
      "headers": {
        "cache-control": "public, max-age=31536000, immutable"
      }
    },
    {
      "src": "/(.*\\.(css|js|png|jpg|jpeg|gif|ico|svg|woff|woff2))",
      "headers": {
        "cache-control": "public, max-age=31536000, immutable"
      }
    }
  ]
}
```

### Runtime Optimization

```javascript
// frontend/src/components/PerformanceMonitor.js
'use client';

import { useEffect } from 'react';

export function PerformanceMonitor() {
  useEffect(() => {
    // Core Web Vitals monitoring
    const sendVitals = (metric) => {
      // Send to analytics service
      fetch('/api/analytics/vitals', {
        method: 'POST',
        body: JSON.stringify(metric),
        headers: { 'Content-Type': 'application/json' }
      });
    };
    
    // Measure iframe performance
    const measureIframePerformance = () => {
      const startTime = performance.now();
      
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          if (entry.name.includes('iframe')) {
            sendVitals({
              name: 'iframe-load-time',
              value: entry.duration,
              timestamp: Date.now()
            });
          }
        });
      });
      
      observer.observe({ entryTypes: ['navigation', 'resource'] });
    };
    
    measureIframePerformance();
  }, []);
  
  return null;
}
```

## Monitoring & Analytics

### Application Monitoring

```javascript
// frontend/src/lib/monitoring.js
export class ApplicationMonitor {
  constructor() {
    this.errorCount = 0;
    this.performanceMetrics = [];
    this.setupErrorTracking();
    this.setupPerformanceTracking();
  }
  
  setupErrorTracking() {
    window.addEventListener('error', (event) => {
      this.reportError({
        type: 'javascript-error',
        message: event.message,
        filename: event.filename,
        line: event.lineno,
        column: event.colno,
        stack: event.error?.stack,
        timestamp: Date.now(),
        url: window.location.href
      });
    });
    
    window.addEventListener('unhandledrejection', (event) => {
      this.reportError({
        type: 'unhandled-promise-rejection',
        message: event.reason?.message || 'Unhandled promise rejection',
        stack: event.reason?.stack,
        timestamp: Date.now(),
        url: window.location.href
      });
    });
  }
  
  setupPerformanceTracking() {
    // Core Web Vitals
    import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
      getCLS(this.sendToAnalytics);
      getFID(this.sendToAnalytics);
      getFCP(this.sendToAnalytics);
      getLCP(this.sendToAnalytics);
      getTTFB(this.sendToAnalytics);
    });
  }
  
  sendToAnalytics = (metric) => {
    fetch('/api/analytics', {
      method: 'POST',
      body: JSON.stringify(metric),
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
  reportError(error) {
    this.errorCount++;
    console.error('Application Error:', error);
    
    fetch('/api/errors', {
      method: 'POST',
      body: JSON.stringify(error),
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
```

### Health Checks

```javascript
// frontend/src/pages/api/health.js
export default function handler(req, res) {
  const healthcheck = {
    uptime: process.uptime(),
    timestamp: Date.now(),
    status: 'OK',
    checks: {
      database: 'OK', // If using database
      external_services: {
        google_apps_script: checkGASHealth(),
      },
      memory: {
        used: process.memoryUsage().heapUsed,
        total: process.memoryUsage().heapTotal,
      }
    }
  };
  
  res.status(200).json(healthcheck);
}

async function checkGASHealth() {
  try {
    const response = await fetch(process.env.NEXT_PUBLIC_GAS_API_URL, {
      method: 'GET',
      timeout: 5000
    });
    return response.ok ? 'OK' : 'ERROR';
  } catch {
    return 'ERROR';
  }
}
```

## Troubleshooting

### Common Deployment Issues

1. **Build Failures**
   ```bash
   # Check build logs
   vercel logs <deployment-url>
   
   # Local build test
   npm run build
   
   # Check dependencies
   npm audit
   npm outdated
   ```

2. **Environment Variable Issues**
   ```bash
   # List current environment variables
   vercel env ls
   
   # Add missing variables
   vercel env add VARIABLE_NAME production
   
   # Test locally with production env
   vercel env pull .env.local
   ```

3. **CORS Issues**
   ```javascript
   // Test CORS
   fetch('https://your-app.vercel.app', {
     method: 'GET',
     headers: {
       'Origin': 'https://your-domain.com'
     }
   })
   .then(response => console.log('CORS OK'))
   .catch(error => console.error('CORS Error:', error));
   ```

4. **GAS Integration Issues**
   ```javascript
   // Test GAS endpoint
   const testGAS = async () => {
     const response = await fetch(process.env.NEXT_PUBLIC_GAS_API_URL, {
       method: 'POST',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({ test: true })
     });
     
     console.log('GAS Response:', await response.json());
   };
   ```

### Performance Issues

1. **Slow Load Times**
   - Check bundle size: `npm run build && npm run analyze`
   - Optimize images: Use Next.js Image component
   - Enable Vercel Analytics
   - Review Core Web Vitals metrics

2. **Memory Issues**
   - Monitor with Vercel Functions dashboard
   - Profile with browser DevTools
   - Check for memory leaks in iframe communication

3. **iframe Performance**
   - Minimize postMessage frequency
   - Optimize iframe content loading
   - Use requestAnimationFrame for smooth resizing

### Monitoring Tools

1. **Vercel Analytics**
   ```bash
   npm i @vercel/analytics
   ```
   
   ```javascript
   // pages/_app.js
   import { Analytics } from '@vercel/analytics/react';
   
   export default function App({ Component, pageProps }) {
     return (
       <>
         <Component {...pageProps} />
         <Analytics />
       </>
     );
   }
   ```

2. **Custom Monitoring**
   ```javascript
   // Setup monitoring dashboard
   const monitoring = {
     errors: [],
     performance: [],
     usage: []
   };
   
   // Real-time monitoring
   setInterval(() => {
     const stats = {
       memory: performance.memory,
       timing: performance.timing,
       timestamp: Date.now()
     };
     
     monitoring.performance.push(stats);
     
     // Send to monitoring service
     if (monitoring.performance.length > 100) {
       sendToMonitoring(monitoring);
       monitoring.performance = [];
     }
   }, 60000);
   ```

## Rollback Strategy

### Quick Rollback

```bash
# Rollback to previous deployment
vercel rollback <deployment-url>

# Or promote specific deployment
vercel promote <deployment-url>
```

### Staged Deployment

```bash
# Deploy to preview first
vercel

# Test preview deployment
npm run test:e2e -- --baseUrl=<preview-url>

# Promote to production if tests pass
vercel promote <preview-url>
```

## Security Checklist

- [ ] HTTPS enabled
- [ ] CSP headers configured
- [ ] X-Frame-Options set appropriately
- [ ] CORS origins restricted
- [ ] Environment variables secured
- [ ] Error messages don't leak sensitive info
- [ ] Rate limiting implemented
- [ ] Input validation enabled
- [ ] Regular security updates

## Performance Checklist

- [ ] Core Web Vitals targets met
- [ ] Bundle size optimized
- [ ] Images optimized
- [ ] CDN caching configured
- [ ] Compression enabled
- [ ] Dead code eliminated
- [ ] Critical CSS inlined
- [ ] Monitoring implemented

---

## Support Resources

- 📚 [Vercel Documentation](https://vercel.com/docs)
- 🔧 [Next.js Deployment](https://nextjs.org/docs/deployment)
- 📊 [Google Apps Script](https://developers.google.com/apps-script)
- 🚀 [Performance Best Practices](https://web.dev/fast/)

For deployment issues or questions, check our troubleshooting guide or create an issue in the repository.