# Google Cloud Project セットアップガイド

## 概要

求人応募システムのGoogle Apps Script APIを本番運用するために必要なGoogle Cloud Projectの設定手順を説明します。

## 前提条件

- Google アカウント（Google Workspace推奨）
- Google Cloud Console へのアクセス権限
- 課金可能なGoogle Cloudアカウント（API制限解除のため）

## 1. Google Cloud Project作成

### 1.1 プロジェクト作成
```bash
# Google Cloud Console でプロジェクト作成
# プロジェクト名: job-application-system-prod
# プロジェクトID: job-system-[ランダム文字列]
```

1. [Google Cloud Console](https://console.cloud.google.com/) にアクセス
2. 「プロジェクトを作成」をクリック
3. プロジェクト名: `Job Application System Production`
4. プロジェクトID: `job-system-prod-[数字]`（ユニークなIDを使用）
5. 組織: 適切な組織を選択
6. 「作成」をクリック

### 1.2 課金設定
1. 左メニュー「お支払い」→「アカウントをリンク」
2. 既存の課金アカウントを選択または新規作成
3. 課金アカウントをプロジェクトにリンク

**重要**: 課金設定は必須です。無料枠を超えるAPI利用時に必要になります。

## 2. 必要なAPI有効化

以下のAPIを有効化してください：

### 2.1 Google Apps Script API
```bash
gcloud services enable script.googleapis.com --project=job-system-prod-[ID]
```

### 2.2 Gmail API
```bash
gcloud services enable gmail.googleapis.com --project=job-system-prod-[ID]
```

### 2.3 Google Drive API
```bash
gcloud services enable drive.googleapis.com --project=job-system-prod-[ID]
```

### 2.4 Google Sheets API
```bash
gcloud services enable sheets.googleapis.com --project=job-system-prod-[ID]
```

### 2.5 Google Cloud Storage API（ファイル管理用）
```bash
gcloud services enable storage.googleapis.com --project=job-system-prod-[ID]
```

### 2.6 Web GUI での有効化手順
1. Google Cloud Console で対象プロジェクトを選択
2. 左メニュー「APIとサービス」→「ライブラリ」
3. 上記各APIを検索して「有効にする」をクリック

## 3. サービスアカウント設定

### 3.1 サービスアカウント作成
```bash
gcloud iam service-accounts create job-system-executor \
    --description="Job application system service account" \
    --display-name="Job System Executor" \
    --project=job-system-prod-[ID]
```

### 3.2 サービスアカウント詳細
- **名前**: job-system-executor
- **説明**: Job application system service account
- **役割**: 後述のIAM設定を参照

### 3.3 サービスアカウントキー生成
```bash
gcloud iam service-accounts keys create ~/job-system-key.json \
    --iam-account=job-system-executor@job-system-prod-[ID].iam.gserviceaccount.com \
    --project=job-system-prod-[ID]
```

**重要**: 生成されたキーファイルは機密情報です。適切に管理してください。

## 4. IAM権限設定

### 4.1 プロジェクトレベル権限

```bash
# Apps Script実行権限
gcloud projects add-iam-policy-binding job-system-prod-[ID] \
    --member="serviceAccount:job-system-executor@job-system-prod-[ID].iam.gserviceaccount.com" \
    --role="roles/script.developer"

# Drive操作権限
gcloud projects add-iam-policy-binding job-system-prod-[ID] \
    --member="serviceAccount:job-system-executor@job-system-prod-[ID].iam.gserviceaccount.com" \
    --role="roles/drive.file"

# Sheets操作権限
gcloud projects add-iam-policy-binding job-system-prod-[ID] \
    --member="serviceAccount:job-system-executor@job-system-prod-[ID].iam.gserviceaccount.com" \
    --role="roles/sheets.editor"

# Gmail送信権限
gcloud projects add-iam-policy-binding job-system-prod-[ID] \
    --member="serviceAccount:job-system-executor@job-system-prod-[ID].iam.gserviceaccount.com" \
    --role="roles/gmail.send"
```

### 4.2 カスタムロール作成（推奨）

より細かい権限制御のため、カスタムロールを作成：

```bash
# カスタムロール定義ファイル作成
cat > job-system-role.yaml << EOF
title: "Job System Executor Role"
description: "Custom role for job application system"
stage: "GA"
includedPermissions:
- script.projects.get
- script.projects.updateContent
- drive.files.create
- drive.files.get
- drive.files.update
- drive.files.delete
- drive.folders.create
- sheets.spreadsheets.get
- sheets.spreadsheets.update
- sheets.spreadsheets.batchUpdate
- gmail.send
EOF

# カスタムロール作成
gcloud iam roles create jobSystemExecutor \
    --project=job-system-prod-[ID] \
    --file=job-system-role.yaml

# カスタムロール付与
gcloud projects add-iam-policy-binding job-system-prod-[ID] \
    --member="serviceAccount:job-system-executor@job-system-prod-[ID].iam.gserviceaccount.com" \
    --role="projects/job-system-prod-[ID]/roles/jobSystemExecutor"
```

## 5. OAuth2.0設定

### 5.1 OAuth同意画面設定
1. Google Cloud Console →「APIとサービス」→「OAuth同意画面」
2. ユーザータイプ: 外部（一般公開の場合）または内部（組織内のみ）
3. アプリ情報:
   - アプリ名: `Job Application System`
   - ユーザーサポートメール: `support@yourdomain.com`
   - デベロッパーの連絡先: `admin@yourdomain.com`

### 5.2 スコープ設定
必要なスコープを追加:
- `https://www.googleapis.com/auth/spreadsheets`
- `https://www.googleapis.com/auth/drive.file`
- `https://www.googleapis.com/auth/gmail.send`
- `https://www.googleapis.com/auth/script.projects`

### 5.3 OAuth認証情報作成
```bash
# OAuth 2.0 クライアントID作成（WebアプリケーションタイプE）
# 承認済みのリダイレクトURI:
# - https://script.google.com/macros/d/[SCRIPT_ID]/usercallback
# - http://localhost:3000/auth/callback (開発環境)
# - https://yourdomain.com/auth/callback (本番環境)
```

## 6. Apps Script プロジェクト設定

### 6.1 Apps Script プロジェクトをGCPプロジェクトに関連付け
1. Apps Script エディタを開く
2. 左メニュー「プロジェクトの設定」
3. 「Google Cloud Platform (GCP) プロジェクト」セクション
4. GCPプロジェクト番号を入力: `job-system-prod-[ID]`
5. 「プロジェクトを設定」をクリック

### 6.2 マニフェストファイル更新
Apps Scriptの`appsscript.json`を更新:

```json
{
  "timeZone": "Asia/Tokyo",
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "dependencies": {
    "enabledAdvancedServices": [
      {
        "userSymbol": "Gmail",
        "version": "v1",
        "serviceId": "gmail"
      },
      {
        "userSymbol": "Drive",
        "version": "v3",
        "serviceId": "drive"
      },
      {
        "userSymbol": "Sheets",
        "version": "v4",
        "serviceId": "sheets"
      }
    ]
  },
  "oauthScopes": [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive.file",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/script.external_request"
  ],
  "webapp": {
    "access": "ANYONE",
    "executeAs": "USER_DEPLOYING"
  }
}
```

## 7. 環境変数設定

### 7.1 Script Properties 設定
Apps Script エディタで以下を実行:

```javascript
function setProductionProperties() {
  const properties = PropertiesService.getScriptProperties();
  
  properties.setProperties({
    'SHEET_ID': '[本番用スプレッドシートID]',
    'GCP_PROJECT_ID': 'job-system-prod-[ID]',
    'NOTIFICATION_EMAIL': 'admin@yourdomain.com',
    'REPLY_TO_EMAIL': 'noreply@yourdomain.com',
    'FRONTEND_URL': 'https://yourdomain.com',
    'ADMIN_URL': 'https://admin.yourdomain.com',
    'CORS_ORIGINS': 'https://yourdomain.com,https://admin.yourdomain.com',
    'API_KEY': '[強力なAPIキー生成]',
    'EMAIL_DAILY_QUOTA': '1000',
    'RATE_LIMIT': '100',
    'MAX_FILE_SIZE': '5242880'
  });
}
```

## 8. セキュリティ設定

### 8.1 API制限設定
```bash
# API キー作成
gcloud alpha services api-keys create \
    --display-name="Job System API Key" \
    --project=job-system-prod-[ID]

# API制限設定
gcloud alpha services api-keys update [KEY-ID] \
    --api-restrictions-service=script.googleapis.com \
    --api-restrictions-service=gmail.googleapis.com \
    --api-restrictions-service=drive.googleapis.com \
    --api-restrictions-service=sheets.googleapis.com \
    --project=job-system-prod-[ID]
```

### 8.2 VPC設定（企業環境の場合）
```bash
# VPC作成
gcloud compute networks create job-system-vpc \
    --subnet-mode=custom \
    --project=job-system-prod-[ID]

# サブネット作成
gcloud compute networks subnets create job-system-subnet \
    --network=job-system-vpc \
    --range=10.0.0.0/24 \
    --region=asia-northeast1 \
    --project=job-system-prod-[ID]
```

### 8.3 ファイアウォール設定
```bash
# HTTPS トラフィック許可
gcloud compute firewall-rules create allow-job-system-https \
    --network=job-system-vpc \
    --allow=tcp:443 \
    --source-ranges=0.0.0.0/0 \
    --description="Allow HTTPS traffic for job system" \
    --project=job-system-prod-[ID]
```

## 9. 監視・ログ設定

### 9.1 Cloud Monitoring設定
```bash
# Monitoring API有効化
gcloud services enable monitoring.googleapis.com --project=job-system-prod-[ID]

# アラートポリシー作成（APIエラー率監視）
gcloud alpha monitoring policies create \
    --policy-from-file=monitoring-policy.yaml \
    --project=job-system-prod-[ID]
```

### 9.2 ログ設定
Apps Scriptでのログ設定:

```javascript
// Cloud Logging有効化
console.log('This will appear in Cloud Logging');

// 構造化ログ
console.log(JSON.stringify({
  level: 'INFO',
  message: 'Application submitted',
  applicationId: 'APP123',
  userId: 'user@example.com',
  timestamp: new Date().toISOString()
}));
```

## 10. デプロイメント

### 10.1 Web App デプロイ
1. Apps Script エディタ →「デプロイ」→「新しいデプロイ」
2. タイプ: ウェブアプリ
3. 説明: `Production deployment v1.0`
4. 実行ユーザー: 自分
5. アクセスできるユーザー: 全員
6. 「デプロイ」をクリック

### 10.2 デプロイメントURLの取得
デプロイ完了後のウェブアプリURLを記録:
```
https://script.google.com/macros/s/[DEPLOYMENT_ID]/exec
```

### 10.3 カスタムドメイン設定（オプション）
Google Cloud Load Balancer を使用してカスタムドメイン設定:

```bash
# HTTP(S) ロードバランサー作成
gcloud compute url-maps create job-system-urlmap \
    --default-backend-service=[backend-service] \
    --project=job-system-prod-[ID]

# SSL証明書設定
gcloud compute ssl-certificates create job-system-ssl \
    --domains=api.yourdomain.com \
    --project=job-system-prod-[ID]
```

## 11. 本番運用チェックリスト

### デプロイ前チェック
- [ ] 全API有効化完了
- [ ] サービスアカウント権限設定完了
- [ ] OAuth設定完了
- [ ] 環境変数設定完了
- [ ] セキュリティ設定完了
- [ ] 監視・ログ設定完了

### デプロイ後チェック
- [ ] ヘルスチェックAPI正常
- [ ] 求人取得API正常
- [ ] 応募機能正常
- [ ] メール送信機能正常
- [ ] ファイルアップロード機能正常
- [ ] エラーログ確認

### 運用監視項目
- [ ] API レスポンス時間
- [ ] エラー率
- [ ] メール送信成功率
- [ ] ファイル保存容量
- [ ] 課金状況

## トラブルシューティング

### よくある問題と解決策

**1. 認証エラー**
- サービスアカウント権限を確認
- OAuth スコープを確認
- Apps Script プロジェクトのGCP関連付けを確認

**2. API制限エラー**
- 課金設定を確認
- API制限を確認
- 利用量ダッシュボードを確認

**3. メール送信エラー**
- Gmail API有効化を確認
- 送信制限を確認
- OAuth スコープにgmail.sendが含まれているか確認

**4. ファイルアップロードエラー**
- Drive API有効化を確認
- サービスアカウントのDrive権限を確認
- ファイルサイズ制限を確認

この設定ガイドに従って、本番環境での安全で効率的な運用を実現してください。