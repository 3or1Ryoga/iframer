# 🚀 Apply iFramer - Development Guide

## Overview

Apply iFramer is a high-performance iframe-based job application system with advanced auto-resize capabilities, cross-domain support, and comprehensive performance monitoring. This guide covers local development setup, architecture, and best practices.

## Table of Contents

- [Quick Start](#quick-start)
- [Architecture Overview](#architecture-overview)
- [Development Environment](#development-environment)
- [Docker Setup](#docker-setup)
- [Performance Testing](#performance-testing)
- [iframe Integration](#iframe-integration)
- [API Integration](#api-integration)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)

## Quick Start

### Prerequisites

- Node.js 18+ and npm 8+
- Docker and Docker Compose
- Git

### 1. Clone and Setup

```bash
# Clone repository
git clone <repository-url>
cd apply_iframer

# Run automated setup
./scripts/dev-setup.sh

# Or manual setup
npm run install:all
```

### 2. Environment Configuration

```bash
# Copy environment template
cp frontend/.env.example frontend/.env.local

# Edit with your configuration
nano frontend/.env.local
```

Required environment variables:

```env
# Google Apps Script API
GOOGLE_CREDENTIALS_BASE64=<base64-encoded-json>
NEXT_PUBLIC_GAS_API_URL=<your-gas-deployment-url>

# CORS and Domain Configuration
NEXT_PUBLIC_ALLOWED_ORIGINS=http://localhost:3000,https://localhost:3000
NEXT_PUBLIC_IFRAME_DOMAIN=http://localhost:3000

# Development Settings
NODE_ENV=development
PORT=3000
```

### 3. Start Development Server

```bash
# Option 1: Docker (Recommended)
npm run docker:up

# Option 2: Local development
npm run dev

# Access application
open http://localhost:3000
```

## Architecture Overview

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Parent Site   │────│   Apply iFramer  │────│  Google Apps    │
│                 │    │     (iframe)     │    │     Script      │
│  - Embeds iframe│    │  - Next.js App   │    │  - Form Handler │
│  - Receives msgs│    │  - Auto-resize   │    │  - Data Storage │
│  - Handles size │    │  - CORS enabled  │    │  - API Endpoint │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

### Core Components

1. **Frontend (Next.js)**
   - Responsive iframe-optimized UI
   - PostMessage communication
   - Auto-resize functionality
   - Form validation and submission

2. **iframe Communication Layer**
   - Height detection and reporting
   - Cross-domain message handling
   - Responsive breakpoint detection
   - Error handling and fallbacks

3. **Google Apps Script Integration**
   - Form data processing
   - Email notifications
   - Spreadsheet storage
   - API response handling

4. **Development Infrastructure**
   - Docker containerization
   - Nginx reverse proxy
   - Performance monitoring
   - CORS configuration

## Development Environment

### Directory Structure

```
apply_iframer/
├── frontend/                 # Next.js application
│   ├── src/
│   │   ├── app/             # Next.js 13+ app directory
│   │   ├── components/      # React components
│   │   └── lib/             # Utilities and helpers
│   ├── public/              # Static assets
│   ├── .env.local          # Environment variables
│   └── package.json        # Frontend dependencies
├── scripts/                 # Development and test scripts
│   ├── dev-setup.sh        # Automated development setup
│   ├── iframe-resize-demo.html  # iframe resize testing
│   ├── performance-test.js # Performance testing suite
│   └── test-iframe.html    # Basic iframe testing
├── nginx/                  # Nginx configuration
│   ├── nginx.conf          # Main nginx config
│   ├── cors.conf           # CORS settings
│   └── test-server.conf    # Test server config
├── docs/                   # Documentation
├── gas/                    # Google Apps Script code
├── docker-compose.yml      # Docker services
└── package.json           # Project-wide scripts
```

### Key Configuration Files

#### `frontend/.env.local`
```env
# Google Apps Script Configuration
GOOGLE_CREDENTIALS_BASE64=<encoded-service-account-json>
NEXT_PUBLIC_GAS_API_URL=https://script.google.com/macros/s/<script-id>/exec

# CORS and iframe Settings
NEXT_PUBLIC_ALLOWED_ORIGINS=http://localhost:3000,https://localhost:3000
NEXT_PUBLIC_IFRAME_DOMAIN=http://localhost:3000

# Security
NEXT_PUBLIC_CSP_REPORT_URI=/api/csp-report
NEXT_PUBLIC_FRAME_ANCESTORS='self'
```

#### `docker-compose.yml`
- **frontend**: Next.js development server with hot reload
- **nginx**: Reverse proxy with CORS headers
- **test-server**: Testing environment for multiple domains

## Docker Setup

### Services Architecture

```yaml
services:
  frontend:    # Next.js app (port 3000)
  nginx:       # Reverse proxy (port 8080)
  test-server: # Test environment (port 8081)
```

### Common Commands

```bash
# Start all services
docker-compose up -d

# Start with test server
docker-compose --profile testing up -d

# View logs
docker-compose logs -f [service-name]

# Rebuild containers
docker-compose build --no-cache

# Stop all services
docker-compose down

# Health check
curl http://localhost:8080/health
```

### Development Workflow

1. **Code Changes**: Modify files in `frontend/src/`
2. **Hot Reload**: Changes automatically reflect in browser
3. **Testing**: Use iframe demo pages for integration testing
4. **Performance**: Run performance tests regularly

## Performance Testing

### Comprehensive Test Suite

The project includes a robust performance testing framework:

```bash
# Run all performance tests
npm run test:performance

# Run Lighthouse CI
npm run test:lighthouse

# Generate detailed report
npm run perf:report

# Stress testing
npm run perf:stress
```

### Core Web Vitals Targets

| Metric | Target | Good | Needs Improvement |
|--------|--------|------|-------------------|
| FCP (First Contentful Paint) | < 1.8s | < 1.8s | 1.8s - 3.0s |
| LCP (Largest Contentful Paint) | < 2.5s | < 2.5s | 2.5s - 4.0s |
| FID (First Input Delay) | < 100ms | < 100ms | 100ms - 300ms |
| CLS (Cumulative Layout Shift) | < 0.1 | < 0.1 | 0.1 - 0.25 |

### Performance Monitoring

1. **Automated Testing**
   - Lighthouse CI integration
   - Puppeteer-based testing
   - Memory usage tracking
   - Network throttling simulation

2. **Real-time Metrics**
   - iframe resize performance
   - PostMessage latency
   - Bundle size monitoring
   - Runtime error tracking

3. **Test Scenarios**
   - Multi-domain loading
   - Responsive breakpoints
   - Stress testing (rapid operations)
   - Network conditions simulation

## iframe Integration

### Auto-Resize Implementation

The system implements sophisticated height detection and communication:

```javascript
// iframe content side (injected script)
function reportHeight() {
    const height = Math.max(
        document.body.scrollHeight,
        document.body.offsetHeight,
        document.documentElement.clientHeight,
        document.documentElement.scrollHeight,
        document.documentElement.offsetHeight
    );
    
    parent.postMessage({
        type: 'resize',
        height: height,
        timestamp: Date.now()
    }, '*');
}

// Parent site side
window.addEventListener('message', (event) => {
    if (event.data.type === 'resize') {
        iframe.style.height = event.data.height + 'px';
    }
});
```

### Integration Methods

1. **Basic Embedding**
   ```html
   <iframe 
     src="http://localhost:3000" 
     width="100%" 
     height="400"
     frameborder="0">
   </iframe>
   ```

2. **Advanced Integration**
   ```html
   <script src="iframe-resizer.js"></script>
   <iframe 
     src="http://localhost:3000" 
     width="100%" 
     data-auto-resize="true">
   </iframe>
   ```

3. **Cross-Domain Setup**
   - Configure CORS headers
   - Set allowed origins
   - Handle postMessage communication
   - Implement error fallbacks

### Testing iframe Integration

1. **Demo Pages**: Use `scripts/iframe-resize-demo.html`
2. **Multi-Domain**: Test different origins
3. **Responsive**: Verify breakpoint behavior
4. **Performance**: Monitor resize efficiency

## API Integration

### Google Apps Script Setup

1. **Create GAS Project**
   ```javascript
   // Code.gs
   function doPost(e) {
     // Handle form submission
     const data = JSON.parse(e.postData.contents);
     
     // Process and store data
     const sheet = SpreadsheetApp.openById('<sheet-id>');
     sheet.appendRow([data.name, data.email, new Date()]);
     
     return ContentService
       .createTextOutput(JSON.stringify({success: true}))
       .setMimeType(ContentService.MimeType.JSON);
   }
   ```

2. **Deploy as Web App**
   - Set execution as "Anyone"
   - Set access to "Anyone, even anonymous"
   - Copy deployment URL to `.env.local`

3. **Configure CORS**
   ```javascript
   function doOptions() {
     return ContentService
       .createTextOutput('')
       .setMimeType(ContentService.MimeType.TEXT)
       .setHeaders({
         'Access-Control-Allow-Origin': '*',
         'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
         'Access-Control-Allow-Headers': 'Content-Type'
       });
   }
   ```

### Form Submission Flow

```
User Input → Form Validation → API Request → GAS Processing → Response → UI Update
     ↓              ↓              ↓              ↓              ↓          ↓
  Required      Client-side    POST to GAS    Data Storage   Success/   User
   Fields      Validation      Web App       & Email Send    Error     Feedback
```

## Troubleshooting

### Common Issues

1. **iframe Not Loading**
   ```bash
   # Check CORS configuration
   curl -H "Origin: http://localhost:3000" http://localhost:8080

   # Verify environment variables
   cat frontend/.env.local

   # Check Docker logs
   docker-compose logs frontend
   ```

2. **Auto-resize Not Working**
   - Verify postMessage communication
   - Check parent domain configuration
   - Ensure iframe src matches allowed origins
   - Test with demo page: `scripts/iframe-resize-demo.html`

3. **Performance Issues**
   ```bash
   # Run performance diagnostics
   npm run test:performance
   
   # Check memory usage
   docker stats
   
   # Analyze bundle size
   npm run build && npx webpack-bundle-analyzer frontend/.next/static/js/*.js
   ```

4. **API Connection Issues**
   - Verify GAS deployment URL
   - Check CORS headers
   - Test API endpoint directly
   - Validate service account credentials

### Debug Tools

1. **Browser DevTools**
   - Network tab for API calls
   - Console for postMessage logs
   - Performance tab for metrics
   - Application tab for storage

2. **iframe Communication Debug**
   ```javascript
   // Add to parent page
   window.addEventListener('message', (e) => {
     console.log('Received message:', e.data, 'from:', e.origin);
   });
   ```

3. **Performance Monitoring**
   ```bash
   # Live performance monitoring
   npm run perf:monitor
   
   # Generate detailed report
   npm run perf:report --detailed
   ```

### Logging and Monitoring

```javascript
// Enhanced logging
const logger = {
  info: (msg, data) => console.log(`[INFO] ${msg}`, data),
  warn: (msg, data) => console.warn(`[WARN] ${msg}`, data),
  error: (msg, data) => console.error(`[ERROR] ${msg}`, data)
};

// Performance tracking
const startTime = performance.now();
// ... operation ...
const endTime = performance.now();
logger.info('Operation completed', { duration: endTime - startTime });
```

## Contributing

### Development Workflow

1. **Setup Development Environment**
   ```bash
   git clone <repo>
   ./scripts/dev-setup.sh
   ```

2. **Create Feature Branch**
   ```bash
   git checkout -b feature/amazing-feature
   ```

3. **Development Process**
   - Write code with comprehensive comments
   - Add/update tests for new functionality
   - Run performance tests regularly
   - Update documentation

4. **Testing Requirements**
   ```bash
   # Run all tests
   npm test
   
   # Performance benchmarks
   npm run test:performance
   
   # Cross-browser testing
   npm run test:browsers
   ```

5. **Code Quality**
   ```bash
   # Linting
   npm run lint
   
   # Type checking
   npm run type-check
   
   # Format code
   npm run format
   ```

### Code Standards

- **TypeScript**: Strict mode enabled
- **ESLint**: Next.js recommended config
- **Prettier**: Consistent formatting
- **Comments**: Comprehensive JSDoc
- **Testing**: Unit and integration tests
- **Performance**: Core Web Vitals compliance

### Pull Request Process

1. Ensure all tests pass
2. Update documentation
3. Add performance benchmarks
4. Request code review
5. Address feedback
6. Merge after approval

## Resources

### Documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [iframe Resizer Library](https://github.com/davidjbradshaw/iframe-resizer)
- [Google Apps Script](https://developers.google.com/apps-script)
- [Web Performance](https://web.dev/performance/)

### Tools
- [Lighthouse](https://developers.google.com/web/tools/lighthouse)
- [Puppeteer](https://pptr.dev/)
- [Docker](https://docs.docker.com/)
- [nginx](https://nginx.org/en/docs/)

### Performance Resources
- [Core Web Vitals](https://web.dev/vitals/)
- [Performance Budget](https://web.dev/performance-budgets/)
- [iframe Performance](https://web.dev/iframe/)

## Support

For questions, issues, or contributions:

- 📧 Email: [your-email@domain.com]
- 🐛 Issues: [GitHub Issues](https://github.com/your-org/apply-iframer/issues)
- 📖 Wiki: [GitHub Wiki](https://github.com/your-org/apply-iframer/wiki)
- 💬 Discussions: [GitHub Discussions](https://github.com/your-org/apply-iframer/discussions)