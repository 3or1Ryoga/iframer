#!/usr/bin/env node

/**
 * Apply iFramer - Advanced Performance Monitoring
 * 
 * Real-time performance monitoring with alerts, memory leak detection,
 * and continuous Core Web Vitals measurement.
 * 
 * PRESIDENT加速指示対応: 高度測定機能実装
 */

const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');
const EventEmitter = require('events');

class AdvancedPerformanceMonitor extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.baseUrl = options.baseUrl || 'http://localhost:3000';
        this.measureInterval = options.measureInterval || 10000; // 10 seconds
        this.historyRetention = options.historyRetention || 24 * 60 * 60 * 1000; // 24 hours
        this.outputDir = options.outputDir || './performance-monitoring';
        
        // Alert thresholds (PRESIDENT specifications)
        this.thresholds = {
            fcp: options.fcpThreshold || 2000,    // 2 seconds
            tti: options.ttiThreshold || 3000,    // 3 seconds
            cls: options.clsThreshold || 0.1,
            memoryGrowth: options.memoryThreshold || 50 * 1024 * 1024, // 50MB
            ...options.thresholds
        };
        
        this.browser = null;
        this.monitoringActive = false;
        this.performanceHistory = [];
        this.lastMemoryUsage = 0;
        this.alertCount = 0;
        
        this.setupEventHandlers();
    }
    
    setupEventHandlers() {
        this.on('performance-alert', this.handlePerformanceAlert.bind(this));
        this.on('memory-leak', this.handleMemoryLeak.bind(this));
        this.on('measurement-complete', this.updateDashboard.bind(this));
        
        // Graceful shutdown
        process.on('SIGINT', () => this.stop());
        process.on('SIGTERM', () => this.stop());
    }
    
    async start() {
        console.log('🚀 Starting Advanced Performance Monitoring...');
        console.log(`📊 Target URL: ${this.baseUrl}`);
        console.log(`⏱️  Measurement interval: ${this.measureInterval / 1000}s`);
        console.log(`🎯 Alert thresholds: FCP ${this.thresholds.fcp}ms, TTI ${this.thresholds.tti}ms`);
        
        await this.initializeEnvironment();
        await this.launchBrowser();
        
        this.monitoringActive = true;
        this.startContinuousMonitoring();
        
        console.log('✅ Advanced Performance Monitoring started!');
        console.log('🌐 Dashboard: http://localhost:8082/dashboard');
    }
    
    async initializeEnvironment() {
        try {
            await fs.mkdir(this.outputDir, { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'reports'), { recursive: true });
            await fs.mkdir(path.join(this.outputDir, 'alerts'), { recursive: true });
            
            // Create real-time dashboard
            await this.createDashboard();
            
            console.log(`📁 Output directory: ${this.outputDir}`);
        } catch (error) {
            console.error('Failed to initialize environment:', error);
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
                '--disable-gpu',
                '--memory-pressure-off',
                '--disable-background-networking',
                '--disable-default-apps',
                '--disable-extensions',
                '--disable-sync',
                '--disable-translate',
                '--hide-scrollbars',
                '--metrics-recording-only',
                '--mute-audio',
                '--no-default-browser-check',
                '--no-first-run',
                '--safebrowsing-disable-auto-update'
            ]
        });
        
        console.log('🌐 Browser launched successfully');
    }
    
    async startContinuousMonitoring() {
        console.log('📈 Starting continuous performance measurement...');
        
        while (this.monitoringActive) {
            try {
                const measurement = await this.performMeasurement();
                this.processMeasurement(measurement);
                
                // Emit event for real-time updates
                this.emit('measurement-complete', measurement);
                
                await this.sleep(this.measureInterval);
            } catch (error) {
                console.error('❌ Measurement error:', error.message);
                this.alertCount++;
                
                // Auto-restart browser if too many errors
                if (this.alertCount > 5) {
                    console.log('🔄 Restarting browser due to multiple errors...');
                    await this.restartBrowser();
                    this.alertCount = 0;
                }
                
                await this.sleep(5000); // Wait before retry
            }
        }
    }
    
    async performMeasurement() {
        const page = await this.browser.newPage();
        const startTime = Date.now();
        
        // Enable performance timeline
        await page.setCacheEnabled(false);
        await page.evaluateOnNewDocument(() => {
            window.performanceMetrics = [];
        });
        
        try {
            // Navigate and wait for load
            await page.goto(this.baseUrl, { 
                waitUntil: 'networkidle0',
                timeout: 30000 
            });
            
            // Collect comprehensive metrics
            const metrics = await this.collectMetrics(page);
            const coreWebVitals = await this.measureCoreWebVitals(page);
            const memoryUsage = await this.getMemoryUsage(page);
            const networkMetrics = await this.getNetworkMetrics(page);
            
            const measurement = {
                timestamp: Date.now(),
                loadTime: Date.now() - startTime,
                url: this.baseUrl,
                metrics,
                coreWebVitals,
                memoryUsage,
                networkMetrics,
                browserMetrics: await page.metrics()
            };
            
            return measurement;
        } finally {
            await page.close();
        }
    }
    
    async collectMetrics(page) {
        return await page.evaluate(() => {
            const navigation = performance.getEntriesByType('navigation')[0];
            const paint = performance.getEntriesByType('paint');
            
            return {
                navigation: navigation ? {
                    domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
                    loadComplete: navigation.loadEventEnd - navigation.loadEventStart,
                    responseTime: navigation.responseEnd - navigation.requestStart,
                    domInteractive: navigation.domInteractive - navigation.navigationStart,
                    domComplete: navigation.domComplete - navigation.navigationStart
                } : null,
                paint: paint.reduce((acc, entry) => {
                    acc[entry.name.replace('-', '_')] = entry.startTime;
                    return acc;
                }, {}),
                resources: performance.getEntriesByType('resource').length,
                now: performance.now()
            };
        });
    }
    
    async measureCoreWebVitals(page) {
        // Inject Web Vitals measurement
        await page.addScriptTag({ 
            url: 'https://unpkg.com/web-vitals@3/dist/web-vitals.iife.js' 
        });
        
        return await page.evaluate(() => {
            return new Promise((resolve) => {
                const vitals = {};
                let collected = 0;
                const totalVitals = 4; // FCP, LCP, FID, CLS
                
                const finish = () => {
                    if (++collected >= totalVitals) {
                        resolve(vitals);
                    }
                };
                
                webVitals.getFCP(metric => { vitals.fcp = metric.value; finish(); });
                webVitals.getLCP(metric => { vitals.lcp = metric.value; finish(); });
                webVitals.getFID(metric => { vitals.fid = metric.value; finish(); });
                webVitals.getCLS(metric => { vitals.cls = metric.value; finish(); });
                
                // Timeout after 5 seconds
                setTimeout(() => resolve(vitals), 5000);
            });
        });
    }
    
    async getMemoryUsage(page) {
        const metrics = await page.metrics();
        return {
            jsHeapUsedSize: metrics.JSHeapUsedSize,
            jsHeapTotalSize: metrics.JSHeapTotalSize,
            jsHeapSizeLimit: metrics.JSHeapSizeLimit,
            usedPercentage: (metrics.JSHeapUsedSize / metrics.JSHeapTotalSize) * 100
        };
    }
    
    async getNetworkMetrics(page) {
        return await page.evaluate(() => {
            const resources = performance.getEntriesByType('resource');
            
            return {
                totalRequests: resources.length,
                totalSize: resources.reduce((sum, r) => sum + (r.transferSize || 0), 0),
                totalDuration: resources.reduce((sum, r) => sum + r.duration, 0),
                averageDuration: resources.length > 0 
                    ? resources.reduce((sum, r) => sum + r.duration, 0) / resources.length 
                    : 0,
                slowRequests: resources.filter(r => r.duration > 1000).length
            };
        });
    }
    
    processMeasurement(measurement) {
        // Add to history
        this.performanceHistory.push(measurement);
        
        // Clean old data (24 hours retention)
        const cutoff = Date.now() - this.historyRetention;
        this.performanceHistory = this.performanceHistory.filter(m => m.timestamp > cutoff);
        
        // Check for performance alerts
        this.checkPerformanceThresholds(measurement);
        
        // Check for memory leaks
        this.checkMemoryLeak(measurement);
        
        // Log current status
        this.logMeasurement(measurement);
    }
    
    checkPerformanceThresholds(measurement) {
        const alerts = [];
        const { coreWebVitals } = measurement;
        
        if (coreWebVitals.fcp > this.thresholds.fcp) {
            alerts.push({
                type: 'fcp',
                value: coreWebVitals.fcp,
                threshold: this.thresholds.fcp,
                severity: 'warning'
            });
        }
        
        if (coreWebVitals.lcp > this.thresholds.tti) {
            alerts.push({
                type: 'lcp',
                value: coreWebVitals.lcp,
                threshold: this.thresholds.tti,
                severity: 'warning'
            });
        }
        
        if (coreWebVitals.cls > this.thresholds.cls) {
            alerts.push({
                type: 'cls',
                value: coreWebVitals.cls,
                threshold: this.thresholds.cls,
                severity: 'error'
            });
        }
        
        if (measurement.loadTime > 5000) {
            alerts.push({
                type: 'load-time',
                value: measurement.loadTime,
                threshold: 5000,
                severity: 'warning'
            });
        }
        
        if (alerts.length > 0) {
            this.emit('performance-alert', {
                timestamp: measurement.timestamp,
                alerts,
                measurement
            });
        }
    }
    
    checkMemoryLeak(measurement) {
        const currentMemory = measurement.memoryUsage.jsHeapUsedSize;
        
        if (this.lastMemoryUsage > 0) {
            const memoryIncrease = currentMemory - this.lastMemoryUsage;
            
            if (memoryIncrease > this.thresholds.memoryGrowth) {
                this.emit('memory-leak', {
                    timestamp: measurement.timestamp,
                    currentMemory,
                    previousMemory: this.lastMemoryUsage,
                    increase: memoryIncrease,
                    measurement
                });
            }
        }
        
        this.lastMemoryUsage = currentMemory;
    }
    
    async handlePerformanceAlert(alertData) {
        const { alerts, timestamp } = alertData;
        
        console.log(`🚨 PERFORMANCE ALERT (${new Date(timestamp).toLocaleTimeString()})`);
        alerts.forEach(alert => {
            console.log(`   ${alert.severity.toUpperCase()}: ${alert.type} = ${alert.value} (threshold: ${alert.threshold})`);
        });
        
        // Save alert to file
        const alertFile = path.join(this.outputDir, 'alerts', `alert-${timestamp}.json`);
        await fs.writeFile(alertFile, JSON.stringify(alertData, null, 2));
        
        // Update alert dashboard
        await this.updateAlertDashboard(alertData);
    }
    
    async handleMemoryLeak(memoryData) {
        const { increase, currentMemory, timestamp } = memoryData;
        
        console.log(`🧠 MEMORY LEAK DETECTED (${new Date(timestamp).toLocaleTimeString()})`);
        console.log(`   Memory increase: ${(increase / 1024 / 1024).toFixed(2)}MB`);
        console.log(`   Current usage: ${(currentMemory / 1024 / 1024).toFixed(2)}MB`);
        
        // Force garbage collection if possible
        if (global.gc) {
            global.gc();
            console.log('   🗑️  Forced garbage collection');
        }
        
        // Save memory report
        const memoryFile = path.join(this.outputDir, 'alerts', `memory-${timestamp}.json`);
        await fs.writeFile(memoryFile, JSON.stringify(memoryData, null, 2));
    }
    
    logMeasurement(measurement) {
        const time = new Date(measurement.timestamp).toLocaleTimeString();
        const { coreWebVitals, memoryUsage, loadTime } = measurement;
        
        console.log(`📊 [${time}] Load: ${loadTime}ms | FCP: ${coreWebVitals.fcp || 'N/A'}ms | LCP: ${coreWebVitals.lcp || 'N/A'}ms | Memory: ${(memoryUsage.jsHeapUsedSize / 1024 / 1024).toFixed(1)}MB`);
    }
    
    async updateDashboard(measurement) {
        // Save latest measurement for dashboard
        const dashboardData = {
            latest: measurement,
            history: this.performanceHistory.slice(-100), // Last 100 measurements
            alerts: await this.getRecentAlerts(),
            summary: this.calculateSummary()
        };
        
        const dashboardFile = path.join(this.outputDir, 'dashboard-data.json');
        await fs.writeFile(dashboardFile, JSON.stringify(dashboardData, null, 2));
    }
    
    async createDashboard() {
        const dashboardHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Apply iFramer - Performance Dashboard</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #1a1a1a; color: #fff; padding: 20px;
        }
        .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 20px; border-radius: 10px; margin-bottom: 20px; text-align: center;
        }
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .card { 
            background: #2a2a2a; border-radius: 10px; padding: 20px; 
            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        }
        .metric { text-align: center; margin: 10px 0; }
        .metric-value { font-size: 2rem; font-weight: bold; color: #4CAF50; }
        .metric-label { font-size: 0.9rem; color: #aaa; margin-top: 5px; }
        .alert { background: #ff4444; color: white; padding: 10px; border-radius: 5px; margin: 5px 0; }
        .warning { background: #ff9800; }
        .chart-container { position: relative; height: 300px; margin: 15px 0; }
        .status-indicator { 
            display: inline-block; width: 12px; height: 12px; border-radius: 50%; 
            margin-right: 8px; background: #4CAF50;
        }
        .status-warning { background: #ff9800; }
        .status-error { background: #ff4444; }
        .live-indicator { 
            animation: pulse 2s infinite; background: #4CAF50; 
            padding: 5px 10px; border-radius: 15px; font-size: 0.8rem;
        }
        @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }
    </style>
</head>
<body>
    <div class="header">
        <h1>🚀 Apply iFramer - Performance Dashboard</h1>
        <p>Real-time performance monitoring with advanced analytics</p>
        <span class="live-indicator">🔴 LIVE</span>
    </div>
    
    <div class="grid">
        <div class="card">
            <h3>Current Status</h3>
            <div id="current-status">Loading...</div>
        </div>
        
        <div class="card">
            <h3>Core Web Vitals</h3>
            <div id="web-vitals">
                <div class="metric">
                    <div class="metric-value" id="fcp-value">--</div>
                    <div class="metric-label">First Contentful Paint (ms)</div>
                </div>
                <div class="metric">
                    <div class="metric-value" id="lcp-value">--</div>
                    <div class="metric-label">Largest Contentful Paint (ms)</div>
                </div>
                <div class="metric">
                    <div class="metric-value" id="cls-value">--</div>
                    <div class="metric-label">Cumulative Layout Shift</div>
                </div>
            </div>
        </div>
        
        <div class="card">
            <h3>Memory Usage</h3>
            <div class="chart-container">
                <canvas id="memory-chart"></canvas>
            </div>
        </div>
        
        <div class="card">
            <h3>Performance Trends</h3>
            <div class="chart-container">
                <canvas id="performance-chart"></canvas>
            </div>
        </div>
        
        <div class="card">
            <h3>Recent Alerts</h3>
            <div id="alerts-container">No alerts</div>
        </div>
        
        <div class="card">
            <h3>Network Metrics</h3>
            <div id="network-metrics">Loading...</div>
        </div>
    </div>

    <script>
        let memoryChart, performanceChart;
        let dashboardData = null;
        
        function initializeCharts() {
            // Memory Chart
            const memoryCtx = document.getElementById('memory-chart').getContext('2d');
            memoryChart = new Chart(memoryCtx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Memory Usage (MB)',
                        data: [],
                        borderColor: '#ff6b6b',
                        backgroundColor: 'rgba(255, 107, 107, 0.1)',
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true, grid: { color: '#444' } },
                        x: { grid: { color: '#444' } }
                    },
                    plugins: { legend: { labels: { color: '#fff' } } }
                }
            });
            
            // Performance Chart
            const perfCtx = document.getElementById('performance-chart').getContext('2d');
            performanceChart = new Chart(perfCtx, {
                type: 'line',
                data: {
                    labels: [],
                    datasets: [
                        {
                            label: 'Load Time (ms)',
                            data: [],
                            borderColor: '#4ecdc4',
                            backgroundColor: 'rgba(78, 205, 196, 0.1)',
                            tension: 0.4
                        },
                        {
                            label: 'FCP (ms)',
                            data: [],
                            borderColor: '#45b7d1',
                            backgroundColor: 'rgba(69, 183, 209, 0.1)',
                            tension: 0.4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: { beginAtZero: true, grid: { color: '#444' } },
                        x: { grid: { color: '#444' } }
                    },
                    plugins: { legend: { labels: { color: '#fff' } } }
                }
            });
        }
        
        function updateDashboard() {
            fetch('/dashboard-data.json')
                .then(response => response.json())
                .then(data => {
                    dashboardData = data;
                    updateCurrentStatus(data.latest);
                    updateWebVitals(data.latest.coreWebVitals);
                    updateCharts(data.history);
                    updateAlerts(data.alerts);
                    updateNetworkMetrics(data.latest.networkMetrics);
                })
                .catch(error => console.error('Failed to update dashboard:', error));
        }
        
        function updateCurrentStatus(latest) {
            const status = document.getElementById('current-status');
            const time = new Date(latest.timestamp).toLocaleTimeString();
            const loadTime = latest.loadTime;
            const memoryMB = (latest.memoryUsage.jsHeapUsedSize / 1024 / 1024).toFixed(1);
            
            const statusColor = loadTime < 3000 ? 'status-indicator' : 
                               loadTime < 5000 ? 'status-indicator status-warning' : 
                               'status-indicator status-error';
            
            status.innerHTML = \`
                <p><span class="\${statusColor}"></span>Last updated: \${time}</p>
                <p>Load time: \${loadTime}ms</p>
                <p>Memory usage: \${memoryMB}MB</p>
            \`;
        }
        
        function updateWebVitals(vitals) {
            document.getElementById('fcp-value').textContent = vitals.fcp ? Math.round(vitals.fcp) : '--';
            document.getElementById('lcp-value').textContent = vitals.lcp ? Math.round(vitals.lcp) : '--';
            document.getElementById('cls-value').textContent = vitals.cls ? vitals.cls.toFixed(3) : '--';
            
            // Color coding
            const fcpEl = document.getElementById('fcp-value');
            fcpEl.style.color = (vitals.fcp || 0) < 2000 ? '#4CAF50' : 
                               (vitals.fcp || 0) < 4000 ? '#ff9800' : '#f44336';
        }
        
        function updateCharts(history) {
            const last50 = history.slice(-50);
            const labels = last50.map(h => new Date(h.timestamp).toLocaleTimeString());
            
            // Memory chart
            const memoryData = last50.map(h => (h.memoryUsage.jsHeapUsedSize / 1024 / 1024).toFixed(1));
            memoryChart.data.labels = labels;
            memoryChart.data.datasets[0].data = memoryData;
            memoryChart.update('none');
            
            // Performance chart
            const loadTimeData = last50.map(h => h.loadTime);
            const fcpData = last50.map(h => h.coreWebVitals.fcp || 0);
            
            performanceChart.data.labels = labels;
            performanceChart.data.datasets[0].data = loadTimeData;
            performanceChart.data.datasets[1].data = fcpData;
            performanceChart.update('none');
        }
        
        function updateAlerts(alerts) {
            const container = document.getElementById('alerts-container');
            
            if (!alerts || alerts.length === 0) {
                container.innerHTML = '<p>No recent alerts</p>';
                return;
            }
            
            container.innerHTML = alerts.slice(-10).map(alert => {
                const time = new Date(alert.timestamp).toLocaleTimeString();
                const alertClass = alert.severity === 'error' ? 'alert' : 'alert warning';
                
                return \`
                    <div class="\${alertClass}">
                        <strong>\${time}</strong>: \${alert.type} exceeded threshold
                    </div>
                \`;
            }).join('');
        }
        
        function updateNetworkMetrics(metrics) {
            const container = document.getElementById('network-metrics');
            container.innerHTML = \`
                <div class="metric">
                    <div class="metric-value">\${metrics.totalRequests}</div>
                    <div class="metric-label">Total Requests</div>
                </div>
                <div class="metric">
                    <div class="metric-value">\${(metrics.totalSize / 1024).toFixed(1)}KB</div>
                    <div class="metric-label">Total Size</div>
                </div>
                <div class="metric">
                    <div class="metric-value">\${metrics.averageDuration.toFixed(0)}ms</div>
                    <div class="metric-label">Average Duration</div>
                </div>
            \`;
        }
        
        // Initialize dashboard
        document.addEventListener('DOMContentLoaded', () => {
            initializeCharts();
            updateDashboard();
            
            // Update every 10 seconds
            setInterval(updateDashboard, 10000);
        });
    </script>
</body>
</html>
        `;
        
        const dashboardPath = path.join(this.outputDir, 'dashboard.html');
        await fs.writeFile(dashboardPath, dashboardHtml);
        
        console.log(`📊 Dashboard created: ${dashboardPath}`);
    }
    
    async getRecentAlerts() {
        try {
            const alertsDir = path.join(this.outputDir, 'alerts');
            const files = await fs.readdir(alertsDir);
            const recentFiles = files
                .filter(f => f.startsWith('alert-'))
                .sort()
                .slice(-10);
            
            const alerts = [];
            for (const file of recentFiles) {
                const content = await fs.readFile(path.join(alertsDir, file), 'utf8');
                alerts.push(JSON.parse(content));
            }
            
            return alerts;
        } catch {
            return [];
        }
    }
    
    calculateSummary() {
        if (this.performanceHistory.length === 0) return null;
        
        const recent = this.performanceHistory.slice(-20);
        
        return {
            averageLoadTime: recent.reduce((sum, m) => sum + m.loadTime, 0) / recent.length,
            averageFCP: recent.reduce((sum, m) => sum + (m.coreWebVitals.fcp || 0), 0) / recent.length,
            averageMemory: recent.reduce((sum, m) => sum + m.memoryUsage.jsHeapUsedSize, 0) / recent.length,
            measurementCount: this.performanceHistory.length,
            lastMeasurement: recent[recent.length - 1]?.timestamp
        };
    }
    
    async restartBrowser() {
        if (this.browser) {
            await this.browser.close();
        }
        await this.launchBrowser();
    }
    
    async generateReport() {
        const reportData = {
            timestamp: Date.now(),
            duration: Date.now() - (this.performanceHistory[0]?.timestamp || Date.now()),
            summary: this.calculateSummary(),
            history: this.performanceHistory,
            alerts: await this.getRecentAlerts(),
            configuration: {
                baseUrl: this.baseUrl,
                measureInterval: this.measureInterval,
                thresholds: this.thresholds
            }
        };
        
        const reportFile = path.join(this.outputDir, 'reports', `report-${Date.now()}.json`);
        await fs.writeFile(reportFile, JSON.stringify(reportData, null, 2));
        
        console.log(`📄 Report generated: ${reportFile}`);
        return reportData;
    }
    
    async stop() {
        console.log('🛑 Stopping Advanced Performance Monitoring...');
        
        this.monitoringActive = false;
        
        if (this.browser) {
            await this.browser.close();
        }
        
        await this.generateReport();
        
        console.log('✅ Monitoring stopped successfully');
        process.exit(0);
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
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
        
        if (key === 'interval') options.measureInterval = parseInt(value) * 1000;
        else if (key === 'fcp-threshold') options.fcpThreshold = parseInt(value);
        else if (key === 'tti-threshold') options.ttiThreshold = parseInt(value);
        else if (key === 'url') options.baseUrl = value;
        else if (key === 'output') options.outputDir = value;
        else options[key] = value;
    }
    
    const monitor = new AdvancedPerformanceMonitor(options);
    
    monitor.start().catch(console.error);
}

module.exports = AdvancedPerformanceMonitor;