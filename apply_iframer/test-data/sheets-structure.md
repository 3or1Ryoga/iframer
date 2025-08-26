# Google Sheets データベーススキーマ設計書

## 概要

求人応募システムで使用するGoogle Sheetsのデータベース設計です。4つのシートで構成され、求人情報、応募データ、企業情報、設定情報を管理します。

## シート構成

### 1. Jobs Sheet（求人情報）

**用途**: 求人情報の管理
**シート名**: `Jobs`

| カラム名 | データ型 | 必須 | 説明 | 例 |
|----------|----------|------|------|-----|
| id | String | ✓ | 求人ID（ユニーク） | JOB001 |
| title | String | ✓ | 求人タイトル | フロントエンドエンジニア |
| company_id | String | ✓ | 企業ID | COMP001 |
| company_name | String | ✓ | 企業名 | テックソリューション株式会社 |
| location | String | ✓ | 勤務地 | 東京都渋谷区 |
| category | String | ✓ | 職種カテゴリ | エンジニア |
| salary_min | Number | ○ | 最低年収（月額） | 500000 |
| salary_max | Number | ○ | 最高年収（月額） | 800000 |
| employment_type | String | ✓ | 雇用形態 | 正社員 |
| experience_level | String | ✓ | 経験レベル | 中級（3-5年） |
| description | Text | ✓ | 求人詳細 | 最新のReact技術を... |
| requirements | Text | ○ | 必須要件 | React経験3年以上... |
| benefits | Text | ○ | 福利厚生 | リモートワーク可... |
| skills | String | ○ | 必要スキル（カンマ区切り） | React,TypeScript,Git |
| posted_date | Date | ✓ | 投稿日 | 2025-01-15 |
| deadline | Date | ○ | 応募期限 | 2025-02-15 |
| status | String | ✓ | ステータス | active/inactive/expired |
| views | Number | ○ | 閲覧数 | 245 |
| applications_count | Number | ○ | 応募数 | 12 |

**インデックス/ソート**:
- 主キー: id
- ソート: posted_date (DESC)
- フィルタ: status, location, category, salary_min, salary_max

### 2. Applications Sheet（応募情報）

**用途**: 求職者の応募データ管理
**シート名**: `Applications`

| カラム名 | データ型 | 必須 | 説明 | 例 |
|----------|----------|------|------|-----|
| id | String | ✓ | 応募ID（ユニーク） | APP1642567890123 |
| job_id | String | ✓ | 求人ID（Jobsテーブル参照） | JOB001 |
| job_title | String | ○ | 求人タイトル（参照用） | フロントエンドエンジニア |
| name | String | ✓ | 応募者名 | 山田太郎 |
| email | String | ✓ | メールアドレス | taro@example.com |
| phone | String | ✓ | 電話番号 | 090-1234-5678 |
| resume_url | String | ○ | 履歴書URL（Drive） | https://drive.google.com/... |
| cover_letter | Text | ○ | 志望動機 | 貴社の技術力に魅力を感じ... |
| portfolio_url | String | ○ | ポートフォリオURL | https://portfolio.example.com |
| linkedin_url | String | ○ | LinkedIn URL | https://linkedin.com/in/... |
| years_experience | Number | ○ | 経験年数 | 5 |
| current_company | String | ○ | 現在の勤務先 | 現在の会社名 |
| current_position | String | ○ | 現在の職位 | シニアエンジニア |
| expected_salary | Number | ○ | 希望年収 | 650000 |
| available_date | Date | ○ | 入社可能日 | 2025-03-01 |
| applied_date | DateTime | ✓ | 応募日時 | 2025-01-15 10:30:00 |
| status | String | ✓ | 応募ステータス | pending/reviewed/interview/offered/rejected |
| notes | Text | ○ | 備考（HR用） | 技術力高、要面接 |
| rating | Number | ○ | 評価（1-5） | 4 |

**インデックス/ソート**:
- 主キー: id
- 外部キー: job_id → Jobs.id
- ユニーク: job_id + email （重複応募防止）
- ソート: applied_date (DESC)
- フィルタ: job_id, status, applied_date

### 3. Companies Sheet（企業情報）

**用途**: 企業マスターデータ
**シート名**: `Companies`

| カラム名 | データ型 | 必須 | 説明 | 例 |
|----------|----------|------|------|-----|
| id | String | ✓ | 企業ID（ユニーク） | COMP001 |
| name | String | ✓ | 企業名 | テックソリューション株式会社 |
| logo_url | String | ○ | ロゴ画像URL | https://drive.google.com/... |
| website | String | ○ | Webサイト | https://techsolution.co.jp |
| industry | String | ○ | 業界 | IT・ソフトウェア |
| size | String | ○ | 従業員規模 | 101-300名 |
| founded | Number | ○ | 設立年 | 2010 |
| headquarters | String | ○ | 本社所在地 | 東京都渋谷区 |
| description | Text | ○ | 企業説明 | 最新のWeb技術を活用した... |
| culture | Text | ○ | 企業文化 | 自由な発想とチームワークを... |
| benefits | Text | ○ | 福利厚生 | 完全週休2日制、有給取得率... |
| tech_stack | String | ○ | 技術スタック | React,Node.js,AWS |
| rating | Number | ○ | 企業評価（1-5） | 4.2 |
| reviews_count | Number | ○ | レビュー数 | 28 |

