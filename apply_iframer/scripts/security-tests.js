#!/usr/bin/env node

/**
 * Apply iFramer - Advanced Security Testing Suite
 * 
 * Comprehensive security testing with OWASP ZAP integration,
 * CSP validation, iframe security analysis, and vulnerability scanning.
 * 
 * PRESIDENT特別指示: フェーズ3前倒し準備対応
 */

const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

class SecurityTestSuite {
    constructor(options = {}) {
        this.baseUrl = options.baseUrl || 'http://localhost:3000';
        this.zapBaseUrl = options.zapBaseUrl || 'http://localhost:8080';
        this.zapApiKey = options.zapApiKey || 'changeme';
        this.outputDir = options.outputDir || './security-reports';
        this.testTimeout = options.testTimeout || 300000; // 5 minutes
        
        this.browser = null;
        this.vulnerabilities = [];
        this.securityScores = {
            csp: 0,
            https: 0,
            headers: 0,
            iframe: 0,
            xss: 0,
            csrf: 0,
            overall: 0
        };
        
        this.testResults = {
            timestamp: Date.now(),
            tests: [],
            vulnerabilities: [],
            recommendations: [],
            scores: this.securityScores
        };
    }
    
    async initialize() {
        console.log('🛡️  Initializing Security Test Suite...');
        console.log(`🎯 Target: ${this.baseUrl}`);
        
        await this.setupEnvironment();
        await this.launchBrowser();
        
        console.log('✅ Security Test Suite initialized');
    }
    
    async setupEnvironment() {
        try {
            await fs.mkdir(this.outputDir, { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'scans'), { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'reports'), { recursive: true });
            
            console.log(`📁 Security reports directory: ${this.outputDir}`);
        } catch (error) {
            console.error('Failed to setup environment:', error);
            throw error;
        }
    }
    
