/**
 * Google Apps Script Deployment and Environment Setup
 * デプロイメント用スクリプト
 */

/**
 * 初回デプロイメント用セットアップ
 * 手動実行: GAS エディタから直接実行
 */
function initialSetup() {
  try {
    console.log('=== 初回セットアップ開始 ===');
    
    // 1. 必要な権限を確認
    const permissionStatus = checkPermissions();
    if (!permissionStatus.success) {
      throw new Error('権限チェックに失敗: ' + permissionStatus.message);
    }
    
    // 2. スプレッドシートの作成または確認
    const sheetSetup = setupSpreadsheet();
    console.log('スプレッドシート設定完了:', sheetSetup.spreadsheetId);
    
    // 3. Drive フォルダーの初期化
    const driveSetup = initializeDriveFolders();
    console.log('Drive フォルダー初期化完了:', driveSetup);
    
    // 4. 環境変数の設定確認
    const envCheck = validateEnvironmentVariables();
    if (!envCheck.success) {
      console.warn('環境変数の設定が不完全:', envCheck.missing);
    }
    
    // 5. テストデータの投入
    const testDataSetup = setupTestData();
    console.log('テストデータ投入完了:', testDataSetup);
    
    // 6. メールテンプレートの初期化
    const emailSetup = setupEmailTemplates();
    console.log('メールテンプレート初期化完了:', emailSetup);
    
    // 7. Web App のデプロイURL確認
    const webAppInfo = getWebAppInfo();
    console.log('Web App 情報:', webAppInfo);
    
    console.log('=== 初回セットアップ完了 ===');
    
    return {
      success: true,
      message: 'Setup completed successfully',
      spreadsheetId: sheetSetup.spreadsheetId,
      webAppUrl: webAppInfo.url,
      drivefolders: driveSetup,
      emailTemplates: emailSetup,
      timestamp: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('セットアップエラー:', error);
    return {
      success: false,
      error: error.toString(),
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * 権限チェック
 */
function checkPermissions() {
  try {
    // Google Sheets API
    SpreadsheetApp.getActiveSpreadsheet || SpreadsheetApp.create('permission-test');
    
    // Google Drive API
    DriveApp.getRootFolder();
    
    // Gmail API (オプション)
    try {
      GmailApp.getInboxThreads(0, 1);
    } catch (e) {
      console.warn('Gmail API access limited:', e.message);
    }
    
    // Properties Service
    PropertiesService.getScriptProperties();
    
    // Cache Service
    CacheService.getScriptCache();
    
    return {
      success: true,
      message: 'All required permissions are available'
    };
  } catch (error) {
    return {
      success: false,
      message: error.toString()
    };
  }
}

/**
 * スプレッドシート設定
 */
function setupSpreadsheet() {
  try {
    let spreadsheetId = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
    let spreadsheet;
    
    if (spreadsheetId) {
      try {
        spreadsheet = SpreadsheetApp.openById(spreadsheetId);
        console.log('既存のスプレッドシートを使用:', spreadsheetId);
      } catch (e) {
        console.log('指定されたスプレッドシートが見つからないため、新規作成します');
        spreadsheet = null;
      }
    }
    
    if (!spreadsheet) {
      // 新規スプレッドシート作成
      spreadsheet = SpreadsheetApp.create('Job Application System Database');
      spreadsheetId = spreadsheet.getId();
      
      // 環境変数に保存
      PropertiesService.getScriptProperties().setProperty('SHEET_ID', spreadsheetId);
      console.log('新しいスプレッドシートを作成:', spreadsheetId);
    }
    
    // シートの初期化
    const initResult = initializeSheets();
    
    return {
      success: true,
      spreadsheetId: spreadsheetId,
      spreadsheetUrl: spreadsheet.getUrl(),
      initialized: initResult
    };
    
  } catch (error) {
    throw new Error('スプレッドシート設定エラー: ' + error.toString());
  }
}

/**
 * 環境変数の検証
 */
function validateEnvironmentVariables() {
  const properties = PropertiesService.getScriptProperties();
  const requiredVars = [
    'SHEET_ID',
    // 'API_KEY', // オプション
    // 'NOTIFICATION_EMAIL' // オプション
  ];
  
  const optionalVars = [
    'API_KEY',
    'NOTIFICATION_EMAIL',
    'CORS_ORIGINS',
    'MAX_FILE_SIZE',
    'RATE_LIMIT'
  ];
  
  const current = properties.getProperties();
  const missing = [];
  const present = [];
  
  // 必須変数チェック
  requiredVars.forEach(varName => {
    if (!current[varName]) {
      missing.push(varName);
    } else {
      present.push(varName);
    }
  });
  
  // オプション変数チェック
  optionalVars.forEach(varName => {
    if (current[varName]) {
      present.push(varName);
    }
  });
  
  // 不足している必須変数があれば設定
  if (missing.includes('SHEET_ID') && !current['SHEET_ID']) {
    // SHEET_IDが設定されていない場合はsetupSpreadsheetで設定される
  }
  
  return {
    success: missing.length === 0,
    present: present,
    missing: missing,
    recommendations: getEnvironmentRecommendations(missing, current)
  };
}

/**
 * 環境変数の推奨設定
 */
function getEnvironmentRecommendations(missing, current) {
  const recommendations = [];
  
  if (!current['API_KEY']) {
    recommendations.push({
      key: 'API_KEY',
      value: 'gas-api-' + Date.now(),
      description: 'API アクセス用キー'
    });
  }
  
  if (!current['NOTIFICATION_EMAIL']) {
    recommendations.push({
      key: 'NOTIFICATION_EMAIL',
      value: 'admin@yourdomain.com',
      description: '管理者通知用メールアドレス'
    });
  }
  
  if (!current['CORS_ORIGINS']) {
    recommendations.push({
      key: 'CORS_ORIGINS',
      value: 'http://localhost:3000,https://yourdomain.com',
      description: 'CORS許可オリジン'
    });
  }
  
  if (!current['MAX_FILE_SIZE']) {
    recommendations.push({
      key: 'MAX_FILE_SIZE',
      value: '5242880',
      description: '最大ファイルサイズ (5MB)'
    });
  }
  
  if (!current['RATE_LIMIT']) {
    recommendations.push({
      key: 'RATE_LIMIT',
      value: '100',
      description: '分あたりリクエスト制限'
    });
  }
  
  return recommendations;
}

/**
 * テストデータの投入
 */
function setupTestData() {
  try {
    // Companies データの投入
    const companiesSetup = setupCompaniesTestData();
    console.log('企業データ投入完了:', companiesSetup);
    
    // Jobs データの投入（sample-jobs.jsonから）
    // 注意: Apps Script では外部ファイルを直接読み込めないため
    // データは直接埋め込むか、別の方法で取得する必要があります
    const jobsSetup = setupJobsTestData();
    console.log('求人データ投入完了:', jobsSetup);
    
    // Settings データの投入
    const settingsSetup = setupSettingsData();
    console.log('設定データ投入完了:', settingsSetup);
    
    return {
      companies: companiesSetup,
      jobs: jobsSetup,
      settings: settingsSetup
    };
    
  } catch (error) {
    console.error('テストデータ投入エラー:', error);
    throw error;
  }
}

/**
 * 企業テストデータの投入
 */
function setupCompaniesTestData() {
  const sheet = getSpreadsheet().getSheetByName('Companies');
  if (!sheet) {
    throw new Error('Companies sheet not found');
  }
  
  // 既存データチェック
  if (sheet.getLastRow() > 1) {
    console.log('Companies データは既に存在します');
    return { skipped: true, reason: 'Data already exists' };
  }
  
  // サンプル企業データ
  const companies = [
    ['COMP001', 'テックソリューション株式会社', '', 'https://techsolution.example.com', 'IT・ソフトウェア', '101-300名', 2010, '東京都渋谷区', '最新のWeb技術を活用したソリューション開発', 'イノベーションとチームワーク', 'フルリモート、書籍購入費支給', 'React,Node.js,AWS', 4.2, 28],
    ['COMP002', 'クリエイティブデザイン株式会社', '', 'https://creative-design.example.com', 'デザイン', '51-100名', 2015, '大阪府大阪市', 'ユーザー中心設計のデザイン会社', 'クリエイティビティ重視', 'デザインツール支給', 'Figma,Adobe XD', 4.0, 15],
    ['COMP003', 'ビジネスソリューション株式会社', '', 'https://business-sol.example.com', 'コンサルティング', '501-1000名', 2005, '愛知県名古屋市', '企業の課題解決をサポート', '結果重視の文化', '成果報酬制', '営業,コンサルティング', 3.8, 45]
  ];
  
  // データ投入
  if (companies.length > 0) {
    sheet.getRange(2, 1, companies.length, companies[0].length).setValues(companies);
  }
  
  return { inserted: companies.length };
}

/**
 * 求人テストデータの投入
 */
function setupJobsTestData() {
  const sheet = getSpreadsheet().getSheetByName('Jobs');
  if (!sheet) {
    throw new Error('Jobs sheet not found');
  }
  
  // 既存データチェック
  if (sheet.getLastRow() > 1) {
    console.log('Jobs データは既に存在します');
    return { skipped: true, reason: 'Data already exists' };
  }
  
  // サンプル求人データ（一部のみ）
  const jobs = [
    ['JOB001', 'フロントエンドエンジニア', 'COMP001', 'テックソリューション株式会社', '東京都渋谷区', 'エンジニア', 500000, 800000, '正社員', '中級（3-5年）', 'React開発者募集', 'React経験3年以上', 'リモートワーク可', 'React,TypeScript', new Date('2025-01-15'), new Date('2025-02-15'), 'active', 0, 0],
    ['JOB002', 'UIUXデザイナー', 'COMP002', 'クリエイティブデザイン株式会社', '大阪府大阪市', 'デザイン', 400000, 650000, '正社員', '中級（3-5年）', 'UXデザイナー募集', 'Figma使用経験', 'クリエイティブ環境', 'Figma,Sketch', new Date('2025-01-14'), new Date('2025-02-20'), 'active', 0, 0],
    ['JOB003', '営業マネージャー', 'COMP003', 'ビジネスソリューション株式会社', '愛知県名古屋市', '営業', 600000, 1000000, '正社員', '上級（5年以上）', '営業統括担当', '法人営業5年以上', '成果報酬制', '営業,マネジメント', new Date('2025-01-13'), new Date('2025-03-01'), 'active', 0, 0]
  ];
  
  // データ投入
  if (jobs.length > 0) {
    sheet.getRange(2, 1, jobs.length, jobs[0].length).setValues(jobs);
  }
  
  return { inserted: jobs.length };
}

/**
 * 設定データの投入
 */
function setupSettingsData() {
  const sheet = getSpreadsheet().getSheetByName('Settings');
  if (!sheet) {
    throw new Error('Settings sheet not found');
  }
  
  // 既存データチェック
  if (sheet.getLastRow() > 1) {
    console.log('Settings データは既に存在します');
    return { skipped: true, reason: 'Data already exists' };
  }
  
  // デフォルト設定
  const settings = [
    ['allowed_origins', 'http://localhost:3000,https://localhost:3001', 'CORS許可ドメイン', new Date()],
    ['api_keys', 'test-key-' + Date.now(), '有効なAPIキー', new Date()],
    ['rate_limit', '100', '分あたりリクエスト制限', new Date()],
    ['max_file_size', '5242880', '最大アップロードサイズ（5MB）', new Date()],
    ['notification_email', 'admin@example.com', '管理者通知メール', new Date()]
  ];
  
  // データ投入
  if (settings.length > 0) {
    sheet.getRange(2, 1, settings.length, settings[0].length).setValues(settings);
  }
  
  return { inserted: settings.length };
}

/**
 * メールテンプレートの初期化
 */
function setupEmailTemplates() {
  try {
    // メールテンプレートシートの作成または確認
    const ss = getSpreadsheet();
    let templateSheet = ss.getSheetByName('EmailTemplates');
    
    if (!templateSheet) {
      templateSheet = createEmailTemplateSheet(ss);
      console.log('EmailTemplates sheet created');
      return { created: true, templates: 4 };
    } else {
      console.log('EmailTemplates sheet already exists');
      return { created: false, existing: true };
    }
  } catch (error) {
    console.error('Error setting up email templates:', error);
    return { error: error.toString() };
  }
}

/**
 * Web App 情報の取得
 */
function getWebAppInfo() {
  try {
    // Apps Script の Web App URL は実行時に確認する必要があります
    const scriptId = ScriptApp.getScriptId();
    const webAppUrl = `https://script.google.com/macros/s/${scriptId}/exec`;
    
    return {
      scriptId: scriptId,
      url: webAppUrl,
      note: 'Web Appとしてデプロイ後、実際のURLが利用可能になります'
    };
  } catch (error) {
    return {
      error: error.toString(),
      note: 'Web App情報の取得に失敗しました'
    };
  }
}

/**
 * デプロイメントヘルスチェック
 */
function deploymentHealthCheck() {
  try {
    console.log('=== デプロイメントヘルスチェック開始 ===');
    
    const results = {
      timestamp: new Date().toISOString(),
      overall: 'healthy',
      checks: {}
    };
    
    // 1. スプレッドシート接続チェック
    try {
      const ss = getSpreadsheet();
      const sheets = ['Jobs', 'Applications', 'Companies', 'Settings'];
      const sheetStatus = {};
      
      sheets.forEach(sheetName => {
        const sheet = ss.getSheetByName(sheetName);
        sheetStatus[sheetName] = {
          exists: !!sheet,
          rows: sheet ? sheet.getLastRow() : 0
        };
      });
      
      results.checks.spreadsheet = {
        status: 'healthy',
        details: sheetStatus
      };
    } catch (error) {
      results.checks.spreadsheet = {
        status: 'error',
        error: error.toString()
      };
      results.overall = 'unhealthy';
    }
    
    // 2. Drive フォルダーチェック
    try {
      const driveStats = getStorageStats();
      results.checks.drive = {
        status: 'healthy',
        stats: driveStats
      };
    } catch (error) {
      results.checks.drive = {
        status: 'error',
        error: error.toString()
      };
    }
    
    // 3. 環境変数チェック
    const envCheck = validateEnvironmentVariables();
    results.checks.environment = {
      status: envCheck.success ? 'healthy' : 'warning',
      missing: envCheck.missing,
      recommendations: envCheck.recommendations
    };
    
    // 4. API エンドポイントテスト
    try {
      const healthResult = handleHealthCheck();
      results.checks.api = {
        status: 'healthy',
        response: healthResult
      };
    } catch (error) {
      results.checks.api = {
        status: 'error',
        error: error.toString()
      };
    }
    
    console.log('=== ヘルスチェック完了 ===');
    console.log('結果:', JSON.stringify(results, null, 2));
    
    return results;
    
  } catch (error) {
    console.error('ヘルスチェックエラー:', error);
    return {
      timestamp: new Date().toISOString(),
      overall: 'error',
      error: error.toString()
    };
  }
}

/**
 * 本番環境用設定更新
 */
function updateProductionSettings(config) {
  try {
    const properties = PropertiesService.getScriptProperties();
    
    // 本番用設定の更新
    if (config.corsOrigins) {
      updateSettingInSheet('allowed_origins', config.corsOrigins);
    }
    
    if (config.notificationEmail) {
      updateSettingInSheet('notification_email', config.notificationEmail);
    }
    
    if (config.apiKeys) {
      updateSettingInSheet('api_keys', config.apiKeys);
    }
    
    // Script Properties の更新
    Object.keys(config).forEach(key => {
      if (config[key]) {
        properties.setProperty(key.toUpperCase(), config[key]);
      }
    });
    
    console.log('本番設定を更新しました:', config);
    
    return {
      success: true,
      updated: Object.keys(config)
    };
    
  } catch (error) {
    console.error('本番設定更新エラー:', error);
    throw error;
  }
}

/**
 * ロールバック機能
 */
function rollbackToBackup(backupTimestamp) {
  try {
    console.log('ロールバック開始:', backupTimestamp);
    
    // バックアップスプレッドシートを探す
    const backupName = `Job System Backup - ${backupTimestamp}`;
    const files = DriveApp.getFilesByName(backupName);
    
    if (!files.hasNext()) {
      throw new Error(`バックアップが見つかりません: ${backupName}`);
    }
    
    const backupFile = files.next();
    const backupSheet = SpreadsheetApp.openById(backupFile.getId());
    const currentSheet = getSpreadsheet();
    
    // 各シートを復元
    const sheetNames = ['Jobs', 'Applications', 'Companies', 'Settings'];
    
    sheetNames.forEach(sheetName => {
      const backupSheetData = backupSheet.getSheetByName(sheetName);
      const currentSheetData = currentSheet.getSheetByName(sheetName);
      
      if (backupSheetData && currentSheetData) {
        // データをクリア
        currentSheetData.clear();
        
        // バックアップデータをコピー
        const data = backupSheetData.getDataRange().getValues();
        if (data.length > 0) {
          currentSheetData.getRange(1, 1, data.length, data[0].length).setValues(data);
        }
      }
    });
    
    console.log('ロールバック完了');
    
    return {
      success: true,
      restoredFrom: backupTimestamp,
      timestamp: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('ロールバックエラー:', error);
    throw error;
  }
}

/**
 * バックアップ作成
 */
function createBackup() {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupName = `Job System Backup - ${timestamp}`;
    
    // 現在のスプレッドシートをコピー
    const currentSheet = getSpreadsheet();
    const backupSheet = currentSheet.copy(backupName);
    
    console.log('バックアップ作成完了:', backupName);
    
    return {
      success: true,
      backupName: backupName,
      backupId: backupSheet.getId(),
      timestamp: timestamp
    };
    
  } catch (error) {
    console.error('バックアップエラー:', error);
    throw error;
  }
}

// ユーティリティ関数のエクスポート
function getDeploymentStatus() {
  return deploymentHealthCheck();
}