**インデックス/ソート**:
- 主キー: id
- ソート: name (ASC)
- フィルタ: industry, size, rating

### 4. Settings Sheet（設定情報）

**用途**: システム設定とセキュリティ設定
**シート名**: `Settings`

| カラム名 | データ型 | 必須 | 説明 | 例 |
|----------|----------|------|------|-----|
| key | String | ✓ | 設定キー | allowed_origins |
| value | String | ✓ | 設定値 | http://localhost:3000,https://... |
| description | String | ○ | 設定説明 | Allowed CORS origins |
| updated_at | DateTime | ✓ | 更新日時 | 2025-01-15 10:00:00 |

**設定項目一覧**:

| キー | 説明 | デフォルト値 |
|------|------|-------------|
| allowed_origins | CORS許可ドメイン | http://localhost:3000,https://yourdomain.com |
| api_keys | 有効なAPIキー | test-key-123,prod-key-456 |
| rate_limit | レート制限（分あたり） | 100 |
| max_file_size | 最大アップロードサイズ | 5242880 |
| notification_email | 管理者通知メール | admin@yourdomain.com |
| blocked_countries | ブロック対象国 | （空）|
| maintenance_mode | メンテナンスモード | false |
| debug_mode | デバッグモード | false |

## データ整合性とバリデーション

### 必須チェック項目

1. **Jobs Sheet**:
   - id: 重複チェック、空文字チェック
   - salary_min ≤ salary_max
   - posted_date ≤ deadline
   - status: active/inactive/expired のみ
   - email形式チェック（company_email）

2. **Applications Sheet**:
   - job_id: Jobs.idに存在するかチェック
   - email: 形式チェック
   - job_id + email: 重複チェック
   - phone: 日本の電話番号形式
   - resume_url: URL形式チェック

3. **Companies Sheet**:
   - id: 重複チェック
   - website: URL形式チェック
   - founded: 1900-現在年の範囲チェック
   - rating: 1-5の範囲チェック

4. **Settings Sheet**:
   - key: 重複チェック
   - value: キーに応じた形式チェック

### セキュリティ考慮事項

1. **入力サニタイゼーション**:
   - HTMLタグの除去
   - JavaScriptコードの除去
   - SQL Injectionの防止

2. **アクセス制御**:
   - APIキー認証
   - オリジン制限（CORS）
   - レート制限

3. **データ保護**:
   - 個人情報の適切な管理
   - ファイルアップロード時のウイルスチェック
   - 機密データの暗号化

## パフォーマンス最適化

### キャッシュ戦略

1. **読み取り頻度の高いデータ**:
   - 求人一覧: 5分間キャッシュ
   - 企業情報: 30分間キャッシュ
   - 設定情報: 1時間キャッシュ

2. **バッチ処理**:
   - 求人データの一括取得
   - 応募データの一括挿入
   - 統計データの定期更新

### インデックス設計

1. **検索性能向上**:
   - location カラムにインデックス
   - category カラムにインデックス
   - salary_min, salary_max の複合インデックス
   - posted_date の降順インデックス

## データマイグレーション

### 初期データ投入

1. **テストデータ投入手順**:
   ```javascript
   // 1. Companies データ投入
   // 2. Jobs データ投入
   // 3. Settings データ投入
   // 4. サンプル Applications データ投入
   ```

2. **本番データ移行**:
   - 既存システムからのCSV export
   - データクレンジング
   - バッチインポート
   - 整合性チェック

### バックアップ戦略

1. **定期バックアップ**:
   - 日次: 全データのスプレッドシート複製
   - 週次: CSV export によるローカル保存
   - 月次: 外部ストレージへのバックアップ

2. **災害復旧**:
   - RPO (Recovery Point Objective): 24時間
   - RTO (Recovery Time Objective): 4時間

## API との連携

### データフロー

```
Frontend Application
    ↓ HTTP Request
Google Apps Script (Web App)
    ↓ Function Call
Sheets API
    ↓ Data Read/Write
Google Sheets (Database)
```

### レスポンス形式

```json
{
  "jobs": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 60,
    "totalPages": 3,
    "hasNext": true,
    "hasPrev": false
  },
  "filters": {...}
}
```

## 運用・保守

### 監視項目

1. **パフォーマンス**:
   - API レスポンス時間
   - シート読み書き速度
   - キャッシュヒット率

2. **データ品質**:
   - 不整合データの検出
   - 欠損データの補完
   - 重複データの除去

3. **セキュリティ**:
   - 異常なアクセスパターン
   - 大量データダウンロード
   - 不正な API 呼び出し

### メンテナンス作業

1. **定期作業**:
   - 期限切れ求人の自動無効化
   - 古いファイルの削除
   - アクセスログの分析
   - パフォーマンス統計の収集

2. **緊急対応**:
   - システム障害時の切り戻し
   - データ破損時の復旧
   - セキュリティインシデント対応

この設計書は、実際の運用状況に応じて継続的に更新・改善していきます。