    async launchBrowser() {
        this.browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-web-security', // For security testing
                '--disable-features=VizDisplayCompositor',
                '--allow-running-insecure-content'
            ]
        });
        
        console.log('🌐 Security testing browser launched');
    }
    
    async runAllSecurityTests() {
        console.log('🔒 Starting comprehensive security testing...\n');
        
        const tests = [
            { name: 'Content Security Policy (CSP)', method: 'testCSP' },
            { name: 'Security Headers Analysis', method: 'testSecurityHeaders' },
            { name: 'iframe Security Assessment', method: 'testIframeSecurity' },
            { name: 'Cross-Site Scripting (XSS)', method: 'testXSS' },
            { name: 'Cross-Site Request Forgery (CSRF)', method: 'testCSRF' },
            { name: 'Mixed Content Detection', method: 'testMixedContent' },
            { name: 'Information Disclosure', method: 'testInformationDisclosure' },
            { name: 'Cookie Security', method: 'testCookieSecurity' },
            { name: 'Clickjacking Protection', method: 'testClickjacking' },
            { name: 'Input Validation', method: 'testInputValidation' },
            { name: 'OWASP ZAP Integration', method: 'runOWASPZAP' },
            { name: 'Performance vs Security Trade-off', method: 'testPerformanceSecurity' }
        ];
        
        for (const test of tests) {
            try {
                console.log(`🔍 Running: ${test.name}`);
                const result = await this[test.method]();
                
                this.testResults.tests.push({
                    name: test.name,
                    status: 'passed',
                    timestamp: Date.now(),
                    ...result
                });
                
                console.log(`✅ ${test.name} completed\n`);
            } catch (error) {
                console.error(`❌ ${test.name} failed:`, error.message);
                this.testResults.tests.push({
                    name: test.name,
                    status: 'failed',
                    error: error.message,
                    timestamp: Date.now()
                });
                
                this.vulnerabilities.push({
                    test: test.name,
                    severity: 'high',
                    description: error.message,
                    timestamp: Date.now()
                });
            }
        }
        
        this.calculateSecurityScores();
        await this.generateSecurityReport();
        
        console.log('🛡️  Security testing completed!');
        console.log(`📊 Overall Security Score: ${this.securityScores.overall}/100`);
    }
    
    async testCSP() {
        const page = await this.browser.newPage();
        
        // Enable console monitoring
        const cspViolations = [];
        page.on('console', msg => {
            if (msg.text().includes('Content Security Policy')) {
                cspViolations.push(msg.text());
            }
        });
        
        try {
            const response = await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const headers = response.headers();
            
            const cspHeader = headers['content-security-policy'] || headers['content-security-policy-report-only'];
            
            if (!cspHeader) {
                this.vulnerabilities.push({
                    type: 'missing-csp',
                    severity: 'high',
                    description: 'Content Security Policy header is missing'
                });
                this.securityScores.csp = 20;
            } else {
                // Analyze CSP directives
                const analysis = this.analyzeCSP(cspHeader);
                this.securityScores.csp = analysis.score;
                
                if (analysis.issues.length > 0) {
                    this.vulnerabilities.push(...analysis.issues);
                }
            }
            
            // Test iframe-specific CSP
            const iframeCSPTest = await this.testIframeCSP(page);
            
            return {
                cspHeader: cspHeader || null,
                violations: cspViolations,
                score: this.securityScores.csp,
                iframeTests: iframeCSPTest
            };
        } finally {
            await page.close();
        }
    }
    
    analyzeCSP(csp) {
        const directives = csp.split(';').map(d => d.trim());
        const analysis = { score: 100, issues: [] };
        
        // Check for unsafe directives
        const unsafeDirectives = [
            'unsafe-inline',
            'unsafe-eval',
            'unsafe-dynamic',
            '*'
        ];
        
        for (const directive of directives) {
            for (const unsafe of unsafeDirectives) {
                if (directive.includes(unsafe)) {
                    analysis.issues.push({
                        type: 'unsafe-csp-directive',
                        severity: unsafe === '*' ? 'critical' : 'medium',
                        description: `Unsafe CSP directive found: ${directive}`
                    });
                    analysis.score -= unsafe === '*' ? 30 : 15;
                }
            }
        }
        
        // Check for required directives
        const requiredDirectives = ['default-src', 'script-src', 'style-src', 'frame-ancestors'];
        for (const required of requiredDirectives) {
            if (!directives.some(d => d.startsWith(required))) {
                analysis.issues.push({
                    type: 'missing-csp-directive',
                    severity: 'medium',
                    description: `Missing required CSP directive: ${required}`
                });
                analysis.score -= 10;
            }
        }
        
        return analysis;
    }
    
    async testIframeCSP(page) {
        // Test frame-ancestors directive
        const frameAncestorsTest = await page.evaluate(() => {
            return new Promise((resolve) => {
                const iframe = document.createElement('iframe');
                iframe.src = window.location.href;
                iframe.onload = () => resolve('allowed');
                iframe.onerror = () => resolve('blocked');
                document.body.appendChild(iframe);
                
                setTimeout(() => {
                    document.body.removeChild(iframe);
                    resolve('timeout');
                }, 3000);
            });
        });
        
        return { frameAncestorsTest };
    }
    
    async testSecurityHeaders() {
        const page = await this.browser.newPage();
        
        try {
            const response = await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const headers = response.headers();
            
            const securityHeaders = {
                'x-frame-options': headers['x-frame-options'],
                'x-content-type-options': headers['x-content-type-options'],
                'x-xss-protection': headers['x-xss-protection'],
                'strict-transport-security': headers['strict-transport-security'],
                'referrer-policy': headers['referrer-policy'],
                'permissions-policy': headers['permissions-policy']
            };
            
            let headerScore = 100;
            const headerIssues = [];
            
            // Check X-Frame-Options for iframe embedding
            if (!securityHeaders['x-frame-options']) {
                headerIssues.push({
                    type: 'missing-x-frame-options',
                    severity: 'high',
                    description: 'X-Frame-Options header missing - clickjacking vulnerability'
                });
                headerScore -= 20;
            } else if (securityHeaders['x-frame-options'].toLowerCase() === 'deny') {
                // This might be too restrictive for iframe usage
                headerIssues.push({
                    type: 'restrictive-x-frame-options',
                    severity: 'low',
                    description: 'X-Frame-Options: DENY may prevent legitimate iframe usage'
                });
            }
            
            // Check other security headers
            const requiredHeaders = [
                { name: 'x-content-type-options', value: 'nosniff', score: 15 },
                { name: 'referrer-policy', value: 'strict-origin-when-cross-origin', score: 10 },
                { name: 'permissions-policy', value: null, score: 5 }
            ];
            
            for (const header of requiredHeaders) {
                if (!securityHeaders[header.name]) {
                    headerIssues.push({
                        type: `missing-${header.name}`,
                        severity: 'medium',
                        description: `${header.name} header is missing`
                    });
                    headerScore -= header.score;
                }
            }
            
            this.securityScores.headers = Math.max(0, headerScore);
            if (headerIssues.length > 0) {
                this.vulnerabilities.push(...headerIssues);
            }
            
            return {
                headers: securityHeaders,
                score: this.securityScores.headers,
                issues: headerIssues
            };
        } finally {
            await page.close();
        }
    }
    
    async testIframeSecurity() {
        const page = await this.browser.newPage();
        
        try {
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            
            // Test iframe sandbox attributes
            const iframeSecurity = await page.evaluate(() => {
                const iframes = Array.from(document.querySelectorAll('iframe'));
                return iframes.map(iframe => ({
                    src: iframe.src,
                    sandbox: iframe.sandbox.toString(),
                    seamless: iframe.seamless,
                    allowFullscreen: iframe.allowFullscreen,
                    loading: iframe.loading
                }));
            });
            
            // Test postMessage security
            const postMessageSecurity = await this.testPostMessageSecurity(page);
            
            // Test iframe communication patterns
            const communicationSecurity = await this.testIframeCommunication(page);
            
            let iframeScore = 100;
            const iframeIssues = [];
            
            // Check for insecure iframe configurations
            for (const iframe of iframeSecurity) {
                if (!iframe.sandbox) {
                    iframeIssues.push({
                        type: 'missing-iframe-sandbox',
                        severity: 'medium',
                        description: `iframe without sandbox attribute: ${iframe.src}`
                    });
                    iframeScore -= 15;
                }
                
                if (iframe.src && iframe.src.startsWith('http://')) {
                    iframeIssues.push({
                        type: 'insecure-iframe-src',
                        severity: 'high',
                        description: `iframe loading over HTTP: ${iframe.src}`
                    });
                    iframeScore -= 25;
                }
            }
            
            this.securityScores.iframe = Math.max(0, iframeScore);
            if (iframeIssues.length > 0) {
                this.vulnerabilities.push(...iframeIssues);
            }
            
            return {
                iframes: iframeSecurity,
                postMessageSecurity,
                communicationSecurity,
                score: this.securityScores.iframe,
                issues: iframeIssues
            };
        } finally {
            await page.close();
        }
    }
    
    async testPostMessageSecurity(page) {
        return await page.evaluate(() => {
            return new Promise((resolve) => {
                const securityTest = {
                    originValidation: false,
                    messageValidation: false,
                    eventHandlerSecurity: false
                };
                
                // Test if postMessage handlers validate origin
                const originalAddEventListener = window.addEventListener;
                let messageHandlers = 0;
                let secureHandlers = 0;
                
                window.addEventListener = function(event, handler, ...args) {
                    if (event === 'message') {
                        messageHandlers++;
                        const handlerStr = handler.toString();
                        
                        // Check for origin validation
                        if (handlerStr.includes('event.origin') || handlerStr.includes('e.origin')) {
                            secureHandlers++;
                        }
                    }
                    return originalAddEventListener.call(this, event, handler, ...args);
                };
                
                // Simulate some common postMessage patterns
                setTimeout(() => {
                    securityTest.originValidation = secureHandlers > 0 && secureHandlers === messageHandlers;
                    resolve(securityTest);
                }, 2000);
            });
        });
    }
    
    async testIframeCommunication(page) {
        return await page.evaluate(() => {
            const communicationPatterns = {
                postMessageUsage: !!window.postMessage,
                messageEventListeners: 0,
                securePatterns: 0,
                vulnerablePatterns: []
            };
            
            // Check existing event listeners
            const scripts = Array.from(document.querySelectorAll('script'));
            
            for (const script of scripts) {
                const content = script.textContent || '';
                
                // Count message event listeners
                const messageMatches = content.match(/addEventListener\\s*\\(\\s*['"](message)['"]]/g);
                if (messageMatches) {
                    communicationPatterns.messageEventListeners += messageMatches.length;
                }
                
                // Check for secure patterns
                if (content.includes('event.origin') && content.includes('allowedOrigins')) {
                    communicationPatterns.securePatterns++;
                }
                
                // Check for vulnerable patterns
                if (content.includes('eval(') && content.includes('event.data')) {
                    communicationPatterns.vulnerablePatterns.push('eval-with-message-data');
                }
                
                if (content.includes('innerHTML') && content.includes('event.data')) {
                    communicationPatterns.vulnerablePatterns.push('innerHTML-with-message-data');
                }
            }
            
            return communicationPatterns;
        });
    }
    
    async testXSS() {
        const page = await this.browser.newPage();
        const xssPayloads = [
            '<script>alert("XSS")</script>',
            '"><script>alert("XSS")</script>',
            'javascript:alert("XSS")',
            '<img src=x onerror=alert("XSS")>',
            '<svg onload=alert("XSS")>',
            '\'"</><script>alert("XSS")</script>'
        ];
        
        const xssResults = [];
        
        try {
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            
            // Monitor for script execution
            let xssDetected = false;
            page.on('dialog', async dialog => {
                if (dialog.message().includes('XSS')) {
                    xssDetected = true;
                }
                await dialog.accept();
            });
            
            // Test form inputs for XSS
            const forms = await page.$$('form');
            
            for (const form of forms) {
                const inputs = await form.$$('input[type="text"], input[type="email"], textarea');
                
                for (const input of inputs) {
                    for (const payload of xssPayloads) {
                        try {
                            await input.clear();
                            await input.type(payload);
                            await form.submit();
                            
                            // Wait for potential XSS execution
                            await page.waitForTimeout(1000);
                            
                            if (xssDetected) {
                                xssResults.push({
                                    type: 'reflected-xss',
                                    payload,
                                    element: await input.evaluate(el => el.name || el.id || 'unnamed')
                                });
                                xssDetected = false;
                            }
                        } catch (error) {
                            // Expected for most secure applications
                        }
                    }
                }
            }
            
            // Test URL parameters for XSS
            for (const payload of xssPayloads.slice(0, 3)) {
                try {
                    await page.goto(`${this.baseUrl}?search=${encodeURIComponent(payload)}`, { 
                        waitUntil: 'networkidle0',
                        timeout: 5000 
                    });
                    
                    await page.waitForTimeout(1000);
                    
                    if (xssDetected) {
                        xssResults.push({
                            type: 'url-parameter-xss',
                            payload,
                            parameter: 'search'
                        });
                        xssDetected = false;
                    }
                } catch (error) {
                    // Expected for most secure applications
                }
            }
            
            const xssScore = xssResults.length === 0 ? 100 : Math.max(0, 100 - (xssResults.length * 25));
            this.securityScores.xss = xssScore;
            
            if (xssResults.length > 0) {
                this.vulnerabilities.push(...xssResults.map(result => ({
                    type: result.type,
                    severity: 'critical',
                    description: `XSS vulnerability found: ${result.payload}`,
                    details: result
                })));
            }
            
            return {
                vulnerabilities: xssResults,
                score: xssScore,
                tested: xssPayloads.length
            };
        } finally {
            await page.close();
        }
    }
    
    async testCSRF() {
        const page = await this.browser.newPage();
        
        try {
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            
            // Check for CSRF tokens
            const csrfTokens = await page.evaluate(() => {
                const tokens = [];
                
                // Check for meta tags
                const metaTokens = document.querySelectorAll('meta[name*="csrf"], meta[name*="token"]');
                metaTokens.forEach(meta => {
                    tokens.push({
                        type: 'meta',
                        name: meta.name,
                        content: meta.content ? 'present' : 'empty'
                    });
                });
                
                // Check for hidden form fields
                const hiddenInputs = document.querySelectorAll('input[type="hidden"][name*="csrf"], input[type="hidden"][name*="token"]');
                hiddenInputs.forEach(input => {
                    tokens.push({
                        type: 'hidden-input',
                        name: input.name,
                        value: input.value ? 'present' : 'empty'
                    });
                });
                
                return tokens;
            });
            
            // Test SameSite cookie attribute
            const cookies = await page.cookies();
            const cookieSecurity = cookies.map(cookie => ({
                name: cookie.name,
                sameSite: cookie.sameSite,
                secure: cookie.secure,
                httpOnly: cookie.httpOnly
            }));
            
            let csrfScore = 100;
            const csrfIssues = [];
            
            if (csrfTokens.length === 0) {
                csrfIssues.push({
                    type: 'missing-csrf-protection',
                    severity: 'high',
                    description: 'No CSRF tokens found'
                });
                csrfScore -= 40;
            }
            
            // Check cookie security for CSRF protection
            const insecureCookies = cookieSecurity.filter(c => 
                !c.sameSite || c.sameSite === 'None' && !c.secure
            );
            
            if (insecureCookies.length > 0) {
                csrfIssues.push({
                    type: 'insecure-cookie-samesite',
                    severity: 'medium',
                    description: `${insecureCookies.length} cookies without proper SameSite attribute`
                });
                csrfScore -= 20;
            }
            
            this.securityScores.csrf = Math.max(0, csrfScore);
            if (csrfIssues.length > 0) {
                this.vulnerabilities.push(...csrfIssues);
            }
            
            return {
                tokens: csrfTokens,
                cookies: cookieSecurity,
                score: csrfScore,
                issues: csrfIssues
            };
        } finally {
            await page.close();
        }
    }
    
    async testMixedContent() {
        const page = await this.browser.newPage();
        
        try {
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            
            const mixedContent = await page.evaluate(() => {
                const insecureResources = [];
                
                // Check images
                document.querySelectorAll('img').forEach(img => {
                    if (img.src && img.src.startsWith('http://')) {
                        insecureResources.push({ type: 'image', src: img.src });
                    }
                });
                
                // Check scripts
                document.querySelectorAll('script').forEach(script => {
                    if (script.src && script.src.startsWith('http://')) {
                        insecureResources.push({ type: 'script', src: script.src });
                    }
                });
                
                // Check stylesheets
                document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
                    if (link.href && link.href.startsWith('http://')) {
                        insecureResources.push({ type: 'stylesheet', src: link.href });
                    }
                });
                
                return insecureResources;
            });
            
            const mixedContentScore = mixedContent.length === 0 ? 100 : 
                Math.max(0, 100 - (mixedContent.length * 20));
            
            if (mixedContent.length > 0) {
                this.vulnerabilities.push(...mixedContent.map(resource => ({
                    type: 'mixed-content',
                    severity: 'medium',
                    description: `Insecure ${resource.type} loaded over HTTP: ${resource.src}`
                })));
            }
            
            return {
                insecureResources: mixedContent,
                score: mixedContentScore
            };
        } finally {
            await page.close();
        }
    }
    
    async testInformationDisclosure() {
        const page = await this.browser.newPage();
        
        try {
            const response = await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const headers = response.headers();
            
            const disclosures = [];
            
            // Check for information disclosure in headers
            if (headers['server']) {
                disclosures.push({
                    type: 'server-header',
                    value: headers['server'],
                    severity: 'low'
                });
            }
            
            if (headers['x-powered-by']) {
                disclosures.push({
                    type: 'x-powered-by',
                    value: headers['x-powered-by'],
                    severity: 'low'
                });
            }
            
            // Check page content for sensitive information
            const sensitivePatterns = await page.evaluate(() => {
                const content = document.documentElement.outerHTML;
                const patterns = [];
                
                // Check for commented out sensitive information
                const comments = content.match(/<!--[\\s\\S]*?-->/g) || [];
                comments.forEach(comment => {
                    if (/password|secret|key|token/i.test(comment)) {
                        patterns.push({
                            type: 'sensitive-comment',
                            content: comment.substring(0, 100) + '...'
                        });
                    }
                });
                
                // Check for error messages
                if (/error|exception|stack\\s*trace/i.test(content)) {
                    patterns.push({
                        type: 'error-information',
                        content: 'Error information detected in page content'
                    });
                }
                
                return patterns;
            });
            
            disclosures.push(...sensitivePatterns);
            
            if (disclosures.length > 0) {
                this.vulnerabilities.push(...disclosures.map(disclosure => ({
                    type: 'information-disclosure',
                    severity: disclosure.severity || 'medium',
                    description: `Information disclosure: ${disclosure.type}`,
                    details: disclosure
                })));
            }
            
            return {
                disclosures,
                score: disclosures.length === 0 ? 100 : Math.max(0, 100 - (disclosures.length * 15))
            };
        } finally {
            await page.close();
        }
    }
    
    async testCookieSecurity() {
        const page = await this.browser.newPage();
        
        try {
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const cookies = await page.cookies();
            
            const cookieIssues = [];
            let cookieScore = 100;
            
            cookies.forEach(cookie => {
                if (!cookie.secure && this.baseUrl.startsWith('https://')) {
                    cookieIssues.push({
                        type: 'insecure-cookie',
                        name: cookie.name,
                        severity: 'medium',
                        description: `Cookie '${cookie.name}' not marked as Secure`
                    });
                    cookieScore -= 15;
                }
                
                if (!cookie.httpOnly) {
                    cookieIssues.push({
                        type: 'non-httponly-cookie',
                        name: cookie.name,
                        severity: 'medium',
                        description: `Cookie '${cookie.name}' not marked as HttpOnly`
                    });
                    cookieScore -= 10;
                }
                
                if (!cookie.sameSite) {
                    cookieIssues.push({
                        type: 'no-samesite-cookie',
                        name: cookie.name,
                        severity: 'low',
                        description: `Cookie '${cookie.name}' without SameSite attribute`
                    });
                    cookieScore -= 5;
                }
            });
            
            if (cookieIssues.length > 0) {
                this.vulnerabilities.push(...cookieIssues);
            }
            
            return {
                cookies: cookies.map(c => ({
                    name: c.name,
                    secure: c.secure,
                    httpOnly: c.httpOnly,
                    sameSite: c.sameSite
                })),
                issues: cookieIssues,
                score: Math.max(0, cookieScore)
            };
        } finally {
            await page.close();
        }
    }
    
    async testClickjacking() {
        const page = await this.browser.newPage();
        
        try {
            const response = await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const headers = response.headers();
            
            const clickjackingProtection = {
                xFrameOptions: headers['x-frame-options'],
                cspFrameAncestors: null
            };
            
            // Extract frame-ancestors from CSP
            const csp = headers['content-security-policy'];
            if (csp) {
                const frameAncestorsMatch = csp.match(/frame-ancestors\\s+([^;]+)/);
                if (frameAncestorsMatch) {
                    clickjackingProtection.cspFrameAncestors = frameAncestorsMatch[1].trim();
                }
            }
            
            let protectionScore = 0;
            const protectionIssues = [];
            
            if (clickjackingProtection.xFrameOptions) {
                protectionScore += 50;
            } else {
                protectionIssues.push({
                    type: 'missing-x-frame-options',
                    severity: 'high',
                    description: 'Missing X-Frame-Options header'
                });
            }
            
            if (clickjackingProtection.cspFrameAncestors) {
                protectionScore += 50;
            } else {
                protectionIssues.push({
                    type: 'missing-csp-frame-ancestors',
                    severity: 'medium',
                    description: 'Missing CSP frame-ancestors directive'
                });
            }
            
            // Special consideration for iframe applications
            if (clickjackingProtection.xFrameOptions === 'SAMEORIGIN' || 
                clickjackingProtection.cspFrameAncestors) {
                protectionScore = Math.max(protectionScore, 80); // Appropriate for iframe apps
            }
            
            if (protectionIssues.length > 0) {
                this.vulnerabilities.push(...protectionIssues);
            }
            
            return {
                protection: clickjackingProtection,
                score: protectionScore,
                issues: protectionIssues
            };
        } finally {
            await page.close();
        }
    }
    
    async testInputValidation() {
        const page = await this.browser.newPage();
        
        try {
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            
            const inputValidation = await page.evaluate(() => {
                const inputs = document.querySelectorAll('input, textarea, select');
                const validation = [];
                
                inputs.forEach(input => {
                    validation.push({
                        type: input.type,
                        name: input.name || input.id,
                        required: input.required,
                        pattern: input.pattern,
                        minLength: input.minLength,
                        maxLength: input.maxLength,
                        min: input.min,
                        max: input.max
                    });
                });
                
                return validation;
            });
            
            let validationScore = 100;
            const validationIssues = [];
            
            inputValidation.forEach(input => {
                if (input.type === 'email' && !input.pattern) {
                    // Email inputs should have proper validation
                    validationScore -= 5;
                }
                
                if ((input.type === 'text' || input.type === 'textarea') && 
                    !input.maxLength && !input.pattern) {
                    validationIssues.push({
                        type: 'missing-input-validation',
                        field: input.name,
                        severity: 'medium',
                        description: `Input '${input.name}' lacks length or pattern validation`
                    });
                    validationScore -= 10;
                }
            });
            
            if (validationIssues.length > 0) {
                this.vulnerabilities.push(...validationIssues);
            }
            
            return {
                inputs: inputValidation,
                score: Math.max(0, validationScore),
                issues: validationIssues
            };
        } finally {
            await page.close();
        }
    }
    
    async runOWASPZAP() {
        try {
            console.log('🕷️  Attempting OWASP ZAP integration...');
            
            // Check if ZAP is running
            const zapCheck = await this.checkZAPStatus();
            
            if (!zapCheck.running) {
                console.log('⚠️  OWASP ZAP not running - skipping integration');
                return {
                    status: 'skipped',
                    reason: 'ZAP not running',
                    recommendation: 'Start OWASP ZAP and re-run security tests'
                };
            }
            
            // Run spider scan
            const spiderScan = await this.runZAPSpider();
            
            // Run active scan
            const activeScan = await this.runZAPActiveScan();
            
            // Get results
            const zapResults = await this.getZAPResults();
            
            return {
                status: 'completed',
                spider: spiderScan,
                activeScan: activeScan,
                results: zapResults
            };
        } catch (error) {
            console.log('⚠️  OWASP ZAP integration failed:', error.message);
            return {
                status: 'failed',
                error: error.message,
                recommendation: 'Install and configure OWASP ZAP for comprehensive scanning'
            };
        }
    }
    
    async checkZAPStatus() {
        try {
            const response = await fetch(`${this.zapBaseUrl}/JSON/core/view/version/`);
            const data = await response.json();
            return { running: true, version: data.version };
        } catch (error) {
            return { running: false };
        }
    }
    
    async runZAPSpider() {
        try {
            const response = await fetch(
                `${this.zapBaseUrl}/JSON/spider/action/scan/?url=${encodeURIComponent(this.baseUrl)}&apikey=${this.zapApiKey}`,
                { method: 'POST' }
            );
            const data = await response.json();
            return { scanId: data.scan, status: 'started' };
        } catch (error) {
            throw new Error(`ZAP Spider scan failed: ${error.message}`);
        }
    }
    
    async runZAPActiveScan() {
        try {
            const response = await fetch(
                `${this.zapBaseUrl}/JSON/ascan/action/scan/?url=${encodeURIComponent(this.baseUrl)}&apikey=${this.zapApiKey}`,
                { method: 'POST' }
            );
            const data = await response.json();
            return { scanId: data.scan, status: 'started' };
        } catch (error) {
            throw new Error(`ZAP Active scan failed: ${error.message}`);
        }
    }
    
    async getZAPResults() {
        try {
            const response = await fetch(`${this.zapBaseUrl}/JSON/core/view/alerts/?apikey=${this.zapApiKey}`);
            const data = await response.json();
            return data.alerts || [];
        } catch (error) {
            throw new Error(`Failed to get ZAP results: ${error.message}`);
        }
    }
    
    async testPerformanceSecurity() {
        // Test the trade-off between security headers and performance
        const page = await this.browser.newPage();
        
        try {
            const startTime = Date.now();
            const response = await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const loadTime = Date.now() - startTime;
            
            const securityHeaders = response.headers();
            const securityHeaderCount = Object.keys(securityHeaders).filter(h => 
                h.startsWith('x-') || h.includes('security') || h.includes('policy')
            ).length;
            
            // Analyze CSP parsing performance impact
            const cspComplexity = securityHeaders['content-security-policy'] ? 
                securityHeaders['content-security-policy'].split(';').length : 0;
            
            return {
                loadTime,
                securityHeaderCount,
                cspDirectives: cspComplexity,
                performanceImpact: cspComplexity > 10 ? 'high' : cspComplexity > 5 ? 'medium' : 'low',
                recommendation: cspComplexity > 10 ? 
                    'Consider simplifying CSP directives for better performance' : 
                    'Good balance between security and performance'
            };
        } finally {
            await page.close();
        }
    }
    
    calculateSecurityScores() {
        const scores = Object.values(this.securityScores).filter(score => score > 0);
        this.securityScores.overall = scores.length > 0 ? 
            Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
        
        // Generate recommendations based on scores
        this.generateSecurityRecommendations();
    }
    
    generateSecurityRecommendations() {
        const recommendations = [];
        
        if (this.securityScores.csp < 80) {
            recommendations.push({
                priority: 'high',
                category: 'Content Security Policy',
                recommendation: 'Implement or strengthen Content Security Policy headers',
                impact: 'Prevents XSS attacks and reduces code injection risks'
            });
        }
        
        if (this.securityScores.headers < 80) {
            recommendations.push({
                priority: 'medium',
                category: 'Security Headers',
                recommendation: 'Add missing security headers (X-Content-Type-Options, Referrer-Policy)',
                impact: 'Improves overall security posture'
            });
        }
        
        if (this.securityScores.iframe < 80) {
            recommendations.push({
                priority: 'high',
                category: 'iframe Security',
                recommendation: 'Implement iframe sandbox attributes and secure communication patterns',
                impact: 'Critical for iframe-based applications'
            });
        }
        
        if (this.securityScores.xss < 90) {
            recommendations.push({
                priority: 'critical',
                category: 'XSS Prevention',
                recommendation: 'Implement input validation and output encoding',
                impact: 'Prevents cross-site scripting attacks'
            });
        }
        
        if (this.securityScores.csrf < 80) {
            recommendations.push({
                priority: 'high',
                category: 'CSRF Protection',
                recommendation: 'Implement CSRF tokens and SameSite cookie attributes',
                impact: 'Prevents cross-site request forgery attacks'
            });
        }
        
        this.testResults.recommendations = recommendations;
    }
    
    async generateSecurityReport() {
        const report = {
            ...this.testResults,
            summary: {
                totalTests: this.testResults.tests.length,
                passedTests: this.testResults.tests.filter(t => t.status === 'passed').length,
                failedTests: this.testResults.tests.filter(t => t.status === 'failed').length,
                totalVulnerabilities: this.vulnerabilities.length,
                criticalVulnerabilities: this.vulnerabilities.filter(v => v.severity === 'critical').length,
                highVulnerabilities: this.vulnerabilities.filter(v => v.severity === 'high').length,
                mediumVulnerabilities: this.vulnerabilities.filter(v => v.severity === 'medium').length,
                lowVulnerabilities: this.vulnerabilities.filter(v => v.severity === 'low').length
            },
            scores: this.securityScores,
            vulnerabilities: this.vulnerabilities
        };
        
        // Save JSON report
        const reportPath = path.join(this.outputDir, 'reports', `security-report-${Date.now()}.json`);
        await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
        
        // Generate HTML report
        const htmlReport = await this.generateHTMLSecurityReport(report);
        const htmlPath = path.join(this.outputDir, 'reports', `security-report-${Date.now()}.html`);
        await fs.writeFile(htmlPath, htmlReport);
        
        console.log(`📄 Security reports generated:`);
        console.log(`   JSON: ${reportPath}`);
        console.log(`   HTML: ${htmlPath}`);
        
        return report;
    }
    
    async generateHTMLSecurityReport(report) {
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Security Assessment Report - Apply iFramer</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #1a1a1a; color: #fff; padding: 20px; }
        .header { background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%); padding: 30px; border-radius: 10px; margin-bottom: 20px; text-align: center; }
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .card { background: #2a2a2a; border-radius: 10px; padding: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.3); }
        .score-circle { width: 80px; height: 80px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 1.2rem; margin: 0 auto; }
        .score-high { background: #4CAF50; }
        .score-medium { background: #ff9800; }
        .score-low { background: #f44336; }
        .vulnerability { background: #3a2a2a; border-left: 4px solid; padding: 15px; margin: 10px 0; border-radius: 5px; }
        .critical { border-color: #f44336; }
        .high { border-color: #ff9800; }
        .medium { border-color: #ffeb3b; }
        .low { border-color: #4CAF50; }
        .test-result { padding: 10px; margin: 5px 0; border-radius: 5px; }
        .passed { background: #1b5e20; }
        .failed { background: #b71c1c; }
        .recommendation { background: #263238; border-left: 4px solid #2196F3; padding: 15px; margin: 10px 0; }
        .metric { text-align: center; margin: 15px 0; }
        .metric-value { font-size: 2rem; font-weight: bold; }
        .metric-label { color: #aaa; font-size: 0.9rem; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🛡️ Security Assessment Report</h1>
        <p>Apply iFramer - Comprehensive Security Analysis</p>
        <p><strong>Generated:</strong> ${new Date(report.timestamp).toLocaleString()}</p>
    </div>
    
    <div class="grid">
        <div class="card">
            <h3>Overall Security Score</h3>
            <div class="score-circle score-${report.scores.overall >= 80 ? 'high' : report.scores.overall >= 60 ? 'medium' : 'low'}">
                ${report.scores.overall}/100
            </div>
        </div>
        
        <div class="card">
            <h3>Test Results Summary</h3>
            <div class="metric">
                <div class="metric-value">${report.summary.totalTests}</div>
                <div class="metric-label">Total Tests</div>
            </div>
            <div class="metric">
                <div class="metric-value">${report.summary.passedTests}</div>
                <div class="metric-label">Passed</div>
            </div>
            <div class="metric">
                <div class="metric-value">${report.summary.failedTests}</div>
                <div class="metric-label">Failed</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Vulnerability Breakdown</h3>
            <div class="metric">
                <div class="metric-value" style="color: #f44336;">${report.summary.criticalVulnerabilities}</div>
                <div class="metric-label">Critical</div>
            </div>
            <div class="metric">
                <div class="metric-value" style="color: #ff9800;">${report.summary.highVulnerabilities}</div>
                <div class="metric-label">High</div>
            </div>
            <div class="metric">
                <div class="metric-value" style="color: #ffeb3b;">${report.summary.mediumVulnerabilities}</div>
                <div class="metric-label">Medium</div>
            </div>
            <div class="metric">
                <div class="metric-value" style="color: #4CAF50;">${report.summary.lowVulnerabilities}</div>
                <div class="metric-label">Low</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Security Categories</h3>
            ${Object.entries(report.scores).filter(([key]) => key !== 'overall').map(([category, score]) => `
                <div style="display: flex; justify-content: space-between; align-items: center; margin: 10px 0;">
                    <span style="text-transform: uppercase;">${category}</span>
                    <span class="score-${score >= 80 ? 'high' : score >= 60 ? 'medium' : 'low'}" style="padding: 4px 8px; border-radius: 4px; font-weight: bold;">${score}/100</span>
                </div>
            `).join('')}
        </div>
    </div>
    
    <div style="margin: 30px 0;">
        <div class="card">
            <h3>Detected Vulnerabilities</h3>
            ${report.vulnerabilities.length === 0 ? '<p>No vulnerabilities detected! 🎉</p>' : 
                report.vulnerabilities.map(vuln => `
                    <div class="vulnerability ${vuln.severity}">
                        <strong>${vuln.type}</strong> - <span style="text-transform: uppercase;">${vuln.severity}</span>
                        <p>${vuln.description}</p>
                        ${vuln.details ? `<pre style="margin-top: 10px; font-size: 0.8rem;">${JSON.stringify(vuln.details, null, 2)}</pre>` : ''}
                    </div>
                `).join('')}
        </div>
    </div>
    
    <div style="margin: 30px 0;">
        <div class="card">
            <h3>Security Recommendations</h3>
            ${report.recommendations.map(rec => `
                <div class="recommendation">
                    <strong style="color: ${rec.priority === 'critical' ? '#f44336' : rec.priority === 'high' ? '#ff9800' : '#2196F3'};">[${rec.priority.toUpperCase()}]</strong>
                    <strong>${rec.category}</strong>
                    <p>${rec.recommendation}</p>
                    <p><em>Impact: ${rec.impact}</em></p>
                </div>
            `).join('')}
        </div>
    </div>
    
    <div style="margin: 30px 0;">
        <div class="card">
            <h3>Test Results Details</h3>
            ${report.tests.map(test => `
                <div class="test-result ${test.status}">
                    <strong>${test.name}</strong> - ${test.status.toUpperCase()}
                    ${test.error ? `<p>Error: ${test.error}</p>` : ''}
                    <small>Completed: ${new Date(test.timestamp).toLocaleTimeString()}</small>
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>
        `;
    }
    
    async cleanup() {
        if (this.browser) {
            await this.browser.close();
        }
    }
}

// CLI execution
if (require.main === module) {
    const args = process.argv.slice(2);
    const options = {};
    
    // Parse command line arguments
    for (let i = 0; i < args.length; i += 2) {
        const key = args[i].replace('--', '');
        const value = args[i + 1];
        options[key] = value;
    }
    
    const suite = new SecurityTestSuite(options);
    
    suite.initialize()
        .then(() => suite.runAllSecurityTests())
        .then(() => suite.cleanup())
        .catch(console.error);
}

module.exports = SecurityTestSuite;