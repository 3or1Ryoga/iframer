#!/usr/bin/env node

/**
 * Apply iFramer Performance Testing Suite
 * 
 * Comprehensive performance testing for iframe loading,
 * responsive behavior, and Core Web Vitals measurement.
 */

const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

class PerformanceTestSuite {
    constructor(options = {}) {
        this.baseUrl = options.baseUrl || 'http://localhost:3000';
        this.testServerUrl = options.testServerUrl || 'http://localhost:8081';
        this.outputDir = options.outputDir || './performance-reports';
        this.browser = null;
        this.results = {
            timestamp: new Date().toISOString(),
            tests: [],
            summary: {
                totalTests: 0,
                passedTests: 0,
                failedTests: 0,
                averageLoadTime: 0,
                averageFCP: 0,
                averageLCP: 0,
                averageTTI: 0,
                averageCLS: 0,
                averageFID: 0
            }
        };
    }

    async initialize() {
        console.log('🚀 Initializing Performance Test Suite...');
        
        // Create output directory
        try {
            await fs.mkdir(this.outputDir, { recursive: true });
        } catch (error) {
            console.error('Failed to create output directory:', error);
        }

        // Launch browser
        this.browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--single-process',
                '--disable-gpu'
            ]
        });

        console.log('✅ Browser launched successfully');
    }

    async cleanup() {
        if (this.browser) {
            await this.browser.close();
        }
    }

    async runAllTests() {
        console.log('🧪 Starting comprehensive performance tests...\n');

        const tests = [
            { name: 'Basic Load Test', method: 'testBasicLoad' },
            { name: 'iframe Load Performance', method: 'testIframeLoad' },
            { name: 'Multi-domain CORS Test', method: 'testMultiDomainLoad' },
            { name: 'Responsive Performance', method: 'testResponsivePerformance' },
            { name: 'Memory Usage Test', method: 'testMemoryUsage' },
            { name: 'Multiple iframe Test', method: 'testMultipleIframes' },
            { name: 'Auto-resize Performance', method: 'testAutoResizePerformance' },
            { name: 'Core Web Vitals', method: 'testCoreWebVitals' },
            { name: 'Network Throttling Test', method: 'testNetworkThrottling' },
            { name: 'Stress Test', method: 'testStressTest' }
        ];

        for (const test of tests) {
            try {
                console.log(`📊 Running: ${test.name}`);
                const result = await this[test.method]();
                this.results.tests.push({
                    name: test.name,
                    status: 'passed',
                    ...result
                });
                this.results.summary.passedTests++;
                console.log(`✅ ${test.name} completed\n`);
            } catch (error) {
                console.error(`❌ ${test.name} failed:`, error.message);
                this.results.tests.push({
                    name: test.name,
                    status: 'failed',
                    error: error.message,
                    duration: 0
                });
                this.results.summary.failedTests++;
            }
        }

        this.results.summary.totalTests = tests.length;
        this.calculateSummaryMetrics();
        await this.generateReport();

        console.log('📈 Performance Testing Complete!');
        console.log(`📊 Results: ${this.results.summary.passedTests}/${this.results.summary.totalTests} tests passed`);
    }

    async testBasicLoad() {
        const startTime = Date.now();
        const page = await this.browser.newPage();
        
        await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
        
        const endTime = Date.now();
        const loadTime = endTime - startTime;

        // Get basic performance metrics
        const metrics = await page.metrics();
        
        await page.close();

        return {
            duration: loadTime,
            loadTime,
            jsHeapUsedSize: metrics.JSHeapUsedSize,
            jsHeapTotalSize: metrics.JSHeapTotalSize,
            nodes: metrics.Nodes,
            documents: metrics.Documents
        };
    }

    async testIframeLoad() {
        const page = await this.browser.newPage();
        const startTime = Date.now();

        // Navigate to test page with iframe
        await page.goto(`file://${path.resolve(__dirname, 'iframe-resize-demo.html')}`, {
            waitUntil: 'networkidle0'
        });

        // Wait for iframe to load
        await page.waitForSelector('iframe', { timeout: 10000 });
        
        // Trigger iframe load
        await page.evaluate((baseUrl) => {
            document.getElementById('testFrame').src = baseUrl;
        }, this.baseUrl);

        // Wait for iframe content to load
        await page.waitForTimeout(3000);

        const endTime = Date.now();
        const iframeLoadTime = endTime - startTime;

        // Check if iframe loaded successfully
        const iframeLoaded = await page.evaluate(() => {
            const iframe = document.getElementById('testFrame');
            return iframe && iframe.src !== 'about:blank';
        });

        await page.close();

        return {
            duration: iframeLoadTime,
            iframeLoaded,
            iframeLoadTime
        };
    }

    async testMultiDomainLoad() {
        const page = await this.browser.newPage();
        const domains = ['localhost:3000', '127.0.0.1:3000', 'localhost:8080'];
        const results = {};

        for (const domain of domains) {
            const url = `http://${domain}`;
            const startTime = Date.now();
            
            try {
                const response = await page.goto(url, { 
                    waitUntil: 'networkidle0',
                    timeout: 10000 
                });
                const endTime = Date.now();
                
                results[domain] = {
                    status: response.status(),
                    loadTime: endTime - startTime,
                    success: true
                };
            } catch (error) {
                results[domain] = {
                    status: 0,
                    loadTime: 0,
                    success: false,
                    error: error.message
                };
            }
        }

        await page.close();

        return {
            duration: Object.values(results).reduce((sum, r) => sum + r.loadTime, 0),
            domainResults: results
        };
    }

    async testResponsivePerformance() {
        const page = await this.browser.newPage();
        const viewports = [
            { width: 320, height: 568, name: 'Mobile' },
            { width: 768, height: 1024, name: 'Tablet' },
            { width: 1200, height: 800, name: 'Desktop' },
            { width: 1920, height: 1080, name: 'Large Desktop' }
        ];

        const results = {};

        for (const viewport of viewports) {
            await page.setViewport({ width: viewport.width, height: viewport.height });
            
            const startTime = Date.now();
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const endTime = Date.now();

            // Measure layout shift
            const cls = await page.evaluate(() => {
                return new Promise((resolve) => {
                    let clsValue = 0;
                    new PerformanceObserver((list) => {
                        for (const entry of list.getEntries()) {
                            if (!entry.hadRecentInput) {
                                clsValue += entry.value;
                            }
                        }
                        resolve(clsValue);
                    }).observe({ entryTypes: ['layout-shift'] });

                    setTimeout(() => resolve(clsValue), 5000);
                });
            });

            results[viewport.name] = {
                loadTime: endTime - startTime,
                cls,
                viewport: viewport
            };
        }

        await page.close();

        return {
            duration: Object.values(results).reduce((sum, r) => sum + r.loadTime, 0),
            responsiveResults: results
        };
    }

    async testMemoryUsage() {
        const page = await this.browser.newPage();
        
        await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });

        // Initial memory usage
        const initialMetrics = await page.metrics();

        // Simulate usage for 30 seconds
        await page.evaluate(() => {
            return new Promise((resolve) => {
                let count = 0;
                const interval = setInterval(() => {
                    // Simulate iframe operations
                    const div = document.createElement('div');
                    div.innerHTML = 'Memory test ' + count;
                    document.body.appendChild(div);
                    
                    if (count++ > 100) {
                        document.body.removeChild(div);
                    }

                    if (count >= 1000) {
                        clearInterval(interval);
                        resolve();
                    }
                }, 30);
            });
        });

        // Final memory usage
        const finalMetrics = await page.metrics();

        await page.close();

        return {
            duration: 30000, // 30 seconds
            initialMemory: initialMetrics.JSHeapUsedSize,
            finalMemory: finalMetrics.JSHeapUsedSize,
            memoryIncrease: finalMetrics.JSHeapUsedSize - initialMetrics.JSHeapUsedSize,
            nodes: finalMetrics.Nodes
        };
    }

    async testMultipleIframes() {
        const page = await this.browser.newPage();
        const iframeCount = 5;
        
        // Create page with multiple iframes
        await page.setContent(`
            <!DOCTYPE html>
            <html>
            <head><title>Multiple iframes Test</title></head>
            <body>
                ${Array.from({ length: iframeCount }, (_, i) => 
                    `<iframe id="iframe${i}" src="${this.baseUrl}" width="300" height="200"></iframe>`
                ).join('')}
            </body>
            </html>
        `);

        const startTime = Date.now();

        // Wait for all iframes to load
        await page.waitForFunction(
            (count) => {
                const iframes = document.querySelectorAll('iframe');
                let loadedCount = 0;
                iframes.forEach(iframe => {
                    if (iframe.contentDocument && iframe.contentDocument.readyState === 'complete') {
                        loadedCount++;
                    }
                });
                return loadedCount === count;
            },
            { timeout: 30000 },
            iframeCount
        );

        const endTime = Date.now();
        const metrics = await page.metrics();

        await page.close();

        return {
            duration: endTime - startTime,
            iframeCount,
            loadTime: endTime - startTime,
            memoryUsage: metrics.JSHeapUsedSize,
            nodes: metrics.Nodes
        };
    }

    async testAutoResizePerformance() {
        const page = await this.browser.newPage();
        
        // Load test page with auto-resize functionality
        await page.goto(`file://${path.resolve(__dirname, 'iframe-resize-demo.html')}`, {
            waitUntil: 'networkidle0'
        });

        // Load iframe
        await page.evaluate((baseUrl) => {
            document.getElementById('testFrame').src = baseUrl;
        }, this.baseUrl);

        await page.waitForTimeout(2000);

        // Measure resize performance
        const startTime = Date.now();
        
        // Trigger multiple resizes
        const resizeResults = await page.evaluate(() => {
            return new Promise((resolve) => {
                const results = [];
                let count = 0;
                const maxCount = 10;

                const triggerResize = () => {
                    const startTime = performance.now();
                    
                    // Simulate height change
                    window.postMessage({
                        type: 'resize',
                        height: 300 + (count * 50)
                    }, '*');

                    setTimeout(() => {
                        const endTime = performance.now();
                        results.push({
                            iteration: count,
                            duration: endTime - startTime
                        });

                        count++;
                        if (count < maxCount) {
                            setTimeout(triggerResize, 100);
                        } else {
                            resolve(results);
                        }
                    }, 50);
                };

                triggerResize();
            });
        });

        const endTime = Date.now();

        await page.close();

        const avgResizeTime = resizeResults.reduce((sum, r) => sum + r.duration, 0) / resizeResults.length;

        return {
            duration: endTime - startTime,
            resizeCount: resizeResults.length,
            averageResizeTime: avgResizeTime,
            resizeResults
        };
    }

    async testCoreWebVitals() {
        const page = await this.browser.newPage();

        // Enable performance timeline
        await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });

        // Collect Core Web Vitals
        const vitals = await page.evaluate(() => {
            return new Promise((resolve) => {
                const vitals = {};

                // Largest Contentful Paint
                new PerformanceObserver((list) => {
                    const entries = list.getEntries();
                    if (entries.length > 0) {
                        vitals.lcp = entries[entries.length - 1].startTime;
                    }
                }).observe({ entryTypes: ['largest-contentful-paint'] });

                // First Input Delay
                new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                        vitals.fid = entry.processingStart - entry.startTime;
                    }
                }).observe({ entryTypes: ['first-input'] });

                // Cumulative Layout Shift
                let clsValue = 0;
                new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                        if (!entry.hadRecentInput) {
                            clsValue += entry.value;
                        }
                    }
                    vitals.cls = clsValue;
                }).observe({ entryTypes: ['layout-shift'] });

                // First Contentful Paint
                new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                        if (entry.name === 'first-contentful-paint') {
                            vitals.fcp = entry.startTime;
                        }
                    }
                }).observe({ entryTypes: ['paint'] });

                setTimeout(() => resolve(vitals), 5000);
            });
        });

        await page.close();

        return {
            duration: 5000,
            vitals,
            fcpGood: (vitals.fcp || 0) < 1800,
            lcpGood: (vitals.lcp || 0) < 2500,
            fidGood: (vitals.fid || 0) < 100,
            clsGood: (vitals.cls || 0) < 0.1
        };
    }

    async testNetworkThrottling() {
        const page = await this.browser.newPage();
        
        // Simulate different network conditions
        const conditions = [
            { name: 'Fast 3G', downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8, latency: 150 },
            { name: 'Slow 3G', downloadThroughput: 500 * 1024 / 8, uploadThroughput: 500 * 1024 / 8, latency: 400 }
        ];

        const results = {};

        for (const condition of conditions) {
            await page.emulateNetworkConditions(condition);
            
            const startTime = Date.now();
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0', timeout: 30000 });
            const endTime = Date.now();

            results[condition.name] = {
                loadTime: endTime - startTime,
                condition: condition
            };
        }

        await page.close();

        return {
            duration: Object.values(results).reduce((sum, r) => sum + r.loadTime, 0),
            networkResults: results
        };
    }

    async testStressTest() {
        const page = await this.browser.newPage();
        const iterations = 20;
        const results = [];

        await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });

        // Stress test with rapid operations
        for (let i = 0; i < iterations; i++) {
            const startTime = Date.now();
            
            await page.evaluate((iteration) => {
                // Simulate rapid iframe operations
                const iframe = document.createElement('iframe');
                iframe.src = 'about:blank';
                document.body.appendChild(iframe);
                
                setTimeout(() => {
                    document.body.removeChild(iframe);
                }, 100);
            }, i);

            const endTime = Date.now();
            results.push({
                iteration: i,
                duration: endTime - startTime
            });

            await page.waitForTimeout(50);
        }

        const finalMetrics = await page.metrics();
        await page.close();

        return {
            duration: results.reduce((sum, r) => sum + r.duration, 0),
            iterations,
            averageIterationTime: results.reduce((sum, r) => sum + r.duration, 0) / results.length,
            finalMemoryUsage: finalMetrics.JSHeapUsedSize,
            results
        };
    }

    calculateSummaryMetrics() {
        const tests = this.results.tests.filter(t => t.status === 'passed');
        
        if (tests.length === 0) return;

        // Calculate averages
        this.results.summary.averageLoadTime = 
            tests.reduce((sum, t) => sum + (t.loadTime || 0), 0) / tests.length;

        // Core Web Vitals averages
        const coreWebVitalsTest = tests.find(t => t.name === 'Core Web Vitals');
        if (coreWebVitalsTest && coreWebVitalsTest.vitals) {
            this.results.summary.averageFCP = coreWebVitalsTest.vitals.fcp || 0;
            this.results.summary.averageLCP = coreWebVitalsTest.vitals.lcp || 0;
            this.results.summary.averageFID = coreWebVitalsTest.vitals.fid || 0;
            this.results.summary.averageCLS = coreWebVitalsTest.vitals.cls || 0;
        }
    }

    async generateReport() {
        const reportPath = path.join(this.outputDir, `performance-report-${Date.now()}.json`);
        const htmlReportPath = path.join(this.outputDir, `performance-report-${Date.now()}.html`);

        // Save JSON report
        await fs.writeFile(reportPath, JSON.stringify(this.results, null, 2));

        // Generate HTML report
        const htmlReport = this.generateHTMLReport();
        await fs.writeFile(htmlReportPath, htmlReport);

        console.log(`📄 Reports saved:`);
        console.log(`   JSON: ${reportPath}`);
        console.log(`   HTML: ${htmlReportPath}`);
    }

    generateHTMLReport() {
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Apply iFramer - Performance Report</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; margin-bottom: 20px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 30px; }
        .metric-card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .metric-value { font-size: 2rem; font-weight: bold; color: #333; }
        .metric-label { color: #666; font-size: 0.9rem; margin-top: 5px; }
        .test-results { background: white; border-radius: 8px; padding: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .test-item { border-bottom: 1px solid #eee; padding: 15px 0; }
        .test-item:last-child { border-bottom: none; }
        .test-name { font-weight: bold; font-size: 1.1rem; }
        .test-status { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; font-weight: bold; }
        .status-passed { background: #d4edda; color: #155724; }
        .status-failed { background: #f8d7da; color: #721c24; }
        .test-details { margin-top: 10px; font-size: 0.9rem; color: #666; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚀 Apply iFramer - Performance Report</h1>
            <p>Generated: ${this.results.timestamp}</p>
        </div>
        
        <div class="summary">
            <div class="metric-card">
                <div class="metric-value">${this.results.summary.totalTests}</div>
                <div class="metric-label">Total Tests</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${this.results.summary.passedTests}</div>
                <div class="metric-label">Passed Tests</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${this.results.summary.averageLoadTime.toFixed(0)}ms</div>
                <div class="metric-label">Avg Load Time</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${this.results.summary.averageFCP.toFixed(0)}ms</div>
                <div class="metric-label">First Contentful Paint</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${this.results.summary.averageLCP.toFixed(0)}ms</div>
                <div class="metric-label">Largest Contentful Paint</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${this.results.summary.averageCLS.toFixed(3)}</div>
                <div class="metric-label">Cumulative Layout Shift</div>
            </div>
        </div>
        
        <div class="test-results">
            <h2>Test Results</h2>
            ${this.results.tests.map(test => `
                <div class="test-item">
                    <div class="test-name">
                        ${test.name}
                        <span class="test-status status-${test.status}">${test.status.toUpperCase()}</span>
                    </div>
                    <div class="test-details">
                        Duration: ${test.duration}ms
                        ${test.error ? `<br>Error: ${test.error}` : ''}
                        ${test.loadTime ? `<br>Load Time: ${test.loadTime}ms` : ''}
                        ${test.memoryUsage ? `<br>Memory Usage: ${(test.memoryUsage / 1024 / 1024).toFixed(2)}MB` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    </div>
</body>
</html>
        `;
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

    const suite = new PerformanceTestSuite(options);

    suite.initialize()
        .then(() => suite.runAllTests())
        .then(() => suite.cleanup())
        .catch(console.error);
}

module.exports = PerformanceTestSuite;