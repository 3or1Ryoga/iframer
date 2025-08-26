/**
 * Email Service - Gmail API Integration
 * 応募メール送信機能
 */

// Email configuration
const EMAIL_CONFIG = {
  FROM_NAME: 'Job Application System',
  FROM_EMAIL: PropertiesService.getScriptProperties().getProperty('NOTIFICATION_EMAIL') || 'noreply@jobsystem.com',
  REPLY_TO: PropertiesService.getScriptProperties().getProperty('REPLY_TO_EMAIL') || 'support@jobsystem.com',
  MAX_ATTACHMENTS: 3,
  MAX_ATTACHMENT_SIZE: 25 * 1024 * 1024, // 25MB Gmail limit
  TEMPLATE_SHEET: 'EmailTemplates'
};

/**
 * 応募完了時の自動メール送信
 */
function sendApplicationConfirmationEmail(applicationData, jobData) {
  try {
    console.log('Sending application confirmation email to:', applicationData.email);
    
    // メールテンプレート取得
    const template = getEmailTemplate('application_confirmation', 'ja');
    if (!template) {
      console.error('Email template not found: application_confirmation');
      return { success: false, error: 'Email template not found' };
    }
    
    // テンプレート変数置換
    const emailContent = replaceTemplateVariables(template, {
      applicant_name: applicationData.name,
      job_title: jobData.title,
      company_name: jobData.company_name,
      application_id: applicationData.id,
      applied_date: formatDate(applicationData.appliedDate),
      application_url: getApplicationUrl(applicationData.id),
      company_website: jobData.company_website || '',
      expected_response_days: '7営業日以内'
    });
    
    // メール送信
    const result = sendHtmlEmail({
      to: applicationData.email,
      subject: emailContent.subject,
      htmlBody: emailContent.body,
      replyTo: EMAIL_CONFIG.REPLY_TO,
      attachments: []
    });
    
    // 送信履歴記録
    logEmailSent({
      type: 'application_confirmation',
      recipient: applicationData.email,
      applicationId: applicationData.id,
      success: result.success
    });
    
    return result;
    
  } catch (error) {
    console.error('Error sending confirmation email:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * 企業への応募通知メール送信
 */
function sendApplicationNotificationToCompany(applicationData, jobData) {
  try {
    console.log('Sending application notification to company:', jobData.company_name);
    
    // 企業のメールアドレス取得
    const companyEmail = getCompanyEmail(jobData.company_id);
    if (!companyEmail) {
      console.warn('Company email not found for:', jobData.company_id);
      return { success: false, error: 'Company email not found' };
    }
    
    // メールテンプレート取得
    const template = getEmailTemplate('company_notification', 'ja');
    if (!template) {
      console.error('Email template not found: company_notification');
      return { success: false, error: 'Email template not found' };
    }
    
    // 応募者の履歴書PDF取得（あれば添付）
    const attachments = [];
    if (applicationData.resumeUrl) {
      try {
        const pdfAttachment = createPdfAttachment(applicationData.resumeUrl, `resume_${applicationData.name}`);
        if (pdfAttachment) {
          attachments.push(pdfAttachment);
        }
      } catch (e) {
        console.warn('Failed to attach resume PDF:', e.message);
      }
    }
    
    // テンプレート変数置換
    const emailContent = replaceTemplateVariables(template, {
      company_name: jobData.company_name,
      job_title: jobData.title,
      applicant_name: applicationData.name,
      applicant_email: applicationData.email,
      applicant_phone: applicationData.phone,
      years_experience: applicationData.yearsExperience || '未記載',
      current_company: applicationData.currentCompany || '未記載',
      current_position: applicationData.currentPosition || '未記載',
      expected_salary: applicationData.expectedSalary ? formatCurrency(applicationData.expectedSalary) : '未記載',
      available_date: applicationData.availableDate || '相談可',
      cover_letter: applicationData.coverLetter || '（志望動機なし）',
      portfolio_url: applicationData.portfolioUrl || '（ポートフォリオなし）',
      linkedin_url: applicationData.linkedinUrl || '（LinkedInなし）',
      applied_date: formatDate(applicationData.appliedDate),
      application_id: applicationData.id,
      admin_url: getAdminApplicationUrl(applicationData.id)
    });
    
    // メール送信
    const result = sendHtmlEmail({
      to: companyEmail,
      subject: emailContent.subject,
      htmlBody: emailContent.body,
      replyTo: EMAIL_CONFIG.REPLY_TO,
      attachments: attachments
    });
    
    // 送信履歴記録
    logEmailSent({
      type: 'company_notification',
      recipient: companyEmail,
      applicationId: applicationData.id,
      success: result.success,
      attachmentCount: attachments.length
    });
    
    return result;
    
  } catch (error) {
    console.error('Error sending company notification:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * HTMLメール送信（基本機能）
 */
function sendHtmlEmail({ to, subject, htmlBody, replyTo = null, attachments = [] }) {
  try {
    // Gmail API制限チェック
    if (!checkEmailQuota()) {
      throw new Error('Email quota exceeded');
    }
    
    // メールオプション
    const mailOptions = {
      htmlBody: htmlBody,
      replyTo: replyTo || EMAIL_CONFIG.REPLY_TO,
      name: EMAIL_CONFIG.FROM_NAME
    };
    
    // 添付ファイル追加
    if (attachments && attachments.length > 0) {
      mailOptions.attachments = attachments.slice(0, EMAIL_CONFIG.MAX_ATTACHMENTS);
    }
    
    // メール送信
    MailApp.sendEmail(to, subject, '', mailOptions);
    
    console.log('Email sent successfully to:', to);
    return { success: true, timestamp: new Date().toISOString() };
    
  } catch (error) {
    console.error('Error sending HTML email:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * メールテンプレート取得
 */
function getEmailTemplate(templateType, language = 'ja') {
  try {
    const cacheKey = `email_template_${templateType}_${language}`;
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
    
    // Sheetsからテンプレート取得を試行
    try {
      const template = getEmailTemplateFromSheet(templateType, language);
      if (template) {
        setCachedData(cacheKey, template, 1800); // 30分キャッシュ
        return template;
      }
    } catch (e) {
      console.warn('Failed to get template from sheet:', e.message);
    }
    
    // フォールバック: ハードコードテンプレート
    const fallbackTemplate = getHardcodedTemplate(templateType, language);
    if (fallbackTemplate) {
      setCachedData(cacheKey, fallbackTemplate, 300); // 5分キャッシュ
    }
    
    return fallbackTemplate;
    
  } catch (error) {
    console.error('Error getting email template:', error);
    return null;
  }
}

/**
 * Sheetsからメールテンプレート取得
 */
function getEmailTemplateFromSheet(templateType, language) {
  try {
    const ss = getSpreadsheet();
    let templateSheet = ss.getSheetByName(EMAIL_CONFIG.TEMPLATE_SHEET);
    
    if (!templateSheet) {
      // テンプレートシートがなければ作成
      templateSheet = createEmailTemplateSheet(ss);
    }
    
    const lastRow = templateSheet.getLastRow();
    if (lastRow <= 1) return null;
    
    const data = templateSheet.getRange(2, 1, lastRow - 1, 5).getValues();
    
    for (let i = 0; i < data.length; i++) {
      if (data[i][0] === templateType && data[i][1] === language) {
        return {
          type: data[i][0],
          language: data[i][1],
          subject: data[i][2],
          body: data[i][3],
          description: data[i][4]
        };
      }
    }
    
    return null;
    
  } catch (error) {
    console.error('Error getting template from sheet:', error);
    return null;
  }
}

/**
 * メールテンプレートシートの作成
 */
function createEmailTemplateSheet(spreadsheet) {
  try {
    const templateSheet = spreadsheet.insertSheet(EMAIL_CONFIG.TEMPLATE_SHEET);
    
    // ヘッダー設定
    const headers = ['template_type', 'language', 'subject', 'body_html', 'description'];
    templateSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    templateSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    
    // デフォルトテンプレート投入
    const defaultTemplates = getDefaultEmailTemplates();
    if (defaultTemplates.length > 0) {
      templateSheet.getRange(2, 1, defaultTemplates.length, 5).setValues(defaultTemplates);
    }
    
    return templateSheet;
    
  } catch (error) {
    console.error('Error creating email template sheet:', error);
    throw error;
  }
}

/**
 * ハードコードされたフォールバックテンプレート
 */
function getHardcodedTemplate(templateType, language) {
  const templates = {
    'application_confirmation': {
      'ja': {
        subject: 'ご応募ありがとうございます - {{job_title}}',
        body: `
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>応募受付完了</title>
    <style>
        body { font-family: 'Hiragino Sans', 'Yu Gothic', sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 20px; background-color: #f5f5f5; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; border-bottom: 2px solid #007bff; padding-bottom: 20px; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #007bff; }
        .content { margin-bottom: 30px; }
        .highlight { background-color: #e7f3ff; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .info-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .info-table th, .info-table td { padding: 10px; border: 1px solid #ddd; text-align: left; }
        .info-table th { background-color: #f8f9fa; font-weight: bold; }
        .footer { border-top: 1px solid #ddd; padding-top: 20px; margin-top: 30px; text-align: center; color: #666; font-size: 12px; }
        .button { display: inline-block; background-color: #007bff; color: white; text-decoration: none; padding: 12px 24px; border-radius: 5px; margin: 15px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">Job Application System</div>
            <h1 style="color: #333; margin-top: 10px;">応募受付完了のお知らせ</h1>
        </div>
        
        <div class="content">
            <p>{{applicant_name}} 様</p>
            
            <p>この度は弊社の求人にご応募いただき、誠にありがとうございます。<br>
            以下の求人への応募を正常に受付いたしました。</p>
            
            <div class="highlight">
                <table class="info-table">
                    <tr><th>求人タイトル</th><td>{{job_title}}</td></tr>
                    <tr><th>企業名</th><td>{{company_name}}</td></tr>
                    <tr><th>応募ID</th><td>{{application_id}}</td></tr>
                    <tr><th>応募日時</th><td>{{applied_date}}</td></tr>
                </table>
            </div>
            
            <p><strong>今後の流れについて：</strong></p>
            <ul>
                <li>採用担当者による書類審査を実施いたします</li>
                <li>審査結果は{{expected_response_days}}以内にご連絡いたします</li>
                <li>ご質問等がございましたら、お気軽にお問い合わせください</li>
            </ul>
            
            <p style="text-align: center;">
                <a href="{{application_url}}" class="button">応募内容を確認</a>
            </p>
        </div>
        
        <div class="footer">
            <p>このメールは自動送信されています。返信の必要はございません。</p>
            <p>お問い合わせ：<a href="mailto:support@jobsystem.com">support@jobsystem.com</a></p>
            <p>© 2025 Job Application System. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`
      }
    },
    'company_notification': {
      'ja': {
        subject: '【新規応募】{{job_title}} - {{applicant_name}}様からの応募',
        body: `
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>新規応募通知</title>
    <style>
        body { font-family: 'Hiragino Sans', 'Yu Gothic', sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 20px; background-color: #f8f9fa; }
        .container { max-width: 700px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; border-bottom: 2px solid #28a745; padding-bottom: 20px; margin-bottom: 30px; }
        .alert { background-color: #d4edda; border: 1px solid #c3e6cb; color: #155724; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 20px 0; }
        .info-card { background-color: #f8f9fa; padding: 15px; border-radius: 5px; border-left: 4px solid #28a745; }
        .info-card h4 { margin-top: 0; color: #28a745; }
        .cover-letter { background-color: #e9ecef; padding: 20px; border-radius: 5px; margin: 20px 0; }
        .footer { border-top: 1px solid #ddd; padding-top: 20px; margin-top: 30px; text-align: center; color: #666; font-size: 12px; }
        .button { display: inline-block; background-color: #28a745; color: white; text-decoration: none; padding: 12px 24px; border-radius: 5px; margin: 15px 5px; }
        .button.secondary { background-color: #6c757d; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1 style="color: #28a745; margin: 0;">新規応募通知</h1>
            <p style="margin: 10px 0 0 0; font-size: 18px;">{{job_title}} への応募が届きました</p>
        </div>
        
        <div class="alert">
            <strong>{{company_name}} 採用ご担当者様</strong><br>
            {{applied_date}} に新しい応募が届きました。応募者の詳細情報をご確認ください。
        </div>
        
        <h3 style="color: #28a745; border-bottom: 2px solid #28a745; padding-bottom: 5px;">応募者情報</h3>
        
        <div class="info-grid">
            <div class="info-card">
                <h4>基本情報</h4>
                <p><strong>氏名：</strong>{{applicant_name}}</p>
                <p><strong>メール：</strong>{{applicant_email}}</p>
                <p><strong>電話：</strong>{{applicant_phone}}</p>
                <p><strong>経験年数：</strong>{{years_experience}}</p>
            </div>
            
            <div class="info-card">
                <h4>職歴情報</h4>
                <p><strong>現在の会社：</strong>{{current_company}}</p>
                <p><strong>現在の職位：</strong>{{current_position}}</p>
                <p><strong>希望年収：</strong>{{expected_salary}}</p>
                <p><strong>入社可能日：</strong>{{available_date}}</p>
            </div>
        </div>
        
        <h4 style="color: #28a745;">志望動機・自己PR</h4>
        <div class="cover-letter">
            {{cover_letter}}
        </div>
        
        <h4 style="color: #28a745;">追加情報</h4>
        <p><strong>ポートフォリオ：</strong> 
            {{#if portfolio_url}}<a href="{{portfolio_url}}" target="_blank">{{portfolio_url}}</a>{{else}}未提出{{/if}}
        </p>
        <p><strong>LinkedIn：</strong>
            {{#if linkedin_url}}<a href="{{linkedin_url}}" target="_blank">{{linkedin_url}}</a>{{else}}未記載{{/if}}
        </p>
        <p><strong>応募ID：</strong>{{application_id}}</p>
        
        <div style="text-align: center; margin: 30px 0;">
            <a href="{{admin_url}}" class="button">詳細情報を確認</a>
            <a href="mailto:{{applicant_email}}?subject=Re: {{job_title}}への応募について" class="button secondary">応募者にメール</a>
        </div>
        
        <div class="footer">
            <p>このメールは自動送信されています。</p>
            <p>Job Application System - 採用管理支援サービス</p>
        </div>
    </div>
</body>
</html>`
      }
    }
  };
  
  return templates[templateType] && templates[templateType][language] || null;
}

/**
 * デフォルトテンプレートデータ
 */
function getDefaultEmailTemplates() {
  const hardcodedTemplates = getHardcodedTemplate('application_confirmation', 'ja');
  const companyTemplate = getHardcodedTemplate('company_notification', 'ja');
  
  return [
    ['application_confirmation', 'ja', hardcodedTemplates.subject, hardcodedTemplates.body, '応募者向け確認メール'],
    ['company_notification', 'ja', companyTemplate.subject, companyTemplate.body, '企業向け応募通知メール'],
    ['application_confirmation', 'en', 'Thank you for your application - {{job_title}}', '<!DOCTYPE html><!-- English template would go here -->', 'Application confirmation email (English)'],
    ['company_notification', 'en', 'New Application - {{job_title}} from {{applicant_name}}', '<!DOCTYPE html><!-- English template would go here -->', 'Company notification email (English)']
  ];
}

/**
 * テンプレート変数置換
 */
function replaceTemplateVariables(template, variables) {
  try {
    let subject = template.subject;
    let body = template.body;
    
    // 変数置換
    Object.keys(variables).forEach(key => {
      const value = variables[key] || '';
      const regex = new RegExp(`{{${key}}}`, 'g');
      subject = subject.replace(regex, value);
      body = body.replace(regex, value);
    });
    
    // 条件分岐処理（簡易版）
    body = body.replace(/{{#if\s+(\w+)}}(.*?){{else}}(.*?){{\/if}}/gs, (match, condition, ifContent, elseContent) => {
      return variables[condition] ? ifContent : elseContent;
    });
    
    body = body.replace(/{{#if\s+(\w+)}}(.*?){{\/if}}/gs, (match, condition, content) => {
      return variables[condition] ? content : '';
    });
    
    return {
      subject: subject,
      body: body
    };
    
  } catch (error) {
    console.error('Error replacing template variables:', error);
    throw error;
  }
}

/**
 * PDF添付ファイル作成
 */
function createPdfAttachment(fileUrl, filename) {
  try {
    // Google Drive URLからファイルID抽出
    const fileIdMatch = fileUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (!fileIdMatch) {
      console.warn('Invalid Drive URL format:', fileUrl);
      return null;
    }
    
    const fileId = fileIdMatch[1];
    const file = DriveApp.getFileById(fileId);
    
    // ファイルサイズチェック
    const fileSize = file.getSize();
    if (fileSize > EMAIL_CONFIG.MAX_ATTACHMENT_SIZE) {
      console.warn('File too large for email attachment:', fileSize);
      return null;
    }
    
    // PDF変換が必要な場合
    let blob = file.getBlob();
    if (blob.getContentType() !== 'application/pdf') {
      try {
        blob = file.getAs('application/pdf');
      } catch (e) {
        console.warn('Cannot convert to PDF:', e.message);
        return null;
      }
    }
    
    return blob.setName(`${filename}.pdf`);
    
  } catch (error) {
    console.error('Error creating PDF attachment:', error);
    return null;
  }
}

/**
 * ユーティリティ関数
 */
function formatDate(date) {
  const d = new Date(date);
  return d.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency: 'JPY'
  }).format(amount);
}

function getApplicationUrl(applicationId) {
  // フロントエンド側のURL生成（実装に応じて調整）
  const baseUrl = PropertiesService.getScriptProperties().getProperty('FRONTEND_URL') || 'http://localhost:3000';
  return `${baseUrl}/applications/${applicationId}`;
}

function getAdminApplicationUrl(applicationId) {
  const baseUrl = PropertiesService.getScriptProperties().getProperty('ADMIN_URL') || 'http://localhost:3000/admin';
  return `${baseUrl}/applications/${applicationId}`;
}

function getCompanyEmail(companyId) {
  try {
    const company = getCompanyFromSheet(companyId);
    return company ? company.email : null;
  } catch (error) {
    console.error('Error getting company email:', error);
    return null;
  }
}

function checkEmailQuota() {
  try {
    // Apps Scriptのメール送信制限チェック
    const dailyQuota = PropertiesService.getScriptProperties().getProperty('EMAIL_DAILY_QUOTA') || '100';
    const sentToday = getCachedData('emails_sent_today') || 0;
    
    return sentToday < parseInt(dailyQuota);
  } catch (error) {
    console.error('Error checking email quota:', error);
    return true; // エラー時は送信を許可
  }
}

function logEmailSent(emailData) {
  try {
    // 送信履歴をCacheに記録
    const today = new Date().toDateString();
    const cacheKey = `emails_sent_${today}`;
    const sentEmails = getCachedData(cacheKey) || [];
    
    sentEmails.push({
      ...emailData,
      timestamp: new Date().toISOString()
    });
    
    setCachedData(cacheKey, sentEmails, 86400); // 24時間キャッシュ
    
    // 日次カウント更新
    const countKey = 'emails_sent_today';
    const currentCount = getCachedData(countKey) || 0;
    setCachedData(countKey, currentCount + 1, 86400);
    
    console.log('Email log recorded:', emailData.type, '→', emailData.recipient);
    
  } catch (error) {
    console.error('Error logging email:', error);
  }
}