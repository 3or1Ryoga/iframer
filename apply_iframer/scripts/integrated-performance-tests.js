#!/usr/bin/env node

/**
 * Apply iFramer - Integrated Performance & Security Test Suite
 * 
 * Combines performance monitoring, security testing, and iframe-specific
 * load testing with memory leak detection and continuous monitoring.
 * 
 * PRESIDENT特別指示: フェーズ2完了・フェーズ3前倒し準備
 */

const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');
const { EventEmitter } = require('events');

class IntegratedTestSuite extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.baseUrl = options.baseUrl || 'http://localhost:3000';
        this.proxyUrl = options.proxyUrl || 'http://localhost:8080';
        this.testDuration = options.testDuration || 300000; // 5 minutes
        this.outputDir = options.outputDir || './integrated-test-reports';
        
        // Test configuration
        this.config = {
            maxConcurrentUsers: options.maxUsers || 50,
            rampUpTime: options.rampUp || 60000, // 1 minute
            iframeTestScenarios: options.scenarios || 10,
            memoryThreshold: options.memoryThreshold || 100 * 1024 * 1024, // 100MB
            performanceThresholds: {
                fcp: 2000,
                lcp: 2500,
                cls: 0.1,
                loadTime: 3000
            }
        };
        
        this.browser = null;
        this.testResults = {
            timestamp: Date.now(),
            config: this.config,
            performance: [],
            security: [],
            loadTest: [],
            memoryUsage: [],
            errors: [],
            summary: {}
        };
        
        this.activeUsers = 0;
        this.memoryBaseline = 0;
        this.testStartTime = 0;
    }
    
    async initialize() {
        console.log('🔄 Initializing Integrated Test Suite...');
        console.log(`🎯 Target URLs: ${this.baseUrl}, ${this.proxyUrl}`);
        console.log(`👥 Max Concurrent Users: ${this.config.maxConcurrentUsers}`);
        console.log(`⏱️  Test Duration: ${this.testDuration / 1000}s`);
        
        await this.setupEnvironment();
        await this.launchBrowser();
        
        console.log('✅ Integrated Test Suite initialized');
    }
    
    async setupEnvironment() {
        try {
            await fs.mkdir(this.outputDir, { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'performance'), { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'security'), { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'load-tests'), { recursive: true });
            
            console.log(`📁 Test reports directory: ${this.outputDir}`);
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
                '--disable-background-networking',
                '--disable-default-apps',
                '--disable-extensions',
                '--disable-sync',
                '--disable-translate',
                '--memory-pressure-off',
                '--max_old_space_size=4096'
            ]
        });
        
        console.log('🌐 Test browser launched');
    }
    
    async runIntegratedTests() {
        console.log('🚀 Starting Integrated Performance & Security Testing...\n');
        
        this.testStartTime = Date.now();
        
        try {
            // Run tests in parallel for maximum efficiency
            await Promise.all([
                this.runPerformanceBaseline(),
                this.runSecurityBaseline(),
                this.setupMemoryMonitoring()
            ]);
            
            // Start load testing with gradual ramp-up
            await this.runLoadTest();
            
            // Run iframe-specific tests
            await this.runIframeStressTests();
            
            // Final performance and security validation
            await this.runFinalValidation();
            
            // Generate comprehensive report
            await this.generateIntegratedReport();
            
            console.log('🎉 Integrated testing completed successfully!');
            
        } catch (error) {
            console.error('❌ Integrated test failed:', error);
            this.testResults.errors.push({
                timestamp: Date.now(),
                error: error.message,
                stack: error.stack
            });
        }
    }
    
    async runPerformanceBaseline() {
        console.log('📊 Running performance baseline...');
        
        const page = await this.browser.newPage();
        
        try {
            // Enable performance monitoring
            await page.setCacheEnabled(false);
            
            const startTime = Date.now();
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const loadTime = Date.now() - startTime;
            
            // Collect metrics
            const metrics = await page.metrics();
            const performanceEntries = await page.evaluate(() => {
                return JSON.parse(JSON.stringify(performance.getEntriesByType('navigation')));
            });
            
            // Measure Core Web Vitals
            const webVitals = await this.measureWebVitals(page);
            
            const baseline = {
                timestamp: Date.now(),
                type: 'baseline',
                loadTime,
                metrics,
                performanceEntries: performanceEntries[0],
                webVitals,
                memoryUsage: metrics.JSHeapUsedSize
            };
            
            this.testResults.performance.push(baseline);
            this.memoryBaseline = metrics.JSHeapUsedSize;
            
            console.log(`   Load time: ${loadTime}ms`);
            console.log(`   Memory usage: ${(metrics.JSHeapUsedSize / 1024 / 1024).toFixed(1)}MB`);
            console.log(`   FCP: ${webVitals.fcp || 'N/A'}ms`);
            
        } finally {
            await page.close();
        }
    }
    
    async runSecurityBaseline() {
        console.log('🛡️  Running security baseline...');
        
        const page = await this.browser.newPage();
        
        try {
            const response = await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const headers = response.headers();
            
            const securityBaseline = {
                timestamp: Date.now(),
                type: 'baseline',
                headers: {
                    csp: headers['content-security-policy'] || null,
                    xFrameOptions: headers['x-frame-options'] || null,
                    xContentTypeOptions: headers['x-content-type-options'] || null,
                    strictTransportSecurity: headers['strict-transport-security'] || null
                },
                httpsEnabled: response.url().startsWith('https://'),
                cookies: await page.cookies()
            };
            
            this.testResults.security.push(securityBaseline);
            
            console.log('   Security headers analyzed');
            console.log(`   HTTPS: ${securityBaseline.httpsEnabled}`);
            console.log(`   CSP: ${securityBaseline.headers.csp ? 'Present' : 'Missing'}`);
            
        } finally {
            await page.close();
        }
    }
    
    async setupMemoryMonitoring() {
        console.log('🧠 Setting up memory monitoring...');
        
        // Start continuous memory monitoring
        this.memoryMonitor = setInterval(async () => {
            try {
                const page = await this.browser.newPage();
                await page.goto(this.baseUrl, { waitUntil: 'domcontentloaded' });
                const metrics = await page.metrics();
                
                const memoryData = {
                    timestamp: Date.now(),
                    jsHeapUsed: metrics.JSHeapUsedSize,
                    jsHeapTotal: metrics.JSHeapTotalSize,
                    activeUsers: this.activeUsers,
                    memoryIncrease: metrics.JSHeapUsedSize - this.memoryBaseline
                };
                
                this.testResults.memoryUsage.push(memoryData);
                
                // Check for memory leaks
                if (memoryData.memoryIncrease > this.config.memoryThreshold) {
                    this.emit('memory-leak', memoryData);
                }
                
                await page.close();
            } catch (error) {
                // Ignore monitoring errors during load test
            }
        }, 5000); // Every 5 seconds
        
        console.log('   Memory monitoring active');
    }
    
    async runLoadTest() {
        console.log(`👥 Running load test with ${this.config.maxConcurrentUsers} users...`);
        
        const userPromises = [];
        const rampUpInterval = this.config.rampUpTime / this.config.maxConcurrentUsers;
        
        // Gradually ramp up users
        for (let i = 0; i < this.config.maxConcurrentUsers; i++) {
            setTimeout(async () => {
                userPromises.push(this.simulateUser(i));
            }, i * rampUpInterval);
        }
        
        // Wait for all users to complete
        const results = await Promise.allSettled(userPromises);
        
        // Process results
        const successful = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected').length;
        
        console.log(`   Load test completed: ${successful}/${this.config.maxConcurrentUsers} successful`);
        
        return { successful, failed, totalUsers: this.config.maxConcurrentUsers };
    }
    
    async simulateUser(userId) {
        const page = await this.browser.newPage();
        this.activeUsers++;
        
        try {
            const userStartTime = Date.now();
            
            // Navigate to main page
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            
            // Simulate user interactions
            await this.simulateUserInteractions(page);
            
            // Test iframe functionality
            await this.testIframeInteraction(page);
            
            // Collect performance metrics
            const metrics = await page.metrics();
            const userEndTime = Date.now();
            
            const userData = {
                userId,
                timestamp: Date.now(),
                sessionDuration: userEndTime - userStartTime,
                memoryUsage: metrics.JSHeapUsedSize,
                documentsCount: metrics.Documents,
                nodesCount: metrics.Nodes
            };
            
            this.testResults.loadTest.push(userData);
            
            return userData;
        } finally {
            this.activeUsers--;
            await page.close();
        }
    }
    
    async simulateUserInteractions(page) {
        // Simulate typical user behavior
        const interactions = [
            () => page.click('button').catch(() => {}),
            () => page.type('input[type="text"]', 'test data').catch(() => {}),
            () => page.click('a').catch(() => {}),
            () => page.evaluate(() => window.scrollBy(0, 300)),
            () => page.reload({ waitUntil: 'domcontentloaded' })
        ];
        
        // Randomly perform 2-4 interactions
        const numInteractions = Math.floor(Math.random() * 3) + 2;
        
        for (let i = 0; i < numInteractions; i++) {
            const interaction = interactions[Math.floor(Math.random() * interactions.length)];
            await interaction();
            await page.waitForTimeout(500 + Math.random() * 1000); // Random delay
        }
    }
    
    async testIframeInteraction(page) {
        // Test iframe-specific functionality
        try {
            await page.evaluate(() => {
                // Simulate postMessage communication
                if (window.parent !== window) {
                    window.parent.postMessage({ type: 'test', data: 'load-test' }, '*');
                }
                
                // Simulate iframe resize
                const height = Math.floor(Math.random() * 200) + 300;
                window.parent.postMessage({ type: 'resize', height }, '*');
            });
            
            await page.waitForTimeout(500);
        } catch (error) {
            // Ignore iframe interaction errors in load test
        }
    }
    
    async runIframeStressTests() {
        console.log('🖼️  Running iframe stress tests...');
        
        const stressTests = [];
        
        for (let i = 0; i < this.config.iframeTestScenarios; i++) {
            stressTests.push(this.runIframeStressScenario(i));
        }
        
        const results = await Promise.allSettled(stressTests);
        const successful = results.filter(r => r.status === 'fulfilled').length;
        
        console.log(`   Iframe stress tests: ${successful}/${this.config.iframeTestScenarios} successful`);
    }
    
    async runIframeStressScenario(scenarioId) {
        const page = await this.browser.newPage();
        
        try {
            // Create multiple iframes
            await page.setContent(`
                <!DOCTYPE html>
                <html>
                <head><title>Iframe Stress Test ${scenarioId}</title></head>
                <body>
                    ${Array.from({ length: 5 }, (_, i) => 
                        `<iframe src="${this.baseUrl}" width="300" height="200" id="iframe-${i}"></iframe>`
                    ).join('')}
                </body>
                </html>
            `);
            
            // Wait for iframes to load
            await page.waitForTimeout(3000);
            
            // Simulate rapid resize events
            for (let i = 0; i < 10; i++) {
                await page.evaluate((iteration) => {
                    const iframes = document.querySelectorAll('iframe');
                    iframes.forEach((iframe, index) => {
                        iframe.style.height = (300 + iteration * 20 + index * 10) + 'px';
                    });
                }, i);
                
                await page.waitForTimeout(100);
            }
            
            const metrics = await page.metrics();
            
            return {
                scenarioId,
                memoryUsage: metrics.JSHeapUsedSize,
                documents: metrics.Documents,
                nodes: metrics.Nodes
            };
        } finally {
            await page.close();
        }
    }
    
    async runFinalValidation() {
        console.log('✅ Running final validation...');
        
        const page = await this.browser.newPage();
        
        try {
            // Final performance check
            const startTime = Date.now();
            await page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
            const finalLoadTime = Date.now() - startTime;
            
            const finalMetrics = await page.metrics();
            const finalWebVitals = await this.measureWebVitals(page);
            
            // Compare with baseline
            const baselinePerformance = this.testResults.performance.find(p => p.type === 'baseline');
            const performanceDegradation = {
                loadTimeIncrease: finalLoadTime - baselinePerformance.loadTime,
                memoryIncrease: finalMetrics.JSHeapUsedSize - baselinePerformance.metrics.JSHeapUsedSize,
                fcpDegradation: (finalWebVitals.fcp || 0) - (baselinePerformance.webVitals.fcp || 0)
            };
            
            this.testResults.performance.push({
                timestamp: Date.now(),
                type: 'final',
                loadTime: finalLoadTime,
                metrics: finalMetrics,
                webVitals: finalWebVitals,
                degradation: performanceDegradation
            });
            
            console.log(`   Final load time: ${finalLoadTime}ms (${performanceDegradation.loadTimeIncrease >= 0 ? '+' : ''}${performanceDegradation.loadTimeIncrease}ms)`);
            console.log(`   Memory usage: ${(finalMetrics.JSHeapUsedSize / 1024 / 1024).toFixed(1)}MB (${performanceDegradation.memoryIncrease >= 0 ? '+' : ''}${(performanceDegradation.memoryIncrease / 1024 / 1024).toFixed(1)}MB)`);
            
        } finally {
            await page.close();
            
            // Stop memory monitoring
            if (this.memoryMonitor) {
                clearInterval(this.memoryMonitor);
            }
        }
    }
    
    async measureWebVitals(page) {
        // Inject Web Vitals library and measure
        try {
            await page.addScriptTag({ 
                url: 'https://unpkg.com/web-vitals@3/dist/web-vitals.iife.js' 
            });
            
            return await page.evaluate(() => {
                return new Promise((resolve) => {
                    const vitals = {};
                    let collected = 0;
                    const totalVitals = 4;
                    
                    const finish = () => {
                        if (++collected >= totalVitals) {
                            resolve(vitals);
                        }
                    };
                    
                    webVitals.getFCP(metric => { vitals.fcp = metric.value; finish(); });
                    webVitals.getLCP(metric => { vitals.lcp = metric.value; finish(); });
                    webVitals.getFID(metric => { vitals.fid = metric.value; finish(); });
                    webVitals.getCLS(metric => { vitals.cls = metric.value; finish(); });
                    
                    // Timeout fallback
                    setTimeout(() => resolve(vitals), 3000);
                });
            });
        } catch (error) {
            return {};
        }
    }
    
    async generateIntegratedReport() {
        console.log('📊 Generating integrated test report...');
        
        // Calculate summary statistics
        const totalTestDuration = Date.now() - this.testStartTime;
        const loadTestResults = this.testResults.loadTest;
        const memoryData = this.testResults.memoryUsage;
        
        this.testResults.summary = {
            totalDuration: totalTestDuration,
            totalUsers: loadTestResults.length,
            averageSessionDuration: loadTestResults.reduce((sum, user) => sum + user.sessionDuration, 0) / loadTestResults.length,
            peakMemoryUsage: Math.max(...memoryData.map(m => m.jsHeapUsed)),
            memoryLeaks: memoryData.filter(m => m.memoryIncrease > this.config.memoryThreshold).length,
            performanceBaseline: this.testResults.performance.find(p => p.type === 'baseline'),
            performanceFinal: this.testResults.performance.find(p => p.type === 'final'),
            errorCount: this.testResults.errors.length
        };
        
        // Generate reports
        const jsonReportPath = path.join(this.outputDir, `integrated-test-${Date.now()}.json`);
        await fs.writeFile(jsonReportPath, JSON.stringify(this.testResults, null, 2));
        
        const htmlReport = this.generateHTMLReport();
        const htmlReportPath = path.join(this.outputDir, `integrated-test-${Date.now()}.html`);
        await fs.writeFile(htmlReportPath, htmlReport);
        
        console.log(`📄 Reports generated:`);
        console.log(`   JSON: ${jsonReportPath}`);
        console.log(`   HTML: ${htmlReportPath}`);
        
        // Print summary
        console.log('\n📋 Test Summary:');
        console.log(`   Duration: ${(totalTestDuration / 1000).toFixed(1)}s`);
        console.log(`   Users tested: ${this.testResults.summary.totalUsers}`);
        console.log(`   Memory leaks detected: ${this.testResults.summary.memoryLeaks}`);
        console.log(`   Errors: ${this.testResults.summary.errorCount}`);
        
        return this.testResults;
    }
    
    generateHTMLReport() {
        const summary = this.testResults.summary;
        
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Integrated Test Report - Apply iFramer</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #1a1a1a; color: #fff; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px; margin-bottom: 20px; text-align: center; }
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .card { background: #2a2a2a; border-radius: 10px; padding: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.3); }
        .metric { text-align: center; margin: 15px 0; }
        .metric-value { font-size: 2rem; font-weight: bold; color: #4CAF50; }
        .metric-label { color: #aaa; font-size: 0.9rem; }
        .chart-container { position: relative; height: 300px; margin: 15px 0; }
        .status-good { color: #4CAF50; }
        .status-warning { color: #ff9800; }
        .status-error { color: #f44336; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔄 Integrated Test Report</h1>
        <p>Apply iFramer - Performance, Security & Load Testing</p>
        <p><strong>Generated:</strong> ${new Date(this.testResults.timestamp).toLocaleString()}</p>
    </div>
    
    <div class="grid">
        <div class="card">
            <h3>Test Overview</h3>
            <div class="metric">
                <div class="metric-value">${(summary.totalDuration / 1000).toFixed(1)}s</div>
                <div class="metric-label">Total Duration</div>
            </div>
            <div class="metric">
                <div class="metric-value">${summary.totalUsers}</div>
                <div class="metric-label">Concurrent Users</div>
            </div>
            <div class="metric">
                <div class="metric-value">${(summary.averageSessionDuration / 1000).toFixed(1)}s</div>
                <div class="metric-label">Avg Session Duration</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Performance Metrics</h3>
            <div class="metric">
                <div class="metric-value">${summary.performanceFinal.loadTime}ms</div>
                <div class="metric-label">Final Load Time</div>
            </div>
            <div class="metric">
                <div class="metric-value ${summary.performanceFinal.degradation.loadTimeIncrease > 1000 ? 'status-error' : summary.performanceFinal.degradation.loadTimeIncrease > 500 ? 'status-warning' : 'status-good'}">${summary.performanceFinal.degradation.loadTimeIncrease >= 0 ? '+' : ''}${summary.performanceFinal.degradation.loadTimeIncrease}ms</div>
                <div class="metric-label">Performance Change</div>
            </div>
            <div class="metric">
                <div class="metric-value">${summary.performanceFinal.webVitals.fcp || 'N/A'}ms</div>
                <div class="metric-label">First Contentful Paint</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Memory Analysis</h3>
            <div class="metric">
                <div class="metric-value">${(summary.peakMemoryUsage / 1024 / 1024).toFixed(1)}MB</div>
                <div class="metric-label">Peak Memory Usage</div>
            </div>
            <div class="metric">
                <div class="metric-value ${summary.memoryLeaks > 0 ? 'status-error' : 'status-good'}">${summary.memoryLeaks}</div>
                <div class="metric-label">Memory Leaks Detected</div>
            </div>
            <div class="metric">
                <div class="metric-value">${(summary.performanceFinal.degradation.memoryIncrease / 1024 / 1024).toFixed(1)}MB</div>
                <div class="metric-label">Memory Growth</div>
            </div>
        </div>
        
        <div class="card">
            <h3>Test Results</h3>
            <div class="metric">
                <div class="metric-value ${summary.errorCount === 0 ? 'status-good' : 'status-error'}">${summary.errorCount}</div>
                <div class="metric-label">Errors</div>
            </div>
            <div class="metric">
                <div class="metric-value">${this.testResults.loadTest.length}</div>
                <div class="metric-label">Successful Sessions</div>
            </div>
            <div class="metric">
                <div class="metric-value">${((this.testResults.loadTest.length / this.config.maxConcurrentUsers) * 100).toFixed(1)}%</div>
                <div class="metric-label">Success Rate</div>
            </div>
        </div>
    </div>
    
    <div class="card">
        <h3>Memory Usage Over Time</h3>
        <div class="chart-container">
            <canvas id="memoryChart"></canvas>
        </div>
    </div>
    
    <div class="card">
        <h3>User Load Distribution</h3>
        <div class="chart-container">
            <canvas id="loadChart"></canvas>
        </div>
    </div>

    <script>
        // Memory usage chart
        const memoryCtx = document.getElementById('memoryChart').getContext('2d');
        const memoryData = ${JSON.stringify(this.testResults.memoryUsage)};
        
        new Chart(memoryCtx, {
            type: 'line',
            data: {
                labels: memoryData.map(m => new Date(m.timestamp).toLocaleTimeString()),
                datasets: [{
                    label: 'Memory Usage (MB)',
                    data: memoryData.map(m => (m.jsHeapUsed / 1024 / 1024).toFixed(1)),
                    borderColor: '#ff6b6b',
                    backgroundColor: 'rgba(255, 107, 107, 0.1)',
                    tension: 0.4
                }, {
                    label: 'Active Users',
                    data: memoryData.map(m => m.activeUsers),
                    borderColor: '#4ecdc4',
                    backgroundColor: 'rgba(78, 205, 196, 0.1)',
                    tension: 0.4,
                    yAxisID: 'y1'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, grid: { color: '#444' }, title: { display: true, text: 'Memory (MB)' } },
                    y1: { type: 'linear', display: true, position: 'right', beginAtZero: true, title: { display: true, text: 'Users' } },
                    x: { grid: { color: '#444' } }
                },
                plugins: { legend: { labels: { color: '#fff' } } }
            }
        });
        
        // Load distribution chart
        const loadCtx = document.getElementById('loadChart').getContext('2d');
        const loadData = ${JSON.stringify(this.testResults.loadTest)};
        
        const sessionDurations = loadData.map(l => (l.sessionDuration / 1000).toFixed(1));
        
        new Chart(loadCtx, {
            type: 'histogram',
            data: {
                datasets: [{
                    label: 'Session Duration Distribution',
                    data: sessionDurations,
                    backgroundColor: 'rgba(69, 183, 209, 0.6)',
                    borderColor: '#45b7d1',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { labels: { color: '#fff' } } },
                scales: {
                    x: { title: { display: true, text: 'Session Duration (seconds)' }, grid: { color: '#444' } },
                    y: { title: { display: true, text: 'Number of Users' }, grid: { color: '#444' } }
                }
            }
        });
    </script>
</body>
</html>
        `;
    }
    
    async cleanup() {
        if (this.browser) {
            await this.browser.close();
        }
        
        if (this.memoryMonitor) {
            clearInterval(this.memoryMonitor);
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
        
        if (key === 'duration') options.testDuration = parseInt(value) * 1000;
        else if (key === 'users') options.maxUsers = parseInt(value);
        else if (key === 'scenarios') options.scenarios = parseInt(value);
        else if (key === 'url') options.baseUrl = value;
        else if (key === 'proxy') options.proxyUrl = value;
        else if (key === 'output') options.outputDir = value;
        else options[key] = value;
    }
    
    const suite = new IntegratedTestSuite(options);
    
    suite.initialize()
        .then(() => suite.runIntegratedTests())
        .then(() => suite.cleanup())
        .catch(console.error);
}

module.exports = IntegratedTestSuite;